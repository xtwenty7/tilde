/** Handing a finished file to the visitor, and fingerprinting it. */
export const mb = bytes => bytes < 995_000 ? (bytes / 1e6).toFixed(1) : String(Math.round(bytes / 1e6));

export async function sha256(blob) {
  if (!crypto.subtle) return null;                                   // only on https
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, "0")).join("");
}

/** On a phone, open the share sheet, which is where "Save Image" lives. Anywhere else, download it. */
export async function hand(blob, name, { share = false } = {}) {
  const file = share && typeof File === "function" ? new File([blob], name, { type: blob.type }) : null;
  if (file && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return "shared"; }
    catch (e) { if (e?.name === "AbortError") return "closed"; }     // anything else: fall through to a download
  }
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; a.hidden = true; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "downloaded";
}
