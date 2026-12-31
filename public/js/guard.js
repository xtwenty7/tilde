/**
 * The front door of "Snap your own".
 *
 * Nothing is uploaded, so the thing to protect is the visitor's own browser tab.
 * Every file is checked here BEFORE the browser is allowed to decode it:
 *   1. size          so a huge file is never read into memory
 *   2. magic bytes   so the name and the browser's guess at the type are never trusted
 *   3. dimensions    read from the file's own header, so a small file that would
 *                    unpack into gigabytes of pixels (a decompression bomb) is refused
 *   4. after decode  the real size must not be bigger than the header promised
 *
 * This module has no DOM code in steps 1 to 3, so it is tested directly in Node.
 */

export const LIMITS = Object.freeze({
  maxBytes: 30 * 1024 * 1024,   // 30 MiB. A 48-megapixel phone photo is usually under 15
  minSide: 16,
  maxSide: 12_000,              // pixels
  maxPixels: 50_000_000,        // 50 megapixels is about 200 MB once decoded
  decodeMs: 20_000,
  maxHeaderReads: 400,          // no file gets to keep the parser busy
  maxMetaBytes: 1024 * 1024,    // HEIC and AVIF keep their sizes in a "meta" box
  maxNamesBytes: 1024,          // and start with a list of names for what they are. Real ones need about 40
  maxName: 40,
  maxNote: 120,
});

/** The only reasons a picture can be refused. The Worker accepts these words and no others. */
export const REASONS = Object.freeze({
  file_empty: "That file is empty.",
  file_too_large: "That picture is over 30 MB. Try a smaller copy.",
  bad_magic_bytes: "That isn't a picture Tilde can read. Use a JPG, PNG, WebP, HEIC or AVIF.",
  bad_header: "That picture looks damaged. Try opening it and saving a new copy.",
  invalid_dimensions: "That picture is too big or too small. It can be up to 12,000 pixels on a side and 50 megapixels in all.",
  dimension_mismatch: "That picture isn't the size it says it is, so Tilde stopped.",
  decode_failed: "This browser can't open that picture. Try a JPG or PNG.",
  decode_timeout: "That picture took too long to open. Try a smaller copy.",
});

export class Rejected extends Error {
  constructor(code) { super(code); this.name = "Rejected"; this.code = Object.hasOwn(REASONS, code) ? code : "bad_header"; }
}
const refuse = code => { throw new Rejected(code); };

const text = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));
const u16 = (b, at) => (b[at] << 8) | b[at + 1];
const u16le = (b, at) => b[at] | (b[at + 1] << 8);
const u24le = (b, at) => b[at] | (b[at + 1] << 8) | (b[at + 2] << 16);
const u32 = (b, at) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;

/** Work out the type from the first bytes alone. Returns null for anything not on the list. */
export function sniff(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && u32(b, 0) === 0x89504e47 && u32(b, 4) === 0x0d0a1a0a) return "image/png";
  if (b.length >= 12 && text(b, 0, 4) === "RIFF" && text(b, 8, 4) === "WEBP") return "image/webp";
  if (b.length >= 12 && text(b, 4, 4) === "ftyp") {
    const size = Math.min(u32(b, 0), b.length), brands = [text(b, 8, 4)];
    for (let at = 16; at + 4 <= size; at += 4) brands.push(text(b, at, 4));
    if (brands.includes("avis")) return null;                          // an animation. Its frames carry a size of their own, which isn't the one we read
    if (brands.includes("avif")) return "image/avif";
    if (brands.some(x => ["heic", "heix", "heim", "heis", "mif1"].includes(x))) return "image/heic";
  }
  return null;
}

/** Reads small pieces of a file on demand, with a cap on how many. */
function reader(file) {
  let reads = 0;
  return async (at, length) => {
    if (++reads > LIMITS.maxHeaderReads) refuse("bad_header");
    if (at < 0 || at + length > file.size) refuse("bad_header");
    return new Uint8Array(await file.slice(at, at + length).arrayBuffer());
  };
}

const sizes = {
  async "image/png"(read) {
    const b = await read(8, 21);                                       // the first chunk must be IHDR
    if (u32(b, 0) !== 13 || text(b, 4, 4) !== "IHDR") refuse("bad_header");
    if (![1, 2, 4, 8, 16].includes(b[16]) || ![0, 2, 3, 4, 6].includes(b[17])) refuse("bad_header");
    return [u32(b, 8), u32(b, 12)];
  },
  async "image/jpeg"(read) {
    let at = 2;
    for (;;) {                                                         // hop from marker to marker until the frame header
      let b = await read(at, 4);
      while (b[0] === 0xff && b[1] === 0xff) b = await read(++at, 4);  // padding is allowed between markers
      if (b[0] !== 0xff) refuse("bad_header");
      const m = b[1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { at += 2; continue; }
      if (m === 0xd9 || m === 0xda) refuse("bad_header");              // picture data before any size
      const length = u16(b, 2); if (length < 2) refuse("bad_header");
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        if (length < 8) refuse("bad_header");
        const f = await read(at + 4, 5); return [u16(f, 3), u16(f, 1)];
      }
      at += 2 + length;
    }
  },
  async "image/webp"(read) {
    const b = await read(12, 18), kind = text(b, 0, 4);
    if (kind === "VP8X") return [u24le(b, 12) + 1, u24le(b, 15) + 1];
    if (kind === "VP8L") { if (b[8] !== 0x2f) refuse("bad_header"); const v = (b[9] | (b[10] << 8) | (b[11] << 16) | (b[12] << 24)) >>> 0; return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1]; }
    if (kind === "VP8 ") { if (b[11] !== 0x9d || b[12] !== 0x01 || b[13] !== 0x2a) refuse("bad_header"); return [u16le(b, 14) & 0x3fff, u16le(b, 16) & 0x3fff]; }
    return refuse("bad_header");
  },
  "image/heic": isoSize,
  "image/avif": isoSize,
};

