/**
 * Every way a picture can leave "Feed it a photo", and the one place that decides who may use each.
 *
 * All of them are free today. To charge for one later, change its `access` from "free" to a plan name and
 * teach `entitled` how to check it. The maker already asks `authorize` before every save, and already
 * handles "no", so nothing else in the flow has to change.
 *
 * Be clear about what this is: the whole maker runs in the visitor's browser, so anyone can edit this
 * file in their own tab and get past it. It's a shop sign, not a lock. A real lock needs a server that
 * does the paid part of the work, or holds back something the browser can't make. See ARCHITECTURE.md.
 */
export const EXPORTS = Object.freeze({
  "video-full": Object.freeze({ kind: "video", label: "Full size", scale: 1, access: "free" }),
  "video-half": Object.freeze({ kind: "video", label: "Half size", scale: .5, access: "free" }),
  "still": Object.freeze({ kind: "still", label: "Picture", scale: 1, access: "free" }),
});

/** Does this visitor have the plan? There are no plans yet, so nobody does. */
async function entitled() { return false; }

/** Returns { ok: true, id, kind, width, height } or { ok: false, reason: "unknown_export" | "locked" }. */
export async function authorize(id, [width, height], { catalogue = EXPORTS, check = entitled } = {}) {
  const x = Object.hasOwn(catalogue, id) ? catalogue[id] : null;
  if (!x) return { ok: false, reason: "unknown_export" };
  if (x.access !== "free" && !(await check(x.access))) return { ok: false, reason: "locked" };
  const even = n => Math.max(2, Math.round(n * x.scale / 2) * 2);
  return { ok: true, id, kind: x.kind, width: even(width), height: even(height) };
}
