import { Peer } from 'peerjs';

const ROOM_PREFIX = 'recess-fps-v1-';
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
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

function makeShortId() {
  return Math.random().toString(36).slice(2, 8);
}

/**
 * Zero-backend WebRTC multiplayer hub using PeerJS with deterministic host election.
 * - Everyone in the same room tries to claim `<prefix><room>-host`.
 * - Whoever claims it becomes the lightweight star-topology relay host.
 * - Others receive `unavailable-id`, open a random client ID, and connect to the host.
 * - If the host disconnects, remaining clients re-elect a new host after jittered delay.
 */
export class MultiplayerClient {
  constructor(callbacks = {}) {
    this.cb = callbacks; // { onStatusChange, onRemoteState, onRemoteFx, onRemoteLeave, onHit }
    this.room = 'PUBLIC';
    this.name = `同學${Math.floor(100 + Math.random() * 900)}`;
    this.peer = null;
    this.selfId = '';
    this.isHost = false;
    this.status = 'offline'; // 'offline' | 'connecting' | 'connected' | 'error'
    this.hostConn = null;
    this.clientConns = new Map(); // peerId -> DataConnection (host only)
    this.knownPlayers = new Set(); // active peer IDs in this room (including menu or playing)
    this.hostStates = new Map(); // peerId -> latest in-game state (host only)
    this._lastLocalState = null;
    this._destroyed = false;
    this._retryTimer = null;
    this._generation = 0;

    this._onUnload = () => {
      this._sendByeAndClose();
    };
    window.addEventListener('pagehide', this._onUnload);
    window.addEventListener('beforeunload', this._onUnload);
  }

