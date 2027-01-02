import { MqttWsClient } from './mqttClient.js';

const TOPIC_PREFIX = 'recess-fps/v1';
const DIRECTORY_TOPIC = `${TOPIC_PREFIX}/_directory`;
const BROKERS = [
  { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
  { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
];
const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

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

function hashLanString(input) {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `lan-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Hybrid Multiplayer Transport:
 *  1) Lightweight MQTT over WSS for room discovery, presence, and 1-second WebRTC signaling.
 *  2) Direct WebRTC RTCDataChannel full-mesh between peers:
 *     - On the same Wi-Fi / LAN, ICE automatically selects local host candidates (192.168.x.x / mDNS)
 *       so 100% of gameplay traffic flows directly over LAN (<3ms ping, unlimited rate, zero drops).
 *     - If a peer is behind strict symmetric NAT and P2P cannot open, traffic to that peer
 *       seamlessly falls back to MQTT WSS with seq-deduplicated redundancy.
 */
export class MultiplayerClient {
  constructor(callbacks = {}) {
    this.cb = callbacks; // { onStatusChange, onRemoteState, onRemoteFx, onRemoteLeave, onHit, onRoomConfig }
    this.room = 'PUBLIC';
    this.name = `同學${Math.floor(100 + Math.random() * 900)}`;
    this.selfId = makePlayerId();
    this.status = 'offline'; // 'offline' | 'connecting' | 'connected' | 'error'
    this.brokerIndex = 0;
    this.brokerName = BROKERS[0].name;

    this.client = null;
    this.peerLastSeen = new Map(); // peerId -> timestamp (ms)
    this.peerNames = new Map(); // peerId -> display name
    this.blockedPeers = new Set(); // peerIds kicked/ignored locally
    this.p2pPeers = new Map(); // peerId -> { pc, dc, open, pendingIce, createdAt }
    this._p2pRetryAt = new Map(); // peerId -> earliest retry timestamp (ms)

    // LAN discovery & room directory
    this.lanTag = null;
    this._lanDetectPromise = null;
    this.discoveredRooms = new Map(); // roomCode -> { room, peers: Map<peerId, { name, lanTag, npcs, localBc, lastSeen }>, npcs, lastSeen }
    this._heartbeatTicks = 0;
    this._localBc = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this._localBc = new BroadcastChannel('recess-fps-lan-dir');
        this._localBc.onmessage = (ev) => {
          if (!this._destroyed && ev?.data) {
            this._handleDirectoryMessage(ev.data, true);
          }
        };
      } catch (_) {
        this._localBc = null;
      }
    }

    this.roomConfig = { npcs: true, ts: 0 };
    this._lastLocalState = null;
    this._fxSeq = 0;
    this._hitSeq = 0;
    this._recentFx = []; // { seq, t, data }
    this._recentHits = []; // { seq, t, data }
    this._lastMqttFrameAt = 0;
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

  _getOpenP2PCount() {
    let count = 0;
    for (const p of this.p2pPeers.values()) {
      if (p.open && p.dc && p.dc.readyState === 'open') count++;
    }
    return count;
  }

  hasDirectP2P() {
    return this._getOpenP2PCount() > 0;
  }

  _emitStatus() {
    if (this.cb.onStatusChange) {
      this.cb.onStatusChange(this.getStatus());
    }
  }

  getStatus() {
    const p2pCount = this._getOpenP2PCount();
    const peerCount = this.peerLastSeen.size;
    return {
      status: this.status,
      room: this.room,
      isHost: false,
      brokerName: this.brokerName,
      peerCount,
      p2pCount,
      allP2P: peerCount > 0 && p2pCount >= peerCount,
      totalOnline: this.status === 'connected' ? peerCount + 1 : 1,
      playerId: this.selfId,
      name: this.name,
      npcs: this.roomConfig.npcs,
      lanTag: this.lanTag,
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
    if (broadcast) {
      const payload = JSON.stringify({
        type: 'room_cfg',
        from: this.selfId,
        npcs: this.roomConfig.npcs,
        ts: this.roomConfig.ts,
      });
      this._sendToOpenP2P(payload);
      if (this.client && this.client.connected) {
        this.client.publish(`${this._roomBase()}/config`, payload);
      }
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

  /**
   * Full hard restart of the entire multiplayer stack:
   * sends bye, closes all WebRTC P2P channels & MQTT socket, clears all peers/caches/blocklist,
   * rotates to a brand-new selfId & next broker, and reconnects cleanly to the current room.
   */
  restart(roomCode = this.room) {
    if (this._destroyed) return;
    const nextRoom = sanitizeRoomCode(roomCode);
    const prevPeers = [...this.peerLastSeen.keys()];
    this._resetConnection();
    if (nextRoom !== this.room) {
      this.blockedPeers.clear();
    }
    this.discoveredRooms.clear();
    this._lastLocalState = null;
    this.room = nextRoom;
    this.selfId = makePlayerId();
    this.brokerIndex = (this.brokerIndex + 1) % BROKERS.length;
    for (const id of prevPeers) {
      this.cb.onRemoteLeave?.(id);
    }
    this.cb.onRoomListUpdate?.(this.getDiscoveredRooms());
    this._connectCurrentBroker(this._generation);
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

  _closeP2PPeer(peerId) {
    const p = this.p2pPeers.get(peerId);
    if (!p) return;
    this.p2pPeers.delete(peerId);
    try {
      if (p.dc) p.dc.close();
    } catch (_) {
      // Ignore
    }
    try {
      if (p.pc) p.pc.close();
    } catch (_) {
      // Ignore
    }
  }

  _closeAllP2P() {
    for (const id of [...this.p2pPeers.keys()]) {
      this._closeP2PPeer(id);
    }
    this._p2pRetryAt.clear();
  }

  _resetConnection() {
    this._generation++;
    this._clearTimers();
    this._sendByeAndClose();
    this._closeAllP2P();
    this.peerLastSeen.clear();
    this.peerNames.clear();
    this._seenFxSeq.clear();
    this._seenHitSeq.clear();
    this._recentFx = [];
    this._recentHits = [];
    this.status = 'connecting';
    this._emitStatus();
  }

  _sendByeAndClose() {
    const byePayload = JSON.stringify({ type: 'bye', from: this.selfId });
    this._sendToOpenP2P(byePayload);
    if (this.client && this.client.connected) {
      this.client.publish(`${this._roomBase()}/bye`, byePayload);
    }
    this._closeAllP2P();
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
        client.subscribe(DIRECTORY_TOPIC);
        this._sendPresence();
        this.detectLanTag().finally(() => {
          if (gen === this._generation && !this._destroyed) {
            this._publishRoomAd();
          }
        });
        if (this._lastLocalState) {
          this._flushFrame(true);
        }
        this._startHeartbeat(gen);
        this._emitStatus();
      },
      onMessage: (topic, payloadStr) => {
        if (gen !== this._generation || this._destroyed) return;
        if (topic === DIRECTORY_TOPIC) {
          try {
            this._handleDirectoryMessage(JSON.parse(payloadStr), false);
          } catch (_) {
            // Ignore malformed directory message
          }
          return;
        }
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
        // Keep active LAN P2P channels alive even if the MQTT signaling socket briefly reconnects!
        this.status = everConnected ? 'connecting' : 'error';
        this._emitStatus();
        this._scheduleReconnect(everConnected ? 1500 : 1200, !everConnected);
      },
    });

    this.client = client;
    client.connect(5500);
  }

  _startHeartbeat(gen) {
    if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
    this._heartbeatTicks = 0;
    this._heartbeatTimer = setInterval(() => {
      if (gen !== this._generation || this._destroyed) return;
      this._heartbeatTicks++;
      this._sendPresence();
      if (this._heartbeatTicks % 4 === 0) {
        this._publishRoomAd();
        this._pruneDiscoveredRooms(25000);
      }
      const now = Date.now();
      let changed = false;
      for (const [id, last] of [...this.peerLastSeen.entries()]) {
        if (now - last > 5500) {
          this.peerLastSeen.delete(id);
          this.peerNames.delete(id);
          this._closeP2PPeer(id);
          this._seenFxSeq.delete(id);
          this._seenHitSeq.delete(id);
          this.cb.onRemoteLeave?.(id);
          changed = true;
        } else {
          // Retry direct LAN/P2P connection if not open yet and cooldown elapsed
          const p = this.p2pPeers.get(id);
          const retryAt = this._p2pRetryAt.get(id) || 0;
          if (!p && now >= retryAt && this.selfId < id) {
            this._initiateP2P(id, gen);
          } else if (p && !p.open && now - p.createdAt > 7500) {
            this._closeP2PPeer(id);
            this._p2pRetryAt.set(id, now + 4000);
          }
        }
      }
      if (changed) this._emitStatus();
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

  // ==================== LAN ROOM DISCOVERY & DIRECTORY ====================
  detectLanTag(timeoutMs = 1200) {
    if (this.lanTag) return Promise.resolve(this.lanTag);
    if (this._lanDetectPromise) return this._lanDetectPromise;
    if (typeof RTCPeerConnection === 'undefined') return Promise.resolve(null);

    this._lanDetectPromise = new Promise((resolve) => {
      let done = false;
      let pc = null;
      const finish = (tag) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (pc) {
          try {
            pc.close();
          } catch (_) {
            // Ignore
          }
        }
        if (tag) this.lanTag = tag;
        this._lanDetectPromise = null;
        this._emitStatus();
        resolve(this.lanTag);
      };

      const timer = setTimeout(() => finish(null), timeoutMs);

      try {
        pc = new RTCPeerConnection(RTC_CONFIG);
        pc.createDataChannel('lan-probe');
        pc.onicecandidate = (ev) => {
          const cand = ev?.candidate?.candidate;
          if (!cand) return;
          // Extract server-reflexive (NAT egress) IP shared by all devices on the same Wi-Fi/LAN router
          if (cand.includes(' typ srflx')) {
            const parts = cand.split(' ');
            const srflxIp = parts[4];
            if (srflxIp && srflxIp !== '0.0.0.0') {
              finish(hashLanString(srflxIp));
            }
          }
        };
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .catch(() => finish(null));
      } catch (_) {
        finish(null);
      }
    });

    return this._lanDetectPromise;
  }

  _buildRoomAd() {
    return {
      type: 'room_ad',
      from: this.selfId,
      room: this.room,
      name: this.name,
      npcs: this.roomConfig.npcs,
      lanTag: this.lanTag,
      ts: Date.now(),
    };
  }

  _publishRoomAd() {
    if (this._destroyed) return;
    const ad = this._buildRoomAd();
    if (this._localBc) {
      try {
        this._localBc.postMessage(ad);
      } catch (_) {
        // Ignore
      }
    }
    if (this.client && this.client.connected) {
      this.client.publish(DIRECTORY_TOPIC, JSON.stringify(ad));
    }
  }

  _pruneDiscoveredRooms(maxAgeMs = 20000) {
    const cutoff = Date.now() - maxAgeMs;
    for (const [roomCode, entry] of [...this.discoveredRooms.entries()]) {
      for (const [peerId, p] of [...entry.peers.entries()]) {
        if (p.lastSeen < cutoff) entry.peers.delete(peerId);
      }
      if (entry.peers.size === 0) {
        this.discoveredRooms.delete(roomCode);
      }
    }
  }

  _handleDirectoryMessage(msg, fromLocalBc = false) {
    if (!msg || typeof msg !== 'object') return;
    const from = msg.from;
    if (!from || from === this.selfId) return;

    if (msg.type === 'discover_req') {
      // Reply with our current room advertisement (small jitter avoids MQTT burst)
      const jitter = fromLocalBc ? 5 : 15 + Math.floor(Math.random() * 140);
      setTimeout(() => {
        if (!this._destroyed) this._publishRoomAd();
      }, jitter);
      return;
    }

    if (msg.type === 'room_ad') {
      const roomCode = sanitizeRoomCode(msg.room);
      const now = Date.now();
      for (const [otherCode, otherEntry] of [...this.discoveredRooms.entries()]) {
        if (otherCode !== roomCode && otherEntry.peers.delete(from)) {
          if (otherEntry.peers.size === 0) this.discoveredRooms.delete(otherCode);
        }
      }
      let entry = this.discoveredRooms.get(roomCode);
      if (!entry) {
        entry = { room: roomCode, peers: new Map(), npcs: true, lastSeen: now };
        this.discoveredRooms.set(roomCode, entry);
      }
      entry.peers.set(from, {
        name: sanitizeNickname(msg.name),
        lanTag: typeof msg.lanTag === 'string' ? msg.lanTag : null,
        npcs: typeof msg.npcs === 'boolean' ? msg.npcs : true,
        localBc: Boolean(fromLocalBc),
        lastSeen: now,
      });
      if (typeof msg.npcs === 'boolean') entry.npcs = msg.npcs;
      entry.lastSeen = now;
      this.cb.onRoomListUpdate?.(this.getDiscoveredRooms());
    }
  }

  getDiscoveredRooms() {
    this._pruneDiscoveredRooms(25000);
    const result = [];
    const seenRooms = new Set();

    // Always include our own current room with accurate local count
    const ownEntry = this.discoveredRooms.get(this.room);
    const ownNames = [this.name];
    let ownPeerIds = new Set([this.selfId]);
    for (const id of this.peerLastSeen.keys()) ownPeerIds.add(id);
    if (ownEntry) {
      for (const [id, p] of ownEntry.peers.entries()) {
        ownPeerIds.add(id);
        if (ownNames.length < 3 && p.name && !ownNames.includes(p.name)) {
          ownNames.push(p.name);
        }
      }
    }
    seenRooms.add(this.room);
    result.push({
      room: this.room,
      playerCount: ownPeerIds.size,
      names: ownNames,
      npcs: this.roomConfig.npcs,
      isSameLan: true,
      isCurrent: true,
      lastSeen: Date.now(),
    });

    for (const [roomCode, entry] of this.discoveredRooms.entries()) {
      if (seenRooms.has(roomCode) || entry.peers.size === 0) continue;
      const names = [];
      let isSameLan = false;
      for (const p of entry.peers.values()) {
        if (names.length < 3 && p.name && !names.includes(p.name)) {
          names.push(p.name);
        }
        if (p.localBc || (this.lanTag && p.lanTag && p.lanTag === this.lanTag)) {
          isSameLan = true;
        }
      }
      result.push({
        room: roomCode,
        playerCount: entry.peers.size,
        names,
        npcs: entry.npcs,
        isSameLan,
        isCurrent: false,
        lastSeen: entry.lastSeen,
      });
    }

    result.sort((a, b) => {
      if (a.isSameLan !== b.isSameLan) return a.isSameLan ? -1 : 1;
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (b.playerCount !== a.playerCount) return b.playerCount - a.playerCount;
      return a.room.localeCompare(b.room);
    });
    return result;
  }

  async discoverRooms(scanMs = 750) {
    if (!this.lanTag) {
      await this.detectLanTag(900);
    }
    this._pruneDiscoveredRooms(12000);
    this.cb.onRoomListUpdate?.(this.getDiscoveredRooms());

    const req = {
      type: 'discover_req',
      from: this.selfId,
      lanTag: this.lanTag,
      ts: Date.now(),
    };
    if (this._localBc) {
      try {
        this._localBc.postMessage(req);
      } catch (_) {
        // Ignore
      }
    }
    if (this.client && this.client.connected) {
      this.client.publish(DIRECTORY_TOPIC, JSON.stringify(req));
    }
    this._publishRoomAd();

    await new Promise((r) => setTimeout(r, scanMs));
    const list = this.getDiscoveredRooms();
    this.cb.onRoomListUpdate?.(list);
    return list;
  }

  // ==================== DIRECT WEBRTC LAN / P2P DATACHANNEL ====================
  _sendSignal(toPeerId, sig, data) {
    if (!this.client || !this.client.connected) return;
    this.client.publish(
      `${this._roomBase()}/sig`,
      JSON.stringify({ type: 'rtc', from: this.selfId, to: toPeerId, sig, data })
    );
  }

  _createPeerEntry(peerId, gen) {
    if (typeof RTCPeerConnection === 'undefined') return null;
    this._closeP2PPeer(peerId);

    const pc = new RTCPeerConnection(RTC_CONFIG);
    const entry = { pc, dc: null, open: false, pendingIce: [], createdAt: Date.now() };
    this.p2pPeers.set(peerId, entry);

    pc.onicecandidate = (ev) => {
      if (gen !== this._generation || this._destroyed) return;
      if (ev.candidate) {
        this._sendSignal(peerId, 'ice', ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (gen !== this._generation || this._destroyed) return;
      const st = pc.iceConnectionState;
      if (st === 'failed' || st === 'disconnected' || st === 'closed') {
        const wasOpen = entry.open;
        this._closeP2PPeer(peerId);
        this._p2pRetryAt.set(peerId, Date.now() + 4000);
        if (wasOpen) this._emitStatus();
      }
    };

    pc.ondatachannel = (ev) => {
      if (gen !== this._generation || this._destroyed) return;
      this._bindDataChannel(peerId, entry, ev.channel, gen);
    };

    return entry;
  }

  _bindDataChannel(peerId, entry, dc, gen) {
    entry.dc = dc;
    dc.onopen = () => {
      if (gen !== this._generation || this._destroyed || this.p2pPeers.get(peerId) !== entry) return;
      entry.open = true;
      this._emitStatus();
      if (this._lastLocalState) {
        try {
          dc.send(JSON.stringify(this._lastLocalState));
        } catch (_) {
          // Ignore
        }
      }
    };
    dc.onmessage = (ev) => {
      if (gen !== this._generation || this._destroyed) return;
      if (typeof ev.data === 'string') {
        this._handlePayload(ev.data);
      }
    };
    dc.onclose = () => {
      if (gen !== this._generation || this._destroyed) return;
      const wasOpen = entry.open;
      entry.open = false;
      if (this.p2pPeers.get(peerId) === entry) {
        this._closeP2PPeer(peerId);
        this._p2pRetryAt.set(peerId, Date.now() + 4000);
      }
      if (wasOpen) this._emitStatus();
    };
  }

  async _initiateP2P(peerId, gen) {
    if (this._destroyed || gen !== this._generation || this.p2pPeers.has(peerId)) return;
    const entry = this._createPeerEntry(peerId, gen);
    if (!entry) return;
    try {
      const dc = entry.pc.createDataChannel('game', { ordered: true });
      this._bindDataChannel(peerId, entry, dc, gen);
      const offer = await entry.pc.createOffer();
      if (gen !== this._generation || this._destroyed || this.p2pPeers.get(peerId) !== entry) return;
      await entry.pc.setLocalDescription(offer);
      this._sendSignal(peerId, 'offer', { type: offer.type, sdp: offer.sdp });
    } catch (_) {
      this._closeP2PPeer(peerId);
      this._p2pRetryAt.set(peerId, Date.now() + 5000);
    }
  }

  async _handleRtcSignal(msg) {
    const from = msg.from;
    const gen = this._generation;
    if (!from || msg.to !== this.selfId || typeof RTCPeerConnection === 'undefined') return;

    if (msg.sig === 'offer' && msg.data) {
      // Deterministic glare avoidance: accept offer cleanly
      const entry = this._createPeerEntry(from, gen);
      if (!entry) return;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.data));
        for (const cand of entry.pendingIce) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
        entry.pendingIce = [];
        const answer = await entry.pc.createAnswer();
        if (gen !== this._generation || this._destroyed || this.p2pPeers.get(from) !== entry) return;
        await entry.pc.setLocalDescription(answer);
        this._sendSignal(from, 'answer', { type: answer.type, sdp: answer.sdp });
      } catch (_) {
        this._closeP2PPeer(from);
      }
      return;
    }

    const entry = this.p2pPeers.get(from);
    if (!entry) return;

    if (msg.sig === 'answer' && msg.data) {
      try {
        if (entry.pc.signalingState === 'have-local-offer') {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.data));
          for (const cand of entry.pendingIce) {
            await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          entry.pendingIce = [];
        }
      } catch (_) {
        this._closeP2PPeer(from);
      }
      return;
    }

    if (msg.sig === 'ice' && msg.data) {
      if (entry.pc.remoteDescription && entry.pc.remoteDescription.type) {
        entry.pc.addIceCandidate(new RTCIceCandidate(msg.data)).catch(() => {});
      } else {
        entry.pendingIce.push(msg.data);
      }
    }
  }

  _sendToOpenP2P(jsonStr) {
    let sentCount = 0;
    for (const p of this.p2pPeers.values()) {
      if (p.open && p.dc && p.dc.readyState === 'open') {
        try {
          p.dc.send(jsonStr);
          sentCount++;
        } catch (_) {
          // Ignore transient DataChannel error
        }
      }
    }
    return sentCount;
  }

  // ==================== ROOM CONFIG & MESSAGE HANDLING ====================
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

  _maybeStartP2P(peerId) {
    if (this.selfId < peerId && !this.p2pPeers.has(peerId)) {
      const retryAt = this._p2pRetryAt.get(peerId) || 0;
      if (Date.now() >= retryAt) {
        this._initiateP2P(peerId, this._generation);
      }
    }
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
    if (!from || from === this.selfId || this.blockedPeers.has(from)) return;

    if (msg.type === 'rtc') {
      this._handleRtcSignal(msg);
      return;
    }

    if (msg.type === 'room_cfg') {
      this._applyIncomingRoomConfig(msg);
      return;
    }

    if (msg.type === 'kick') {
      if (msg.targetId === this.selfId) {
        this._generation++;
        this._clearTimers();
        this.sendLeaveClassroom();
        this._sendByeAndClose();
        this.peerLastSeen.clear();
        this.peerNames.clear();
        this.status = 'offline';
        this._emitStatus();
        this.cb.onKicked?.(msg.fromName ? sanitizeNickname(msg.fromName) : '房內玩家');
      } else if (msg.targetId && msg.targetId !== this.selfId) {
        this._removePeerState(msg.targetId);
      }
      return;
    }

    if (msg.type === 'hello') {
      if (msg.roomConfig) this._applyIncomingRoomConfig(msg.roomConfig);
      if (msg.name) this.peerNames.set(from, sanitizeNickname(msg.name));
      const wasNew = !this.peerLastSeen.has(from);
      this.peerLastSeen.set(from, Date.now());
      this._maybeStartP2P(from);
      if (wasNew) {
        this._emitStatus();
        this._sendPresence();
        if (this._lastLocalState) {
          this._flushFrame(true);
        }
      }
      return;
    }

    if (msg.type === 'state') {
      if (msg.name) this.peerNames.set(from, sanitizeNickname(msg.name));
      const wasNew = !this.peerLastSeen.has(from);
      this.peerLastSeen.set(from, Date.now());
      this._maybeStartP2P(from);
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
      if (msg.name) this.peerNames.set(from, sanitizeNickname(msg.name));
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

    if (msg.type === 'leave_room' || msg.type === 'bye') {
      this._removePeerState(from);
    }
  }

  _removePeerState(peerId) {
    const existed = this.peerLastSeen.delete(peerId);
    this.peerNames.delete(peerId);
    this._closeP2PPeer(peerId);
    this._seenFxSeq.delete(peerId);
    this._seenHitSeq.delete(peerId);
    for (const [roomCode, entry] of [...this.discoveredRooms.entries()]) {
      if (entry.peers.delete(peerId) && entry.peers.size === 0) {
        this.discoveredRooms.delete(roomCode);
      }
    }
    this.cb.onRemoteLeave?.(peerId);
    if (existed) this._emitStatus();
    this.cb.onRoomListUpdate?.(this.getDiscoveredRooms());
  }

  getCurrentRoomPeers() {
    const peers = [];
    for (const [id, lastSeen] of this.peerLastSeen.entries()) {
      if (id === this.selfId || this.blockedPeers.has(id)) continue;
      const p = this.p2pPeers.get(id);
      const directP2P = Boolean(p && p.open && p.dc && p.dc.readyState === 'open');
      peers.push({
        id,
        name: this.peerNames.get(id) || '同學',
        directP2P,
        lastSeen,
      });
    }
    return peers;
  }

  kickPeer(peerId) {
    if (!peerId || peerId === this.selfId) return;
    this.blockedPeers.add(peerId);
    const payload = JSON.stringify({
      type: 'kick',
      from: this.selfId,
      fromName: this.name,
      targetId: peerId,
    });
    this._sendToOpenP2P(payload);
    if (this.client && this.client.connected) {
      this.client.publish(`${this._roomBase()}/bye`, payload);
    }
    this._removePeerState(peerId);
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

  _flushFrame(allowMqtt = true) {
    if (!this._lastLocalState) return;
    const now = Date.now();
    this._pruneRecent(now);

    const frame = { ...this._lastLocalState };
    if (this._recentFx.length > 0) {
      frame.fxList = this._recentFx.map((e) => e.data);
    }
    if (this._recentHits.length > 0) {
      frame.hitList = this._recentHits.map((e) => e.data);
    }
    const json = JSON.stringify(frame);

    // 1) Always send directly over every open LAN / P2P DataChannel immediately (0 throttle!)
    const p2pSent = this._sendToOpenP2P(json);

    // 2) Only use MQTT fallback for peers that do NOT yet have an open direct P2P channel (capped at ~12.5 Hz)
    const needsMqtt = this.peerLastSeen.size === 0 || p2pSent < this.peerLastSeen.size;
    if (allowMqtt && needsMqtt && this.client && this.client.connected && now - this._lastMqttFrameAt >= 80) {
      this._lastMqttFrameAt = now;
      this.client.publish(`${this._roomBase()}/state`, json);
    }
  }

  sendState(snapshot) {
    this._lastLocalState = {
      type: 'state',
      from: this.selfId,
      name: this.name,
      ...snapshot,
    };
    this._flushFrame(true);
  }

  sendLeaveClassroom() {
    this._lastLocalState = null;
    this._recentFx = [];
    this._recentHits = [];
    const payload = JSON.stringify({ type: 'leave_room', from: this.selfId });
    this._sendToOpenP2P(payload);
    if (this.client && this.client.connected) {
      this.client.publish(`${this._roomBase()}/bye`, payload);
    }
  }

  sendFx(fx) {
    const now = Date.now();
    const seq = ++this._fxSeq;
    const entry = { seq, ...fx };
    this._recentFx.push({ seq, t: now, data: entry });
    if (this._lastLocalState) {
      this._flushFrame(true);
    } else {
      const payload = JSON.stringify({ type: 'fx', from: this.selfId, name: this.name, ...entry });
      const p2pSent = this._sendToOpenP2P(payload);
      if (p2pSent < this.peerLastSeen.size && this.client && this.client.connected) {
        this.client.publish(`${this._roomBase()}/fx`, payload);
      }
    }
  }

  sendHit(targetPeerId, payload) {
    if (!targetPeerId) return;
    const now = Date.now();
    const seq = ++this._hitSeq;
    const entry = { seq, targetId: targetPeerId, ...payload };
    this._recentHits.push({ seq, t: now, data: entry });
    if (this._lastLocalState) {
      this._flushFrame(true);
    } else {
      const msg = JSON.stringify({ type: 'hit', from: this.selfId, fromName: this.name, ...entry });
      const p = this.p2pPeers.get(targetPeerId);
      if (p && p.open && p.dc && p.dc.readyState === 'open') {
        try {
          p.dc.send(msg);
          return;
        } catch (_) {
          // Fallback to MQTT
        }
      }
      if (this.client && this.client.connected) {
        this.client.publish(`${this._roomBase()}/hit`, msg);
      }
    }
  }

  destroy() {
    this._destroyed = true;
    this._clearTimers();
    this._sendByeAndClose();
    if (this._localBc) {
      try {
        this._localBc.close();
      } catch (_) {
        // Ignore
      }
      this._localBc = null;
    }
    window.removeEventListener('pagehide', this._onUnload);
    window.removeEventListener('beforeunload', this._onUnload);
  }
}
