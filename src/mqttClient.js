/**
 * Minimal, zero-dependency MQTT 3.1.1 over WebSocket (WSS) client for browser real-time pub/sub.
 * Supports: CONNECT (Clean Session + optional Last Will), CONNACK, SUBSCRIBE (QoS 0),
 * PUBLISH (QoS 0), PINGREQ/PINGRESP keepalive, DISCONNECT, and multi-packet stream framing.
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function encodeRemainingLength(len) {
  const bytes = [];
  let x = len;
  do {
    let digit = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) digit |= 0x80;
    bytes.push(digit);
  } while (x > 0);
  return bytes;
}

export function encodeUtf8Field(str) {
  const data = textEncoder.encode(str);
  const out = new Uint8Array(2 + data.length);
  out[0] = (data.length >> 8) & 0xff;
  out[1] = data.length & 0xff;
  out.set(data, 2);
  return out;
}

function concatBytes(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export function buildConnectPacket(clientId, keepAliveSec = 25, will = null) {
  const protoHeader = new Uint8Array([
    0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, // "MQTT"
    0x04, // Protocol level 4 (3.1.1)
    will ? 0x06 : 0x02, // CleanSession=1, WillFlag=1/0, WillQoS=0, WillRetain=0
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const payloadParts = [encodeUtf8Field(clientId)];
  if (will) {
    payloadParts.push(encodeUtf8Field(will.topic));
    payloadParts.push(encodeUtf8Field(will.payload));
  }
  const body = concatBytes([protoHeader, ...payloadParts]);
  const rem = new Uint8Array(encodeRemainingLength(body.length));
  return concatBytes([new Uint8Array([0x10]), rem, body]);
}

export function buildSubscribePacket(packetId, topicFilter) {
  const idBytes = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const topicBytes = encodeUtf8Field(topicFilter);
  const qosByte = new Uint8Array([0x00]);
  const body = concatBytes([idBytes, topicBytes, qosByte]);
  const rem = new Uint8Array(encodeRemainingLength(body.length));
  return concatBytes([new Uint8Array([0x82]), rem, body]);
}

export function buildPublishPacket(topic, payloadStr) {
  const topicBytes = encodeUtf8Field(topic);
  const payloadBytes = textEncoder.encode(payloadStr);
  const body = concatBytes([topicBytes, payloadBytes]);
  const rem = new Uint8Array(encodeRemainingLength(body.length));
  return concatBytes([new Uint8Array([0x30]), rem, body]);
}

/**
 * Decodes as many complete MQTT packets as possible from `buf`.
 * Returns `{ packets, rest }`.
 */
export function decodeMqttPackets(buf) {
  const packets = [];
  let offset = 0;

  while (offset + 2 <= buf.length) {
    const header = buf[offset];
    let multiplier = 1;
    let remLen = 0;
    let idx = offset + 1;
    let digit = 0;
    let incomplete = false;

    do {
      if (idx >= buf.length) {
        incomplete = true;
        break;
      }
      digit = buf[idx++];
      remLen += (digit & 0x7f) * multiplier;
      multiplier *= 128;
    } while ((digit & 0x80) !== 0 && multiplier <= 128 * 128 * 128);

    if (incomplete) break;
    const totalLen = idx - offset + remLen;
    if (offset + totalLen > buf.length) break;

    const type = header >> 4;
    const payloadStart = idx;
    const payloadEnd = idx + remLen;

    if (type === 2 && remLen >= 2) {
      // CONNACK
      packets.push({ type: 'connack', returnCode: buf[payloadStart + 1] });
    } else if (type === 3 && remLen >= 2) {
      // PUBLISH
      const qos = (header >> 1) & 0x03;
      const tLen = (buf[payloadStart] << 8) | buf[payloadStart + 1];
      const topicStart = payloadStart + 2;
      const topicEnd = topicStart + tLen;
      if (topicEnd <= payloadEnd) {
        const topic = textDecoder.decode(buf.subarray(topicStart, topicEnd));
        const msgStart = qos > 0 ? topicEnd + 2 : topicEnd;
        const payload = msgStart <= payloadEnd ? textDecoder.decode(buf.subarray(msgStart, payloadEnd)) : '';
        packets.push({ type: 'publish', topic, payload });
      }
    } else if (type === 9) {
      packets.push({ type: 'suback' });
    } else if (type === 13) {
      packets.push({ type: 'pingresp' });
    }

    offset += totalLen;
  }

  return { packets, rest: buf.subarray(offset) };
}

