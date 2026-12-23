/**
 * Tells the server that something went wrong, as one word from a short list and nothing else.
 * No picture, no file name, no typed words, no cookies. Skipped when the browser asks sites not to track.
 */
export const CODES = Object.freeze(["file_empty", "file_too_large", "bad_magic_bytes", "bad_header", "invalid_dimensions", "dimension_mismatch", "decode_failed", "decode_timeout", "engine_load_failed", "webgl_unavailable", "encoder_unavailable", "export_failed"]);

const last = new Map(); let sent = 0;
export function report(code) {
  if (!CODES.includes(code) || navigator.globalPrivacyControl || !/^https?:$/.test(location.protocol)) return;
  const now = Date.now(); if (sent >= 20 || now - (last.get(code) ?? -1e9) < 10_000) return;   // one visitor can't flood it by accident
  last.set(code, now); sent++;
  fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ v: 1, code }), credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", keepalive: true }).catch(() => {});
}
