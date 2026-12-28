/* Tilde: turns a picture into a looping field of ones and zeros.
   Everything here runs in the visitor's own browser. Nothing is sent anywhere. */
import { Muxer, ArrayBufferTarget } from "./mp4-muxer.mjs";

export const FPS = 12, SECONDS = 20, FRAMES = FPS * SECONDS;
export const MOTIONS = ["rain", "ripple", "quiet"];

/* JetBrains Mono, only the marks used here, every weight from hairline to heavy (SIL Open Font License 1.1) */
const FACE = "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";
export async function ready() { const f = new FontFace("Tilde Marks", Uint8Array.from(atob(FACE), c => c.charCodeAt(0)), { weight: "100 800" }); await f.load(); document.fonts.add(f); }

const RAMP = 16, LETTERS = " .:-~=+*oxk#%@", LINES = "|/-\\";
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D pic, marks, note, form;
uniform vec2 res, cells, sheet; uniform vec4 place; uniform vec2 soft, heart;
uniform float t, light, tint, lod, aspect, depth, inks[48]; uniform int motion, bits, lone, letters;
out vec4 o;
const float TAU = 6.2831853; const int N = 16;
float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float h2(vec2 v){ vec3 q = fract(vec3(v.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 at(vec2 uv){ return (uv - place.xy) / place.zw; }
vec4 look(sampler2D s, vec2 uv){ vec2 q = at(uv); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec4(.5, .5, 0., 0.); vec4 c = textureLod(s, q, lod); return c; }
float tone(vec2 uv){ vec2 q = at(uv); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 0.;
  vec2 e = min(q, 1. - q), f = mix(vec2(1.), smoothstep(0., .12, e), soft); return pow(textureLod(pic, q, lod).a, light) * f.x * f.y; }
// how heavy a mark has to be to give this much light
float weigh(float want, int set){ int base = set * N; for (int i = 1; i < N; i++) { float a = inks[base + i - 1], b = inks[base + i]; if (want <= b) return float(i - 1) + clamp((want - a) / max(.0001, b - a), 0., 1.); } return float(N - 1); }
float mark(float col, float row, vec2 in_){ return texture(marks, (vec2(col, row) + clamp(in_, .5 / (res / cells), 1. - .5 / (res / cells))) / sheet).r; }
/* On a Mac's lock screen this film plays round the clock and the password, and stops short of them: there you see its first picture, held still.
   So any light that comes and goes near those two leaves a patch behind that doesn't. This is how far a spot is from them, in screen heights. mac/Lock.swift has the same two places */
float away(vec2 uv){ if (aspect < 1.) return 9.; float x = max(0., (abs(uv.x - .5) - .205) * aspect); return min(length(vec2(x, max(0., uv.y - .275))), length(vec2(x, max(0., .675 - uv.y)))); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), uv = px / res, g = uv * cells, c = floor(g), in_ = g - c, mid = (c + .5) / cells, one = 1. / cells;
  float seed = h2(c + 7.), seed2 = h2(c * 1.7 + 91.), a = TAU * t;
  float v = tone(mid), was = v; vec4 f = look(form, mid), p = look(pic, mid);

  // the light: it circles slowly, catching each slope as it turns to face it, and passes over like a moon
  float off = away(mid), roam = smoothstep(.02, .21, off), sway = smoothstep(.03, .20, off);          // near the clock and the password it keeps still
  vec2 n = (f.rg * 2. - 1.), dir = vec2(0., -.55) + roam * vec2(cos(a), -.35 * sin(a)); vec2 moon = vec2(.5 + .62 * cos(a), .30 - .16 * sin(a));
  float pass = exp(-dot((mid - moon) * vec2(aspect, 1.), (mid - moon) * vec2(aspect, 1.)) / .34);
  v *= 1. + depth * .55 * dot(n, dir); v *= mix(1., mix(.92, .66 + .56 * pass, roam), min(1., .4 + .6 * depth));
  float deep = v * v * (3. - 2. * v); v = mix(v, deep * (.55 + .45 * smoothstep(.12, .62, v)) + v * .15, .72 * min(1.4, depth));
  float far = length((mid - .5) * vec2(1.05, 1.15)); v *= 1. - .55 * smoothstep(.36, .82, far);

  float stir = .006, warm = 0., bare = 0.; float back = 1. - smoothstep(.015, .10, v);   // weather stays behind the subject
  if (motion == 0) {
    for (int k = 0; k < 2; k++) {
      float id = c.x + float(k) * 517., r = h1(id + 3.); if (r > (k == 0 ? .60 : .14)) continue;
      float falls = r < .42 ? 2. : 3., len = 10. + 30. * h1(id + 11.), run = cells.y + len * 2.2, near = h1(id + 47.);
      float d = fract(t * falls + h1(id + 29.)) * run - c.y; if (d < 0.) continue;
      bare = max(bare, (exp(-d / len * 3.) * .26 + (1. - smoothstep(0., 1.3, d)) * .42) * (.25 + .75 * near * near)); if (k == 0 && int(c.x) == lone) warm = max(warm, exp(-d / 7.));
      stir = max(stir, .55 * exp(-d / 3.) * (.25 + .75 * back));
    }
    bare *= back; warm *= back;
  } else if (motion == 1) {
    float r = length((mid - heart) * vec2(aspect, 1.)), w = fract(r * .95 - t * 3.), ring = exp(-pow((w - .5) / .13, 2.));
    v *= .86 + .46 * mix(.23, ring, sway); stir = max(stir, ring * .16);
  }
  // inside each mark, the strokes keep the picture's own fine detail, so edges stay sharp
  float fine = clamp(pow(textureLod(pic, clamp(at(uv), 0., 1.), max(0., lod - 2.2)).a, light) * (v / max(.004, was)), v * .30, v * 1.7 + .10);
  v = max(v, bare); v = max(v, warm * .7); v = clamp(v, 0., 1.); fine = clamp(max(fine, max(bare, warm * .7)), 0., 1.);

  int bit;
  if (bits > 0) { int k = int(c.x) + int(h1(c.y + 5.) * float(bits)); bit = texelFetch(note, ivec2((k % bits) & 1023, (k % bits) >> 10), 0).r > .5 ? 1 : 0; stir = stir < .05 ? .0008 : stir; }
  else { float i = mod(c.x + floor(h1(c.y + 5.) * 8.), 8.); int b = int(textureLod(pic, clamp(at(vec2((c.x - i + 4.) / cells.x, mid.y)), 0., 1.), lod).a * 255. + .5); bit = (b >> (7 - int(i))) & 1; if (b < 6) bit = seed2 > .5 ? 1 : 0; }
  if (h2(c + floor(fract(t + seed) * 80.) * 13.7) < stir) bit = 1 - bit;

  // outlines: where the light drops away sharply
  float gx = tone(mid + vec2(one.x, 0.)) - tone(mid - vec2(one.x, 0.)), gy = (tone(mid + vec2(0., one.y)) - tone(mid - vec2(0., one.y))) * .667, edge = length(vec2(gx, gy)) * .5;
  float ink, ask = pow(v, .80);
  if (letters == 1) {
    float ln = degrees(atan(gy, gx)); ln = mod(ln + 180., 180.);
    if (edge > .13 && v > .03) ink = mark((ln < 22.5 || ln >= 157.5) ? 14. : ln < 67.5 ? 15. : ln < 112.5 ? 16. : 17., 2., in_);
    else { float best = 9., at_ = 0.; for (int i = 0; i < 14; i++) { float d = abs(inks[2 * N + i] - ask); if (d < best) { best = d; at_ = float(i); } } ink = mark(at_, 2., in_); }
  } else {
    float w = weigh(min(1., ask + min(.16, edge * .5) * step(.03, v)), bit), lo = floor(w); ink = mix(mark(lo, float(bit), in_), mark(min(15., lo + 1.), float(bit), in_), w - lo);
  }
  float lit = mix(v, fine, .85), lum = v < .012 ? 0. : (.27 + .92 * pow(lit, .80)) * smoothstep(.0, .035, lit);
  vec3 silver = mix(vec3(.60, .66, .80), vec3(1.), smoothstep(.02, .60, lit));                    // cool in the shade, white where it's lit
  vec3 own = p.rgb / max(.02, max(p.r, max(p.g, p.b)));
  vec3 col = mix(silver, mix(own, vec3(1.), .08), tint * step(.02, v - bare));
  col = mix(col, vec3(1., .70, .42), clamp(f.a * (1. - tint) + smoothstep(.1, .3, warm), 0., 1.));   // a lamp in the picture stays a lamp
  o = vec4(col * min(1., lum) * ink, 1.);
}`;

/* ---- reading the picture ---- */
const blur = (a, w, h, r) => { // three box passes, close enough to a gaussian
  const n = 2 * r + 1; let s = a, d = new Float32Array(a.length);
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < h; y++) { let q = 0; const o = y * w; for (let x = -r; x <= r; x++) q += s[o + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) { d[o + x] = q / n; q += s[o + Math.min(w - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; } }
    const e = new Float32Array(a.length);
    for (let x = 0; x < w; x++) { let q = 0; for (let y = -r; y <= r; y++) q += d[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) { e[y * w + x] = q / n; q += d[Math.min(h - 1, y + r + 1) * w + x] - d[Math.max(0, y - r) * w + x]; } }
    s = e; d = new Float32Array(a.length);
  } return s;
};
/* guided filter: flattens grain, keeps edges */
const smooth = (a, w, h, r, eps) => { const n = a.length, m = blur(a, w, h, r), sq = new Float32Array(n); for (let i = 0; i < n; i++) sq[i] = a[i] * a[i]; const s2 = blur(sq, w, h, r), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = Math.max(0, s2[i] - m[i] * m[i]); A[i] = v / (v + eps); B[i] = m[i] * (1 - A[i]); } const p = blur(A, w, h, r), q = blur(B, w, h, r), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = p[i] * a[i] + q[i]; return o; };
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

export function read(source, sw, sh) {
  const k = Math.min(1, 1600 / Math.max(sw, sh)), w = Math.max(8, Math.round(sw * k)), h = Math.max(8, Math.round(sh * k)), n = w * h;
  const cv = canvas(w, h), cx = cv.getContext("2d", { willReadFrequently: true }); cx.imageSmoothingQuality = "high"; cx.drawImage(source, 0, 0, w, h);
  const d = cx.getImageData(0, 0, w, h).data, L = new Float32Array(n), mask = new Float32Array(n).fill(1);
  let clear = 0; for (let i = 0; i < n; i++) { L[i] = (.2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]) / 255; if (d[i * 4 + 3] < 240) clear++; }
  let cut = clear > n * .02;
  if (cut) for (let i = 0; i < n; i++) mask[i] = d[i * 4 + 3] / 255;
  else { // a plain light backdrop is paper, not part of the picture, so let it go dark
    const edge = []; for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
    const m = [0, 1, 2].map(c => edge.reduce((a, i) => a + d[i * 4 + c], 0) / edge.length), off = i => Math.hypot(d[i * 4] - m[0], d[i * 4 + 1] - m[1], d[i * 4 + 2] - m[2]);
    const plain = edge.filter(i => off(i) < 26).length / edge.length;
    if (plain > .9 && (.2126 * m[0] + .7152 * m[1] + .0722 * m[2]) > 140) {
      cut = true; const todo = edge.filter(i => off(i) < 30); for (const i of todo) mask[i] = 0;
      while (todo.length) { const i = todo.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && mask[j] && off(j) < 30) { mask[j] = 0; todo.push(j); } }
      // a flat drawing, such as a logo: its holes are paper too
      let q = 0, c = [0, 0, 0], same = 0; for (let i = 0; i < n; i++) if (off(i) > 60) { q++; for (let k = 0; k < 3; k++) c[k] += d[i * 4 + k]; }
      for (let i = 0; i < n; i++) if (off(i) > 60 && Math.hypot(d[i * 4] - c[0] / q, d[i * 4 + 1] - c[1] / q, d[i * 4 + 2] - c[2] / q) < 50) same++;
      if (same > q * .85) for (let i = 0; i < n; i++) mask[i] = Math.min(1, off(i) / 120);
      else mask.set(blur(mask, w, h, 1));
    }
  }
  const levels = a => { const b = new Uint32Array(512); let q = 0; for (let i = 0; i < n; i++) if (mask[i] > .5) { b[Math.max(0, Math.min(511, a[i] * 384 + 64 | 0))]++; q++; }
    return p => { let s = 0; for (let i = 0; i < 512; i++) { s += b[i]; if (s >= q * p) return (i - 64) / 384; } return 1; }; };
  const raw = levels(L), flat = cut && raw(.9) - raw(.1) < .16;
  if (flat) L.fill(.92);
  else {
    // Split the picture into broad light, middle shapes and fine detail, then rebuild it with the broad light held back.
    // That is what gives a photo depth: feathers show in the shadow, and the fog stays in layers.
    const S = Math.max(w, h), R = k => Math.max(1, Math.round(S / k)), calm = smooth(L, w, h, R(864), .0004), q = levels(calm); let lo = q(.004), hi = Math.max(lo + .08, q(.996));
    if (!cut) { // a flat dark sky or wall should be night
      const b = new Float32Array(100); for (let i = 0; i < n; i++) b[Math.min(99, Math.max(0, calm[i] * 100 | 0))]++; let at = 0, top = 0;
      for (let i = 1; i < 14; i++) { let c = 0; for (let k = Math.max(0, i - 2); k <= i + 2; k++) c += b[k]; if (c > top) { top = c; at = i; } } if (top > n * .5) lo = Math.max(lo, Math.min(hi * .35, at / 100 + .02)); }
    // work in stops, like a camera: equal steps of light count equally, in shadow or in sun
    const stops = new Float32Array(n), F = .035; for (let i = 0; i < n; i++) stops[i] = Math.log2((Math.min(1.05, Math.max(0, (calm[i] - lo) / (hi - lo))) + F) / F) / Math.log2((1 + F) / F);
    const mid = smooth(stops, w, h, R(110), .0022), wide = smooth(stops, w, h, R(18), .006); let m = 0, c = 0;
    for (let i = 0; i < n; i++) { const b = wide[i] ** 2.35, v = b * 1.42 / (1 + .75 * b) + (mid[i] - wide[i]) * 1.05 + (stops[i] - mid[i]) * 1.35; L[i] = Math.min(1, Math.max(0, v)); if (mask[i] > .5 && L[i] > .02) { m += L[i]; c++; } }
    const g = Math.min(1.5, Math.max(.6, Math.log(.31) / Math.log(Math.min(.95, m / Math.max(1, c))))); for (let i = 0; i < n; i++) { const v = L[i] ** g; L[i] = cut ? .14 + .86 * v : v; }
  }
  const S = Math.max(w, h), Z = new Float32Array(n); for (let i = 0; i < n; i++) Z[i] = L[i] * mask[i];
  const z1 = blur(Z, w, h, Math.max(1, Math.round(S / 320))), z2 = blur(Z, w, h, Math.max(3, Math.round(S / 90))), form = new Uint8Array(n * 4); let lamps = 0; const lamp = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y ? i - w : i, e = y < h - 1 ? i + w : i;
    const gx = (z1[l] - z1[r]) * S / 320 * .8 + (z2[l] - z2[r]) * S / 90 * 1.1, gy = (z1[u] - z1[e]) * S / 320 * .8 + (z2[u] - z2[e]) * S / 90 * 1.1, k = 1 / Math.sqrt(1 + gx * gx + gy * gy); form[i * 4] = 127.5 + 127 * gx * k; form[i * 4 + 1] = 127.5 + 127 * gy * k;
    const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; if (R > 175 && R >= G && G >= B) { lamp[i] = Math.min(1, Math.max(0, ((R - B) / R - .60) * 6)); lamps += lamp[i]; } }
  if (lamps < n * .008) for (let i = 0; i < n; i++) form[i * 4 + 3] = 255 * lamp[i];
  // the heart of the picture is where most of the light is
  let mx = 0, my = 0, mt = 0; const px = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const v = L[i] * mask[i], v2 = v * v; mx += (i % w) * v2; my += (i / w | 0) * v2; mt += v2; for (let c = 0; c < 3; c++) px[i * 4 + c] = d[i * 4 + c]; px[i * 4 + 3] = v * 255 + .5; }
  return { w, h, px, form, heart: mt ? [mx / mt / w, my / mt / h] : [.5, .5], cut };
}

/* ---- drawing ---- */
export class Bits {
  constructor(cv) {
    const gl = this.gl = cv.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" }); this.cv = cv;
    if (!gl) throw new Error("webgl");
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    this.u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; this.u[n] = gl.getUniformLocation(p, n); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); this.tex = ["pic", "marks", "note", "form"].map((n, i) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(this.u[n], i); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i === 1 ? gl.LINEAR : i === 2 ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, i === 2 ? gl.NEAREST : gl.LINEAR); return x; });
    this.bits = 0;
  }
  on(i) { this.gl.activeTexture(this.gl.TEXTURE0 + i); }
  picture(p) { const gl = this.gl; this.p = p; this.on(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, p.w, p.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.px); gl.generateMipmap(gl.TEXTURE_2D); this.on(3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, p.w, p.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.form); gl.generateMipmap(gl.TEXTURE_2D); }
  note(text) {
    const gl = this.gl, b = new TextEncoder().encode(text ? text + " " : ""), n = this.bits = b.length * 8; if (!n) return;
    const px = new Uint8Array(1024 * Math.ceil(n / 1024)); for (let i = 0; i < n; i++) px[i] = (b[i >> 3] >> (7 - (i & 7)) & 1) * 255; this.on(2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1024, px.length / 1024, 0, gl.RED, gl.UNSIGNED_BYTE, px);
  }
  /* the finished wallpaper is W by H; the canvas may be smaller, and shows the same thing */
  size(W, H, rows, w = W, h = H) {
    const ch = Math.max(8, Math.round(H / rows)), cw = Math.max(5, Math.round(ch * .667)); this.cells = [W / cw, H / ch]; this.W = W; this.H = H;
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const dw = Math.max(3, Math.round(cw * w / W)), dh = Math.max(5, Math.round(ch * h / H)), key = dw + "x" + dh; if (key === this.key) return; this.key = key;
    // three rows of marks: zeros, ones, then the letter ramp and its outline strokes
    const cols = 18, c = canvas(dw * cols, dh * 3), x = c.getContext("2d", { willReadFrequently: true }), put = (ch, col, row, f, wt) => { x.save(); x.beginPath(); x.rect(col * dw, row * dh, dw, dh); x.clip(); x.font = `${Math.round(wt)} ${f}px "Tilde Marks",Menlo,monospace`; x.fillText(ch, (col + .5) * dw, row * dh + dh / 2 + f * .365); x.restore(); };
    x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "alphabetic";
    for (let i = 1; i < RAMP; i++) { const u = (i - 1) / (RAMP - 2), f = dh * (.40 + .82 * u ** .74); put("0", i, 0, f, 100 + 700 * u ** 1.1); put("1", i, 1, f, 140 + 660 * u ** .9); }
    [...LETTERS].forEach((ch, i) => put(ch, i, 2, dw / .6, 700)); [...LINES].forEach((ch, i) => put(ch, 14 + i, 2, dw / .6, 700));
    const d = x.getImageData(0, 0, c.width, c.height).data, r = new Uint8Array(c.width * c.height); for (let i = 0; i < r.length; i++) r[i] = d[i * 4];
    const heft = (col, row) => { let s = 0; for (let y = 0; y < dh; y++) for (let k = 0; k < dw; k++) s += r[(row * dh + y) * c.width + col * dw + k]; return s / dw / dh / 255; }, inks = new Float32Array(48);
    const full = Math.min(heft(RAMP - 1, 0), heft(RAMP - 1, 1)), all = heft(13, 2); for (let i = 0; i < RAMP; i++) { inks[i] = heft(i, 0) / full; inks[RAMP + i] = heft(i, 1) / full; inks[32 + i] = i < 14 ? heft(i, 2) / Math.max(all, heft(11, 2), heft(12, 2)) : 9; }
    const gl = this.gl; gl.uniform1fv(this.u["inks[0]"], inks); gl.uniform2f(this.u.sheet, cols, 3); this.on(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, c.width, c.height, 0, gl.RED, gl.UNSIGNED_BYTE, r);
  }
  /* where the picture sits: zoom 1 fills the frame for wide pictures and fits the height for tall ones */
  put({ zoom, x, y }) {
    const a = this.W / this.H, b = this.p.w / this.p.h, tall = b < a * .8, h0 = tall || b > a ? 1 : a / b, h = h0 * zoom, w = h * b / a; return [x - w / 2, y - h / 2, w, h];
  }
  draw(t, o) {
    const gl = this.gl, u = this.u, q = this.put(o), p = this.p; gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.uniform2f(u.res, this.cv.width, this.cv.height); gl.uniform2f(u.cells, ...this.cells); gl.uniform4f(u.place, ...q);
    gl.uniform2f(u.soft, q[0] > .002 || q[0] + q[2] < .998 ? 1 : 0, q[1] > .002 || q[1] + q[3] < .998 ? 1 : 0);
    gl.uniform2f(u.heart, q[0] + p.heart[0] * q[2], q[1] + p.heart[1] * q[3]); gl.uniform1f(u.aspect, this.W / this.H);
    gl.uniform1f(u.lod, Math.max(0, Math.log2(p.h / (q[3] * this.cells[1]) * .8))); gl.uniform1f(u.t, t); gl.uniform1f(u.light, Math.pow(2, -o.light)); gl.uniform1f(u.tint, o.colour ? 1 : 0);
    gl.uniform1f(u.depth, o.depth ?? 1); gl.uniform1i(u.letters, o.letters ? 1 : 0); gl.uniform1i(u.motion, MOTIONS.indexOf(o.motion)); gl.uniform1i(u.bits, this.bits); gl.uniform1i(u.lone, Math.round((q[0] + p.heart[0] * q[2] + .06) * this.cells[0])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  free() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}

/* ---- saving ---- */
/* H.264 stops at 36,864 blocks of 16 by 16, about 4096 by 2304 */
export function screenSize(w = screen.width, h = screen.height, d = devicePixelRatio >= 1.5 ? 2 : 1) {
  if (h > w) [w, h] = [h, w]; let W = w * d, H = h * d; const over = () => Math.ceil(W / 16) * Math.ceil(H / 16) > 36864 || W > 4096, s = [W, H]; let k = 1;
  while (over()) { k -= .005; W = s[0] * k; H = s[1] * k; } return [Math.round(W / 2) * 2, Math.round(H / 2) * 2];
}
/* a still, for screens that can't use the video: as many pixels as the screen has, within reason */
export function stillSize(w = screen.width, h = screen.height, d = devicePixelRatio) {
  if (Math.min(w, h) < 600 && w > h) [w, h] = [h, w]; const k = Math.min(1, 4096 / (Math.max(w, h) * d)); return [Math.max(2, Math.round(w * d * k / 2) * 2), Math.max(2, Math.round(h * d * k / 2) * 2)];
}
export async function still(p, o, W, H, t) {
  const cv = canvas(W, H), b = new Bits(cv);
  try { b.picture(p); b.note(o.note); b.size(W, H, o.rows); b.draw(t, o); return await new Promise((yes, no) => cv.toBlob(x => x ? yes(x) : no(new Error("still")), "image/png")); } finally { b.free(); }
}
/* Let the page breathe between frames. A message isn't slowed down in a background tab the way a timer is */
const gap = new MessageChannel(), waiting = []; gap.port1.onmessage = () => waiting.shift()?.();
const breathe = () => new Promise(r => { waiting.push(r); gap.port2.postMessage(0); });
const room = enc => new Promise(r => { const done = () => { clearTimeout(late); r(); }, late = setTimeout(done, 250); enc.addEventListener("dequeue", done, { once: true }); });

const RATE = .18;
export async function plan(W, H) {
  if (!("VideoEncoder" in window)) return null;
  for (const k of [1, .75, .5]) for (const codec of ["avc1.640034", "avc1.640033", "avc1.4d0033", "avc1.42e033", "avc1.42001f"]) {
    const w = Math.round(W * k / 2) * 2, h = Math.round(H * k / 2) * 2, c = { codec, width: w, height: h, framerate: FPS, bitrate: Math.round(w * h * FPS * RATE), bitrateMode: "variable", avc: { format: "avc" }, latencyMode: "quality" };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { }
  } return null;
}
export async function save(p, o, config, { progress, signal }) {
  const cv = canvas(config.width, config.height), b = new Bits(cv); let bad; b.picture(p); b.note(o.note); b.size(config.width, config.height, o.rows);
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: config.width, height: config.height, frameRate: FPS }, fastStart: "in-memory" });
  const enc = new VideoEncoder({ output: (c, m) => { try { const d = new Uint8Array(c.byteLength); c.copyTo(d); muxer.addVideoChunkRaw(d, c.type, c.timestamp, Math.round(1e6 / FPS), m); } catch (e) { bad = e; } }, error: e => bad = e });
  try {
    enc.configure(config);
    for (let i = 0; i < FRAMES; i++) {
      if (signal.aborted) throw new DOMException("", "AbortError"); if (bad) throw bad;
      b.draw(i / FRAMES, o); const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i === 0 }); f.close();
      progress((i + 1) / FRAMES); await breathe(); while (enc.encodeQueueSize > 3 && !bad && !signal.aborted) await room(enc);
    }
    await enc.flush(); if (bad) throw bad; muxer.finalize(); return new Blob([muxer.target.buffer], { type: "video/mp4" });
  } finally { if (enc.state !== "closed") enc.close(); b.free(); }
}
