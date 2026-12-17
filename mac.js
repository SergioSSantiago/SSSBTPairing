export function parseMac(text) {
  const parts = String(text ?? "").trim().split(/[:.\s-]+/).filter(Boolean);
  if (parts.length !== 6) return null;
  const bytes = new Uint8Array(6);
  for (let i = 0; i < 6; i++) {
    if (!/^[0-9a-fA-F]{1,2}$/.test(parts[i])) return null;
    bytes[i] = Number.parseInt(parts[i], 16);
  }
  return bytes;
}

export function formatMac(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(":").toUpperCase();
}

export function toBytes(data) {
  if (data instanceof DataView) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  return new Uint8Array(data);
}

export function hex(data) {
  return [...toBytes(data)].map((b) => b.toString(16).padStart(2, "0")).join(" ");
}

/** Eight-byte master record: 01 00 plus the address in display order. */
export function masterReport(mac) {
  const data = new Uint8Array(8);
  data[0] = 0x01;
  data[1] = 0x00;
  data.set(mac, 2);
  return data;
}

/** Same 01 00 record, padded with zeros to a chosen length. */
export function masterReportSized(mac, size) {
  const head = masterReport(mac);
  const data = new Uint8Array(size);
  data.set(head.subarray(0, Math.min(size, head.length)));
  return data;
}

/**
 * Seven bytes sent through Chrome's WebHID feature report. The controller
 * stores them as the eight-byte record 01 00 plus the address.
 */
export function masterReportBluez(mac) {
  const data = new Uint8Array(7);
  data[0] = 0x01;
  data.set(mac, 1);
  return data;
}

export function macFromMasterReport(data) {
  const payload = masterPayload(data);
  if (!payload) return null;
  if (payload.length >= 8 && payload[1] === 0x00) return payload.subarray(2, 8);
  if (payload.length >= 7) return payload.subarray(1, 7);
  return null;
}

/** Feature 0xF2 stores the device address at byte 4, in display order. */
export function macFromDeviceReport(data) {
  const raw = toBytes(data);
  if (raw.length < 10 || raw[0] !== 0xf2) return null;
  return raw.subarray(4, 10);
}

export function isSixaxisMasterReport(data) {
  const payload = masterPayload(data);
  return Boolean(payload && payload.length >= 7);
}

export function isEmptyReport(data) {
  const raw = toBytes(data);
  return raw.length >= 8 && raw.every((byte) => byte === 0);
}

function masterPayload(data) {
  const raw = toBytes(data);
  const payload = raw.length > 0 && raw[0] === 0xf5 ? raw.subarray(1) : raw;
  if (payload.length === 0 || payload[0] !== 0x01) return null;
  return payload;
}

export function sameMac(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