export class MqttWsClient {
  constructor(url, { clientId, keepAliveSec = 25, will = null, onConnect, onMessage, onClose, onError }) {
    this.url = url;
    this.clientId = clientId;
    this.keepAliveSec = keepAliveSec;
    this.will = will;
    this.cb = { onConnect, onMessage, onClose, onError };

    this.ws = null;
    this.connected = false;
    this._closed = false;
    this._rxBuf = new Uint8Array(0);
    this._packetId = 1;
    this._pingTimer = null;
    this._connectTimeout = null;
  }

  connect(timeoutMs = 5500) {
    if (this._closed) return;
    try {
      this.ws = new WebSocket(this.url, 'mqtt');
      this.ws.binaryType = 'arraybuffer';
    } catch (err) {
      this.cb.onError?.(err);
      this.cb.onClose?.();
      return;
    }

    this._connectTimeout = setTimeout(() => {
      if (!this.connected && !this._closed) {
        this.cb.onError?.(new Error('MQTT connect timeout'));
        this.close(false);
      }
    }, timeoutMs);

    this.ws.onopen = () => {
      if (this._closed) return;
      const pkt = buildConnectPacket(this.clientId, this.keepAliveSec, this.will);
      this._sendRaw(pkt);
    };

    this.ws.onmessage = (ev) => {
      if (this._closed) return;
      const chunk = ev.data instanceof ArrayBuffer ? new Uint8Array(ev.data) : null;
      if (!chunk || chunk.length === 0) return;

      const merged = new Uint8Array(this._rxBuf.length + chunk.length);
      merged.set(this._rxBuf, 0);
      merged.set(chunk, this._rxBuf.length);

      const { packets, rest } = decodeMqttPackets(merged);
      this._rxBuf = rest.length > 0 ? new Uint8Array(rest) : new Uint8Array(0);

      for (const p of packets) {
        if (p.type === 'connack') {
          this._clearConnectTimeout();
          if (p.returnCode === 0) {
            this.connected = true;
            this._startKeepAlive();
            this.cb.onConnect?.();
          } else {
            this.cb.onError?.(new Error(`MQTT CONNACK rejected: ${p.returnCode}`));
            this.close(false);
          }
        } else if (p.type === 'publish') {
          this.cb.onMessage?.(p.topic, p.payload);
        }
      }
    };

    this.ws.onerror = (err) => {
      if (!this._closed) this.cb.onError?.(err);
    };

    this.ws.onclose = () => {
      this._clearTimers();
      const wasClosed = this._closed;
      this.connected = false;
      if (!wasClosed) {
        this._closed = true;
        this.cb.onClose?.();
      }
    };
  }

  subscribe(topicFilter) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const id = this._packetId++;
    if (this._packetId > 0xffff) this._packetId = 1;
    this._sendRaw(buildSubscribePacket(id, topicFilter));
  }

  publish(topic, payloadStr) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this._sendRaw(buildPublishPacket(topic, payloadStr));
  }

  close(graceful = true) {
    if (this._closed) return;
    this._closed = true;
    this._clearTimers();
    if (this.ws) {
      try {
        if (graceful && this.connected && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(new Uint8Array([0xe0, 0x00])); // DISCONNECT
        }
        this.ws.close();
      } catch (_) {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.connected = false;
  }

  _sendRaw(bytes) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(bytes);
      } catch (_) {
        // Ignore transient send errors
      }
    }
  }

  _startKeepAlive() {
    this._clearPingTimer();
    this._pingTimer = setInterval(() => {
      if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) {
        this._sendRaw(new Uint8Array([0xc0, 0x00])); // PINGREQ
      }
    }, Math.max(8000, (this.keepAliveSec - 6) * 1000));
  }

  _clearPingTimer() {
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
  }

  _clearConnectTimeout() {
    if (this._connectTimeout) {
      clearTimeout(this._connectTimeout);
      this._connectTimeout = null;
    }
  }

  _clearTimers() {
    this._clearPingTimer();
    this._clearConnectTimeout();
  }
}