  _hostIdFor(room) {
    return `${ROOM_PREFIX}${room.toLowerCase()}-host`;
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
      isHost: this.isHost,
      peerCount: this.knownPlayers.size,
      totalOnline: this.status === 'connected' ? this.knownPlayers.size + 1 : 1,
      playerId: this.selfId,
      name: this.name,
    };
  }

  setName(rawName) {
    this.name = sanitizeNickname(rawName);
    if (this._lastLocalState) {
      this._lastLocalState.name = this.name;
    }
  }

  start(roomCode = 'PUBLIC') {
    this._destroyed = false;
    this.room = sanitizeRoomCode(roomCode);
    this._resetConnection();
    this._attemptHostOrClient(this._generation);
  }

  switchRoom(roomCode) {
    const next = sanitizeRoomCode(roomCode);
    if (next === this.room && this.status === 'connected') return;
    this.start(next);
  }

  _clearRetry() {
    if (this._retryTimer) {
      clearTimeout(this._retryTimer);
      this._retryTimer = null;
    }
  }

  _resetConnection() {
    this._generation++;
    this._clearRetry();
    this._sendByeAndClose();
    this.isHost = false;
    this.knownPlayers.clear();
    this.hostStates.clear();
    this.clientConns.clear();
    this.hostConn = null;
    this.status = 'connecting';
    this._emitStatus();
  }

  _sendByeAndClose() {
    if (this.selfId) {
      this._broadcastRaw({ type: 'bye', from: this.selfId });
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch (_) {
        // Ignore teardown errors
      }
      this.peer = null;
    }
  }

  _scheduleReconnect(delayMs = null) {
    if (this._destroyed) return;
    this._clearRetry();
    const wait = delayMs ?? (350 + Math.random() * 750);
    const gen = this._generation;
    this._retryTimer = setTimeout(() => {
      if (this._destroyed || gen !== this._generation) return;
      this._resetConnection();
      this._attemptHostOrClient(this._generation);
    }, wait);
  }

  _attemptHostOrClient(gen) {
    if (this._destroyed || gen !== this._generation) return;
    const hostId = this._hostIdFor(this.room);
    let settled = false;

    const peer = new Peer(hostId, {
      config: { iceServers: ICE_SERVERS },
    });
    this.peer = peer;

    peer.on('open', (id) => {
      if (gen !== this._generation || this._destroyed) {
        peer.destroy();
        return;
      }
      settled = true;
      this.isHost = true;
      this.selfId = id;
      this.status = 'connected';
      this._emitStatus();
    });

    peer.on('connection', (conn) => {
      if (gen !== this._generation || this._destroyed) {
        conn.close();
        return;
      }
      this._bindHostClientConn(conn, gen);
    });

    peer.on('error', (err) => {
      if (gen !== this._generation || this._destroyed) return;
      if (err && err.type === 'unavailable-id' && !settled) {
        // Another tab/player is already host -> join as client!
        settled = true;
        try {
          peer.destroy();
        } catch (_) {
          // Ignore
        }
        if (this.peer === peer) this.peer = null;
        this._connectAsClient(gen, hostId);
        return;
      }
      if (!settled) {
        this.status = 'error';
        this._emitStatus();
        this._scheduleReconnect(2600 + Math.random() * 1400);
      }
    });

    peer.on('disconnected', () => {
      if (gen !== this._generation || this._destroyed) return;
      try {
        peer.reconnect();
      } catch (_) {
        this._scheduleReconnect(1200);
      }
    });
  }

  _connectAsClient(gen, hostId) {
    if (this._destroyed || gen !== this._generation) return;
    const clientId = `${ROOM_PREFIX}${this.room.toLowerCase()}-c-${makeShortId()}`;
    const peer = new Peer(clientId, {
      config: { iceServers: ICE_SERVERS },
    });
    this.peer = peer;
    this.isHost = false;

    peer.on('open', (id) => {
      if (gen !== this._generation || this._destroyed) {
        peer.destroy();
        return;
      }
      this.selfId = id;
      const conn = peer.connect(hostId, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        if (gen !== this._generation || this._destroyed) return;
        this.status = 'connected';
        this.knownPlayers.add(hostId);
        conn.send({ type: 'hello', from: this.selfId, name: this.name });
        if (this._lastLocalState) {
          conn.send({ ...this._lastLocalState, from: this.selfId });
        }
        this._emitStatus();
      });

      conn.on('data', (msg) => {
        if (gen !== this._generation || this._destroyed) return;
        this._handleIncoming(msg, hostId);
      });

      conn.on('close', () => {
        if (gen !== this._generation || this._destroyed) return;
        this._clearAllRemotes();
        this.status = 'connecting';
        this._emitStatus();
        this._scheduleReconnect();
      });

      conn.on('error', () => {
        if (gen !== this._generation || this._destroyed) return;
        this._clearAllRemotes();
        this.status = 'connecting';
        this._emitStatus();
        this._scheduleReconnect();
      });
    });

    peer.on('error', (err) => {
      if (gen !== this._generation || this._destroyed) return;
      if (err && err.type === 'peer-unavailable') {
        // Host vanished between election check and connect -> re-elect immediately
        this._scheduleReconnect(200 + Math.random() * 400);
        return;
      }
      this.status = 'error';
      this._emitStatus();
      this._scheduleReconnect(2400 + Math.random() * 1400);
    });
  }

  _bindHostClientConn(conn, gen) {
    const peerId = conn.peer;
    this.clientConns.set(peerId, conn);

    conn.on('open', () => {
      if (gen !== this._generation || this._destroyed) return;
      this.knownPlayers.add(peerId);
      this._emitStatus();
      // Send current roster + host's own active state to the newly joined client
      const states = [];
      for (const st of this.hostStates.values()) {
        if (st.from !== peerId) states.push(st);
      }
      const peers = [...this.knownPlayers].filter((id) => id !== peerId);
      peers.push(this.selfId);
      conn.send({ type: 'roster', peers, states });
    });

    conn.on('data', (msg) => {
      if (gen !== this._generation || this._destroyed) return;
      if (!msg || typeof msg !== 'object') return;
      const from = msg.from || peerId;
      this.knownPlayers.add(from);

      if (msg.type === 'hello') {
        this._relayExcept(from, { type: 'peer_join', from, name: msg.name });
        this._emitStatus();
        return;
      }

      if (msg.type === 'hit' && msg.targetId) {
        if (msg.targetId === this.selfId) {
          this.cb.onHit?.(msg);
        } else {
          const targetConn = this.clientConns.get(msg.targetId);
          if (targetConn && targetConn.open) targetConn.send(msg);
        }
        return;
      }

      if (msg.type === 'state') {
        this.hostStates.set(from, msg);
      } else if (msg.type === 'leave_room' || msg.type === 'bye') {
        this.hostStates.delete(from);
      }

      this._handleIncoming(msg, from);
      this._relayExcept(from, msg);
    });

    const handleDisconnect = () => {
      if (gen !== this._generation || this._destroyed) return;
      this.clientConns.delete(peerId);
      this.knownPlayers.delete(peerId);
      this.hostStates.delete(peerId);
      this.cb.onRemoteLeave?.(peerId);
      this._relayExcept(peerId, { type: 'bye', from: peerId });
      this._emitStatus();
    };

    conn.on('close', handleDisconnect);
    conn.on('error', handleDisconnect);
  }

  _clearAllRemotes() {
    for (const id of [...this.knownPlayers]) {
      this.cb.onRemoteLeave?.(id);
    }
    this.knownPlayers.clear();
    this.hostStates.clear();
  }

  _handleIncoming(msg, senderId) {
    if (!msg || typeof msg !== 'object') return;
    const from = msg.from || senderId;
    if (from === this.selfId) return;

    if (msg.type === 'roster') {
      if (Array.isArray(msg.peers)) {
        msg.peers.forEach((id) => {
          if (id && id !== this.selfId) this.knownPlayers.add(id);
        });
      }
      if (Array.isArray(msg.states)) {
        msg.states.forEach((st) => {
          if (st && st.from && st.from !== this.selfId) {
            this.knownPlayers.add(st.from);
            this.cb.onRemoteState?.(st);
          }
        });
      }
      this._emitStatus();
      return;
    }

    if (msg.type === 'peer_join') {
      this.knownPlayers.add(from);
      this._emitStatus();
      return;
    }

    if (msg.type === 'state') {
      const wasNew = !this.knownPlayers.has(from);
      this.knownPlayers.add(from);
      this.cb.onRemoteState?.(msg);
      if (wasNew) this._emitStatus();
      return;
    }

    if (msg.type === 'fx') {
      this.cb.onRemoteFx?.(msg);
      return;
    }

    if (msg.type === 'hit') {
      if (msg.targetId === this.selfId) {
        this.cb.onHit?.(msg);
      }
      return;
    }

    if (msg.type === 'leave_room') {
      this.cb.onRemoteLeave?.(from);
      return;
    }

    if (msg.type === 'bye') {
      this.knownPlayers.delete(from);
      this.cb.onRemoteLeave?.(from);
      this._emitStatus();
    }
  }

  _relayExcept(excludeId, payload) {
    for (const [id, conn] of this.clientConns.entries()) {
      if (id === excludeId) continue;
      if (conn && conn.open) {
        try {
          conn.send(payload);
        } catch (_) {
          // Ignore send failures
        }
      }
    }
  }

  _broadcastRaw(payload) {
    if (this.isHost) {
      this._relayExcept(this.selfId, payload);
    } else if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send(payload);
      } catch (_) {
        // Ignore send failures
      }
    }
  }

  sendState(snapshot) {
    if (!this.selfId || this.status !== 'connected') return;
    const msg = {
      type: 'state',
      from: this.selfId,
      name: this.name,
      ...snapshot,
    };
    this._lastLocalState = msg;
    if (this.isHost) {
      this.hostStates.set(this.selfId, msg);
    }
    this._broadcastRaw(msg);
  }

  sendLeaveClassroom() {
    this._lastLocalState = null;
    if (!this.selfId) return;
    if (this.isHost) {
      this.hostStates.delete(this.selfId);
    }
    this._broadcastRaw({ type: 'leave_room', from: this.selfId });
  }

  sendFx(fx) {
    if (!this.selfId || this.status !== 'connected') return;
    this._broadcastRaw({
      type: 'fx',
      from: this.selfId,
      name: this.name,
      ...fx,
    });
  }

  sendHit(targetPeerId, payload) {
    if (!this.selfId || this.status !== 'connected' || !targetPeerId) return;
    const msg = {
      type: 'hit',
      from: this.selfId,
      fromName: this.name,
      targetId: targetPeerId,
      ...payload,
    };
    if (this.isHost) {
      const conn = this.clientConns.get(targetPeerId);
      if (conn && conn.open) {
        try {
          conn.send(msg);
        } catch (_) {
          // Ignore
        }
      }
    } else if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send(msg);
      } catch (_) {
        // Ignore
      }
    }
  }

  destroy() {
    this._destroyed = true;
    this._clearRetry();
    this._sendByeAndClose();
    window.removeEventListener('pagehide', this._onUnload);
    window.removeEventListener('beforeunload', this._onUnload);
  }
}