/** HEIC and AVIF: find meta > iprp > ipco > ispe. A file can list several sizes. None of them may be too big, and the biggest is the one we go by.
 *  The whole file is walked, not only as far as the sizes. "moov" is a film, whose frames have sizes of their own, and there's never a second "meta" in an honest file.
 *  Once we have the sizes, a phone may have stuck a clip or its own notes on the end. Those aren't part of the picture, so that's where we stop. */
async function isoSize(read, file) {
  let at = 0, found = null;
  for (let i = 0; at + 8 <= file.size; i++) {
    if (i >= 64) refuse("bad_header");
    const h = await read(at, 8), kind = text(h, 4, 4); let size = u32(h, 0), hdr = 8;
    if (found && (kind === "ftyp" || (size === 1 && at + 16 > file.size))) break;
    if (size === 0) size = file.size - at;                             // "until the end of the file"
    else if (size === 1) { const long = await read(at + 8, 8); size = u32(long, 0) * 2 ** 32 + u32(long, 4); hdr = 16; }   // the real size follows, in 64 bits
    if (size < hdr || at + size > file.size) { if (found) break; refuse("bad_header"); }
    if (kind === "moov") refuse("bad_magic_bytes");
    if (kind === "meta") {
      if (found || size > LIMITS.maxMetaBytes) refuse("bad_header");
      const b = await read(at, size); let best = null, seen = 0;
      const walk = (from, to, path) => {
        while (from + 8 <= to) {
          if (++seen > 4096) refuse("bad_header");
          const n = u32(b, from), k = text(b, from + 4, 4); if (n < 8 || from + n > to) refuse("bad_header");
          if ((path === "meta" && k === "iprp") || (path === "iprp" && k === "ipco")) walk(from + 8, from + n, k);
          else if (path === "ipco" && k === "ispe") { if (n < 20) refuse("bad_header"); const w = u32(b, from + 12), h2 = u32(b, from + 16); if (tooBig(w, h2)) refuse("invalid_dimensions"); if (!best || w * h2 > best[0] * best[1]) best = [w, h2]; }
          from += n;
        }
      };
      walk(hdr + 4, size, "meta");
      found = best ?? refuse("bad_header");
    }
    at += size;
  }
  return found ?? refuse("bad_header");
}

const tooBig = (width, height) => Math.max(width, height) > LIMITS.maxSide || width * height > LIMITS.maxPixels;

export function checkSize(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)) refuse("invalid_dimensions");
  if (Math.min(width, height) < LIMITS.minSide || tooBig(width, height)) refuse("invalid_dimensions");
}

/** Steps 1 to 3. Takes a File or Blob, returns what it really is, or throws Rejected. */
export async function inspect(file) {
  if (!file || !file.size) refuse("file_empty");
  if (file.size > LIMITS.maxBytes) refuse("file_too_large");
  const start = n => file.slice(0, n).arrayBuffer().then(b => new Uint8Array(b)), look = b => sniff(b) ?? refuse("bad_magic_bytes");
  const head = await start(64), type = look(head), names = type === "image/avif" || type === "image/heic" ? u32(head, 0) : 0;
  if (names > LIMITS.maxNamesBytes || names > file.size) refuse("bad_header");
  if (names > head.length) look(await start(names));                   // the list of names goes on. "This is an animation" may be the last thing on it, so read it all
  const [width, height] = await sizes[type](reader(file), file);
  checkSize(width, height);
  return { type, width, height };
}

/** Step 4: decode it, as the type we found rather than the type it claimed, with a time limit. */
export async function decode(file, found) {
  const url = URL.createObjectURL(new Blob([file], { type: found.type })), img = new Image(); let timer;
  try {
    img.decoding = "async"; img.src = url;
    await Promise.race([img.decode().catch(() => refuse("decode_failed")), new Promise((_, no) => { timer = setTimeout(() => no(new Rejected("decode_timeout")), LIMITS.decodeMs); })]);
    const w = img.naturalWidth, h = img.naturalHeight;
    checkSize(w, h);
    if (w * h > found.width * found.height || Math.max(w, h) > Math.max(found.width, found.height)) refuse("dimension_mismatch");
    return img;
  } catch (e) { img.removeAttribute("src"); throw e; }
  finally { clearTimeout(timer); URL.revokeObjectURL(url); }
}

/** A file name is only ever used to name the download. Letters, digits, spaces, - and _ survive. */
export const safeName = name => String(name ?? "").normalize("NFC").replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, LIMITS.maxName).trim() || "My wallpaper";

/** Hidden words become ones and zeros in a texture. They never touch the page's HTML. */
export const safeNote = note => [...String(note ?? "").normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Cs}]+/gu, " ").trim()].slice(0, LIMITS.maxNote).join("");
