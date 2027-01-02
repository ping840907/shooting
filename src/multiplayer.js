import { MqttWsClient } from './mqttClient.js';

const TOPIC_PREFIX = 'recess-fps/v1';
const BROKERS = [
  { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
  { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
];

export function sanitizeRoomCode(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12);
  return cleaned || 'PUBLIC';
}

export function sanitizeNickname(raw) {
  const cleaned = String(raw || '').trim().slice(0, 12);
  return cleaned || `同學${Math.floor(100 + Math.random() * 900)}`;
}

function makePlayerId() {
  return `p-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Zero-backend real-time multiplayer transport over public MQTT WebSocket (WSS) brokers.
 * - Works reliably across mobile 4G/5G symmetric NAT, Wi-Fi, Chrome, Firefox, and Safari iOS
 *   (no WebRTC ICE/TURN failures or zombie host IDs).
 * - Everyone in the same room subscribes to `recess-fps/v1/<room>/#` and publishes state/fx/hits.
 */
export class MultiplayerClient {
  constructor(callbacks = {}) {
    this.cb = callbacks; // { onStatusChange, onRemoteState, onRemoteFx, onRemoteLeave, onHit }
    this.room = 'PUBLIC';
    this.name = `同學${Math.floor(100 + Math.random() * 900)}`;
    this.selfId = makePlayerId();
    this.status = 'offline'; // 'offline' | 'connecting' | 'connected' | 'error'
    this.brokerIndex = 0;
    this.brokerName = BROKERS[0].name;

    this.client = null;
    this.peerLastSeen = new Map(); // peerId -> timestamp (ms)
    this.roomConfig = { npcs: true, ts: 0 };
    this._lastLocalState = null;
    this._fxSeq = 0;
    this._hitSeq = 0;
    this._recentFx = []; // { seq, t, data }
    this._recentHits = []; // { seq, t, data }
    this._lastFrameSentAt = 0;
    this._seenFxSeq = new Map(); // peerId -> Set<seq>
    this._seenHitSeq = new Map(); // peerId -> Set<seq>
    this._destroyed = false;
    this._retryTimer = null;
    this._heartbeatTimer = null;
    this._generation = 0;

    this._onUnload = () => {
      this._sendByeAndClose();
    };
    window.addEventListener('pagehide', this._onUnload);
    window.addEventListener('beforeunload', this._onUnload);
  }

  _roomBase() {
    return `${TOPIC_PREFIX}/${this.room.toLowerCase()}`;
  }

  _emitStatus() {
    if (this.cb.onStatusChange) {
      this.cb.onStatusChange(this.getStatus());
    }
  }

  getStatus() {
    return {
      status: this.status,
      room: this.room,
      isHost: false,
      brokerName: this.brokerName,
      peerCount: this.peerLastSeen.size,
      totalOnline: this.status === 'connected' ? this.peerLastSeen.size + 1 : 1,
      playerId: this.selfId,
      name: this.name,
      npcs: this.roomConfig.npcs,
    };
  }

  setName(rawName) {
    this.name = sanitizeNickname(rawName);
    if (this._lastLocalState) {
      this._lastLocalState.name = this.name;
    }
  }

  setRoomConfig(npcs, broadcast = true) {
    this.roomConfig = { npcs: Boolean(npcs), ts: broadcast ? Date.now() : 0 };
    if (broadcast && this.client && this.client.connected) {
      this.client.publish(
        `${this._roomBase()}/config`,
        JSON.stringify({ type: 'room_cfg', from: this.selfId, npcs: this.roomConfig.npcs, ts: this.roomConfig.ts })
      );
    }
  }

  start(roomCode = 'PUBLIC') {
    this._destroyed = false;
    this.room = sanitizeRoomCode(roomCode);
    this.brokerIndex = 0;
    this._resetConnection();
    this._connectCurrentBroker(this._generation);
  }

  switchRoom(roomCode, npcs = null) {
    const next = sanitizeRoomCode(roomCode);
    if (typeof npcs === 'boolean') {
      this.roomConfig = { npcs, ts: Date.now() };
    } else {
      this.roomConfig = { npcs: this.roomConfig.npcs, ts: 0 };
    }
    if (next === this.room && this.status === 'connected') {
      if (typeof npcs === 'boolean') this.setRoomConfig(npcs, true);
      return;
    }
    this.start(next);
  }

  _clearTimers() {
    if (this._retryTimer) {
      clearTimeout(this._retryTimer);
      this._retryTimer = null;
    }
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }
  }

  _resetConnection() {
    this._generation++;
    this._clearTimers();
    this._sendByeAndClose();
    this.peerLastSeen.clear();
    this._seenFxSeq.clear();
    this._seenHitSeq.clear();
    this._recentFx = [];
    this._recentHits = [];
    this.status = 'connecting';
    this._emitStatus();
  }

  _sendByeAndClose() {
    if (this.client && this.client.connected) {
      this.client.publish(`${this._roomBase()}/bye`, JSON.stringify({ type: 'bye', from: this.selfId }));
    }
    if (this.client) {
      this.client.close(true);
      this.client = null;
    }
  }

  _scheduleReconnect(delayMs = 1800, tryNextBroker = false) {
    if (this._destroyed) return;
    this._clearTimers();
    if (tryNextBroker) {
      this.brokerIndex = (this.brokerIndex + 1) % BROKERS.length;
    }
    const gen = this._generation;
    this._retryTimer = setTimeout(() => {
      if (this._destroyed || gen !== this._generation) return;
      this._connectCurrentBroker(gen);
    }, delayMs);
  }

  _connectCurrentBroker(gen) {
    if (this._destroyed || gen !== this._generation) return;
    if (this.client) {
      this.client.close(false);
      this.client = null;
    }

    const broker = BROKERS[this.brokerIndex % BROKERS.length];
    this.brokerName = broker.name;
    this.status = 'connecting';
    this._emitStatus();

    const base = this._roomBase();
    const clientId = `recess-${this.selfId}-${Math.random().toString(36).slice(2, 5)}`;
    let everConnected = false;

    const client = new MqttWsClient(broker.url, {
      clientId,
      keepAliveSec: 25,
      will: {
        topic: `${base}/bye`,
        payload: JSON.stringify({ type: 'bye', from: this.selfId }),
      },
      onConnect: () => {
        if (gen !== this._generation || this._destroyed) {
          client.close(false);
          return;
        }
        everConnected = true;
        this.status = 'connected';
        client.subscribe(`${base}/#`);
        this._sendPresence();
        if (this._lastLocalState) {
          client.publish(`${base}/state`, JSON.stringify(this._lastLocalState));
        }
        this._startHeartbeat(gen);
        this._emitStatus();
      },
      onMessage: (_topic, payloadStr) => {
        if (gen !== this._generation || this._destroyed) return;
        this._handlePayload(payloadStr);
      },
      onError: () => {
        if (gen !== this._generation || this._destroyed) return;
        if (!everConnected) {
          this.status = 'error';
          this._emitStatus();
        }
      },
      onClose: () => {
        if (gen !== this._generation || this._destroyed) return;
        this._clearTimers();
        for (const id of [...this.peerLastSeen.keys()]) {
          this.cb.onRemoteLeave?.(id);
        }
        this.peerLastSeen.clear();
        this.status = everConnected ? 'connecting' : 'error';
        this._emitStatus();
        // If we never connected to this broker, rotate to the fallback broker quickly
        this._scheduleReconnect(everConnected ? 1500 : 1200, !everConnected);
      },
    });

    this.client = client;
    client.connect(5500);
  }

  _startHeartbeat(gen) {
    if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
    this._heartbeatTimer = setInterval(() => {
      if (gen !== this._generation || this._destroyed) return;
      this._sendPresence();
      const now = Date.now();
      let pruned = false;
      for (const [id, last] of [...this.peerLastSeen.entries()]) {
        if (now - last > 8500) {
          this.peerLastSeen.delete(id);
          this.cb.onRemoteLeave?.(id);
          pruned = true;
        }
      }
      if (pruned) this._emitStatus();
    }, 2500);
  }

  _sendPresence() {
    if (!this.client || !this.client.connected) return;
    const payload = { type: 'hello', from: this.selfId, name: this.name };
    if (this.roomConfig.ts > 0) {
      payload.roomConfig = this.roomConfig;
    }
    this.client.publish(`${this._roomBase()}/presence`, JSON.stringify(payload));
  }

  _applyIncomingRoomConfig(cfg) {
    if (!cfg || typeof cfg.npcs !== 'boolean') return;
    const ts = Number(cfg.ts) || 0;
    if (ts > this.roomConfig.ts) {
      const changed = cfg.npcs !== this.roomConfig.npcs;
      this.roomConfig = { npcs: cfg.npcs, ts };
      if (changed) {
        this.cb.onRoomConfig?.(this.roomConfig);
      }
    }
  }

  _markSeen(map, peerId, seq) {
    if (typeof seq !== 'number') return true;
    let set = map.get(peerId);
    if (!set) {
      set = new Set();
      map.set(peerId, set);
    }
    if (set.has(seq)) return false;
    set.add(seq);
    if (set.size > 160) {
      const oldest = set.values().next().value;
      set.delete(oldest);
    }
    return true;
  }

  _handlePayload(payloadStr) {
    let msg;
    try {
      msg = JSON.parse(payloadStr);
    } catch (_) {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    const from = msg.from;
    if (!from || from === this.selfId) return;

    if (msg.type === 'room_cfg') {
      this._applyIncomingRoomConfig(msg);
      return;
    }

    if (msg.type === 'hello') {
      if (msg.roomConfig) this._applyIncomingRoomConfig(msg.roomConfig);
      const wasNew = !this.peerLastSeen.has(from);
      this.peerLastSeen.set(from, Date.now());
      if (wasNew) {
        this._emitStatus();
        // Immediately reply with our presence & state so newly joined players see us right away!
        this._sendPresence();
        if (this._lastLocalState && this.client && this.client.connected) {
          this._flushFrame();
        }
      }
      return;
    }

    if (msg.type === 'state') {
      const wasNew = !this.peerLastSeen.has(from);
      this.peerLastSeen.set(from, Date.now());
      this.cb.onRemoteState?.(msg);
      if (Array.isArray(msg.fxList)) {
        for (const item of msg.fxList) {
          if (item && this._markSeen(this._seenFxSeq, from, item.seq)) {
            this.cb.onRemoteFx?.({ ...item, from, name: msg.name });
          }
        }
      }
      if (Array.isArray(msg.hitList)) {
        for (const item of msg.hitList) {
          if (item && item.targetId === this.selfId && this._markSeen(this._seenHitSeq, from, item.seq)) {
            this.cb.onHit?.({ ...item, from, fromName: msg.name });
          }
        }
      }
      if (wasNew) this._emitStatus();
      return;
    }

    if (msg.type === 'fx') {
      this.peerLastSeen.set(from, Date.now());
      if (this._markSeen(this._seenFxSeq, from, msg.seq)) {
        this.cb.onRemoteFx?.(msg);
      }
      return;
    }

    if (msg.type === 'hit') {
      if (msg.targetId === this.selfId && this._markSeen(this._seenHitSeq, from, msg.seq)) {
        this.cb.onHit?.(msg);
      }
      return;
    }

    if (msg.type === 'leave_room') {
      this.cb.onRemoteLeave?.(from);
      return;
    }

    if (msg.type === 'bye') {
      const existed = this.peerLastSeen.delete(from);
      this._seenFxSeq.delete(from);
      this._seenHitSeq.delete(from);
      this.cb.onRemoteLeave?.(from);
      if (existed) this._emitStatus();
    }
  }

  _pruneRecent(now) {
    const cutoff = now - 360;
    while (this._recentFx.length > 0 && (this._recentFx[0].t < cutoff || this._recentFx.length > 14)) {
      this._recentFx.shift();
    }
    while (this._recentHits.length > 0 && (this._recentHits[0].t < cutoff || this._recentHits.length > 14)) {
      this._recentHits.shift();
    }
  }

  _flushFrame() {
    if (!this.client || !this.client.connected || !this._lastLocalState) return;
    const now = Date.now();
    this._pruneRecent(now);
    const frame = { ...this._lastLocalState };
    if (this._recentFx.length > 0) {
      frame.fxList = this._recentFx.map((e) => e.data);
    }
    if (this._recentHits.length > 0) {
      frame.hitList = this._recentHits.map((e) => e.data);
    }
    this._lastFrameSentAt = now;
    this.client.publish(`${this._roomBase()}/state`, JSON.stringify(frame));
  }

  sendState(snapshot) {
    if (!this.client || !this.client.connected) return;
    this._lastLocalState = {
      type: 'state',
      from: this.selfId,
      name: this.name,
      ...snapshot,
    };
    this._flushFrame();
  }

  sendLeaveClassroom() {
    this._lastLocalState = null;
    this._recentFx = [];
    this._recentHits = [];
    if (!this.client || !this.client.connected) return;
    this.client.publish(
      `${this._roomBase()}/bye`,
      JSON.stringify({ type: 'leave_room', from: this.selfId })
    );
  }

  sendFx(fx) {
    if (!this.client || !this.client.connected) return;
    const now = Date.now();
    const seq = ++this._fxSeq;
    const entry = { seq, ...fx };
    this._recentFx.push({ seq, t: now, data: entry });
    if (this._lastLocalState) {
      if (now - this._lastFrameSentAt >= 32) {
        this._flushFrame();
      }
    } else {
      this.client.publish(
        `${this._roomBase()}/fx`,
        JSON.stringify({ type: 'fx', from: this.selfId, name: this.name, ...entry })
      );
    }
  }

  sendHit(targetPeerId, payload) {
    if (!this.client || !this.client.connected || !targetPeerId) return;
    const now = Date.now();
    const seq = ++this._hitSeq;
    const entry = { seq, targetId: targetPeerId, ...payload };
    this._recentHits.push({ seq, t: now, data: entry });
    if (this._lastLocalState) {
      if (now - this._lastFrameSentAt >= 32) {
        this._flushFrame();
      }
    } else {
      this.client.publish(
        `${this._roomBase()}/hit`,
        JSON.stringify({ type: 'hit', from: this.selfId, fromName: this.name, ...entry })
      );
    }
  }

  destroy() {
    this._destroyed = true;
    this._clearTimers();
    this._sendByeAndClose();
    window.removeEventListener('pagehide', this._onUnload);
    window.removeEventListener('beforeunload', this._onUnload);
  }
}
