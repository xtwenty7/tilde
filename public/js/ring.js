/**
 * The hand and its ring. A 3D hand in polished silver, drawn in ones and zeros, with the eight wallpapers circling it.
 *
 * Each frame goes in three steps:
 *   1. the hand is lit and drawn small, with its depth. Nobody sees this picture
 *   2. every cell of the screen reads it and shows a 0 or a 1 at that brightness
 *   3. the eight tiles are drawn on top at full sharpness. They share the hand's depth, so they pass behind the fingers
 * The same code draws the front page and the wallpaper file, so they always match.
 */
import { shape } from "./dom.js";
import { hold, TOUCH, BONES } from "./fingers.js";

const LIGHT = `
/* a photo studio: black, with a few soft boxes. "soft" blurs their edges, the way a duller metal would */
uniform vec2 lamp;
float box(vec2 p, vec2 c, vec2 half_, float soft) { vec2 d = p - c; d.x = mod(d.x + 3.14159, 6.28318) - 3.14159; vec2 q = smoothstep(half_ + soft, half_ - soft, abs(d)); return q.x * q.y; }
float studio(vec3 d, float soft) {
  vec2 p = vec2(atan(d.x, d.z), asin(clamp(d.y, -1., 1.)));
  float e = .03 + .07 * smoothstep(-.5, 1., d.y);
  e += 1.55 * box(p, vec2(-.95, .50) + lamp, vec2(.40, .34), .05 + soft);              /* the big window, high on the left */
  e += 1.70 * box(p, vec2(1.75, .10) + lamp * .5, vec2(.24, 1.), .05 + soft * .8);      /* a tall strip on the right */
  e += 1.30 * box(p, vec2(-2.05, .05), vec2(.22, 1.), .05 + soft * .8);                 /* and one behind on the left, for the edges */
  e += .85 * smoothstep(.95 - soft * .6, 1.25 + soft * .6, p.y);                        /* the ceiling */
  e += .55 * box(p, vec2(.30, -.55), vec2(.95, .13), .05 + soft * .7);                  /* a low bounce from the floor */
  e += .50 * box(p, vec2(.42, .55), vec2(.10, .42), .04 + soft);
  return e;
}`;
const TILES = `
uniform vec3 tc[8], tu[8], tv[8], tn[8]; uniform float ts[8]; uniform sampler2D marks;
float rim(vec2 q) { vec2 d = abs(q) - vec2(.70); return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .30; }
float mark(int i, vec2 q) { vec2 k = q * .62 + .5; if (min(k.x, k.y) < 0. || max(k.x, k.y) > 1.) return 0.; return texture(marks, vec2((float(i & 3) + k.x) * .25, (float(i >> 2) + 1. - k.y) * .5)).r; }`;

const VS_HAND = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 shade; layout(location=3) in uvec4 bone; layout(location=4) in vec4 pull;
uniform mat4 view, limb[${BONES}]; uniform mat3 turn; uniform float unit, shut; out vec3 P, N; out float A;
void main() { mat4 m = limb[bone.x] * pull.x + limb[bone.y] * pull.y + limb[bone.z] * pull.z + limb[bone.w] * pull.w; P = turn * (m * vec4(pos * unit, 1.)).xyz; N = turn * mat3(m) * nor; A = mix(shade.x, shade.y, shut); gl_Position = view * vec4(P, 1.); }`;
const FS_HAND = `#version 300 es
precision highp float; in vec3 P, N; in float A; uniform vec3 eye; uniform vec4 spark; out vec4 o;` + LIGHT + TILES + `
void main() {
  vec3 n = normalize(N), v = normalize(eye - P); if (dot(n, v) < 0.) n = normalize(n - 2. * dot(n, v) * v); vec3 r = reflect(-v, n); float edge = pow(1. - max(dot(n, v), 0.), 4.);
  float metal = studio(r, .26), glint = studio(r, .07), body = studio(n, .75), nv = max(dot(n, v), 0.);
  /* the tiles are mirrored in the metal as they go by */
  for (int i = 0; i < 8; i++) { float k = dot(r, tn[i]); if (abs(k) < .02) continue; float t = dot(tc[i] - P, tn[i]) / k; if (t < .05 || t > 4.) continue; vec3 h = P + r * t - tc[i]; vec2 q = vec2(dot(h, tu[i]), dot(h, tv[i])) / ts[i]; float d = rim(q); if (d > .10) continue; metal = mix(metal, mix(.10, .62, smoothstep(-.34, -.10, d)) * smoothstep(3.6, .8, t), smoothstep(.10, -.14, d) * .34 * smoothstep(3.6, 2., t)); }
  float open_ = pow(A, 1.8); float key = max(dot(n, normalize(vec3(-.55, .62, .56))), 0.); float l = metal * (.40 + .5 * edge) * mix(open_, 1., .10) + max(glint - .75, 0.) * .42 * mix(open_, 1., .1) + (body * .46 + key * .34) * open_ + pow(1. - nv, 2.6) * .36 * mix(open_, 1., .4);
  l *= mix(.20, .62, smoothstep(-2.4, -.4, P.y)) + .52 * smoothstep(-.7, .9, P.y);
  vec3 to = spark.xyz - P; float near = dot(to, to); l += spark.w * exp(-near * 3.4) * (.12 + 1.1 * max(dot(n, normalize(to + v * .2)), 0.)) * mix(open_, 1., .3);   /* the glint when the fingers let go */
  o = vec4(1. - exp(-pow(l, 1.3) * 1.75), 0., 0., 1.);
}`;
const VS_FULL = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
const FS_BITS = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;
uniform sampler2D lit, deep, glyphs; uniform vec2 res, cell, fall; uniform float time, level, show, stars, raw, metal; uniform mat4 back; uniform vec3 eye, rc, rn, ru, rv; uniform float rr, spin, lap; uniform vec4 from, into; uniform vec2 wave;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* in a wallpaper that loops, everything has to end up where it began */
float beat(float rate) { return lap > 0. ? max(1., floor(rate * lap + .5)) / lap : rate; }
void main() {
  vec2 px = uv * res, id = floor(px / cell), in_ = fract(px / cell), mid = (id + .5) * cell / res; vec4 fine = texture(lit, uv), blur = textureLod(lit, mid, level); float d = texture(deep, uv).r; gl_FragDepth = d;
  float a = hash(id), b = hash(id + 71.7), cover = fine.a, light = blur.a > .01 ? blur.r / blur.a : 0.;
  /* the odd digit flips. Bright ones flip more */
  float bit = step(.5, hash(id + mod(floor(time * beat(.12 + .5 * b) + a * 40.), lap > 0. ? max(1., floor((.12 + .5 * b) * lap + .5)) : 1e4) * 3.17)), l = mix(light, fine.r, .62) * cover, warm = 0.;
  if (cover < .5) {
    /* dust along the ring, and a few still stars. The dust repeats three times round and turns at a third of the speed, so it's calm and still loops */
    vec4 far4 = back * vec4(mid * 2. - 1., 1., 1.); vec3 ray = normalize(far4.xyz / far4.w - eye); float t = dot(rc - eye, rn) / dot(ray, rn); vec3 hit = eye + ray * t - rc; vec2 g = vec2(dot(hit, ru), dot(hit, rv)); float r = length(g), an = fract((atan(g.y, g.x) - spin / 3.) / 2.094395);
    float lane = exp(-pow((r - rr) / .20, 2.)) + .35 * exp(-pow((r - rr) / .55, 2.)); vec2 grain = floor(vec2(an * 71., r * 11.)); float dust = step(.80, hash(grain + 9.)) * lane * step(0., t) * (.35 + .65 * hash(grain + 31.));
    l = dust * .42; warm = step(.95, hash(grain + 57.)) * step(.01, dust);
    float s = step(1. - .0032 * stars, a) * (.35 + .65 * b) * (.7 + .3 * sin(time * 6.28318 * beat(.08 + .16 * b) + a * 90.)); l = max(l, s * .75);
  }
  float w = clamp(floor(pow(l, .75) * 4.), 0., 3.), g = texture(glyphs, vec2((w + mix(.0, 1., in_.x)) * .25, (bit + 1. - in_.y) * .5)).r;
  vec3 ink = mix(vec3(.93, .955, 1.), vec3(1., .70, .46), warm); float v = mix(l * g * 1.25, fine.r * (metal + (1.25 - metal * .55) * g), cover); if (raw > .5) v = fine.r; float in2 = show * smoothstep(fall.y, fall.x, uv.y); if (in2 < .5) gl_FragDepth = 1.; o = vec4(ink * v * in2, in2 * max(cover, clamp(v * 1.4, 0., 1.)));
  /* the snap: digits fly out from the fingertips as a circle, and land as the outline of a window. "from" is the spot and how bright, "into" is the window, "wave" is how far along and how round its corners are */
  if (from.z > .003) {
    float e = wave.x, unit_ = cell.y; vec2 half_ = max(e * mix(vec2(length(into.zw) * .7), into.zw, e), vec2(1.)), q = abs((id + .5) * cell - mix(from.xy, into.xy, e)); float least = min(half_.x, half_.y), corner = min(least, mix(least, wave.y, e * e)); q -= half_ - corner;
    float gap = (length(max(q, 0.)) + min(max(q.x, q.y), 0.) - corner) / unit_, wide = mix(7., .75, smoothstep(.45, 1., e)), c = hash(id + floor(time * 14.) * 1.7), edge = exp(-pow(gap / wide, 2.)) * mix(step(.38, c), 1., smoothstep(.8, 1., e));
    float tail = gap < 0. ? exp(gap / mix(5., 11., b)) * step(.62, a) * (1. - .8 * e) : 0., lw = clamp((edge + tail * .8) * from.z, 0., 1.), flip = step(.5, hash(id + floor(time * 18. + a * 9.) * 2.3)), ww = clamp(floor(pow(lw, .75) * 4.), 0., 3.), gw = texture(glyphs, vec2((ww + in_.x) * .25, (flip + 1. - in_.y) * .5)).r * lw;
    vec3 hue = mix(vec3(.93, .955, 1.), vec3(1., .70, .46), step(.93, b)); o = vec4(max(o.rgb, hue * gw * 1.3), max(o.a, min(1., gw * 1.4)));
  }
}`;
const VS_TILE = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; uniform mat4 view; uniform vec3 c, u, v, n; uniform float s; out vec3 P, N; out vec2 q;
void main() { q = pos.xy; P = c + (u * pos.x + v * pos.y + n * pos.z) * s; N = u * nor.x + v * nor.y + n * nor.z; gl_Position = view * vec4(P, 1.); }`;
const FS_TILE = `#version 300 es
precision highp float; in vec3 P, N; in vec2 q; uniform vec3 eye, n; uniform float glass, hot, fade, flat_, time; uniform int me; out vec4 o;` + LIGHT + TILES + `
void main() {
  vec3 v = normalize(eye - P);
  if (glass < .5) { vec3 m = normalize(N); vec3 r = reflect(-v, m); float l = studio(r, .06 + .7 * length(fwidth(r))) * 1.05 + .10 + .26 * pow(1. - max(dot(m, v), 0.), 3.); l = 1. - exp(-l * (1.9 + hot)); vec3 col = vec3(.95, .97, 1.) * l; col = mix(col, col * vec3(1.06, .98, .9), hot * .5); o = flat_ > .5 ? vec4(l, 0., 0., 1.) : vec4(col, 1.) * fade; return; }
  float d = rim(q); if (d > -.03) discard; float facing = dot(n, v); vec3 m = facing > 0. ? n : -n, r = reflect(-v, m); vec2 k = facing > 0. ? q : vec2(-q.x, q.y);
  float bend = studio(normalize(r + vec3(q * .16, 0.)), .30), g = mark(me, k), slope = pow(1. - abs(facing), 3.); float wash = .05 + bend * (.16 + .7 * slope) + .05 * smoothstep(-1., 1., q.y);
  vec3 silver = mix(vec3(.70, .74, .82), vec3(1.), smoothstep(-.6, .6, k.y)), sun = mix(vec3(1., .66, .42), vec3(1.), smoothstep(-.55, .25, k.y)); vec3 mk = mix(silver, sun, hot) * g * (facing > 0. ? 1. : .55) * (1. + .25 * hot);
  float a = .74; vec3 col = vec3(.93, .96, 1.) * wash * a + mk * 1.05; o = flat_ > .5 ? vec4(max(wash * .8, g * (facing > 0. ? 1. : .5)), 0., 0., 1.) : vec4(col, max(a, g)) * fade;
}`;

const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const invert = m => { const a = Array.from({ length: 4 }, (_, r) => [...Array.from({ length: 4 }, (_, c) => m[c * 4 + r]), ...Array.from({ length: 4 }, (_, c) => +(r === c))]); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map(v => v / d); for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((v, c) => v - f * a[i][c]); } } const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][c + 4]; return o; };

export const N = 8;
/** Where everything is at one moment. No drawing, so the page can also ask it where the tiles and the hand are. */
export function pose({ aspect, turn, sway = 0, nod = 0, zoom = 1, shift = [0, 0], pulls = [], radius = 1.5, size = .30 }) {
  const eye = [0, .62, 9.2], f = zoom / Math.tan(.155), near = 3, far = 20;
  const look = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]), lens = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shift[0], -shift[1], -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]), view = mul(lens, look);
  const cy = Math.cos(sway), sy = Math.sin(sway), cx = Math.cos(nod), sx = Math.sin(nod), spin = new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
  /* the ring leans towards the viewer, and one side sits higher */
  const lean = .50 + nod * .6, roll = -.17 + sway * .1, rn = unit([-Math.sin(roll) * Math.cos(lean), Math.cos(roll) * Math.cos(lean), Math.sin(lean)]), ru = unit(cross(rn, [0, 0, 1])), rv = cross(rn, ru), rc = [-.10, .52, .06];
  const tiles = Array.from({ length: N }, (_, i) => {
    const a = turn + i / N * 2 * Math.PI, out = add(ru.map(v => v * Math.cos(a)), rv, Math.sin(a)); let n = out, v = rn, c = add(rc, out, radius), s = size;
    const e = pulls[i] ?? 0; if (e > 0) { n = unit(mix(n, unit(sub(eye, c)), e)); v = unit(mix(v, [0, 1, 0], e)); c = add(c, unit(sub(eye, c)), .55 * e); s *= 1 + .12 * e; }
    const u = unit(cross(v, n)); v = cross(n, u);
    const at = p => { const q = [0, 1, 2, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]); return [q[0] / q[3], q[1] / q[3]]; }, m = at(c), hx = at(add(c, u, s)), hy = at(add(c, v, s));
    return { i, c, u, v, n, s, pull: e, far: len(sub(eye, c)), x: m[0] * .5 + .5, y: .5 - m[1] * .5, w: Math.hypot(hx[0] - m[0], (hx[1] - m[1]) / aspect), h: Math.hypot((hy[0] - m[0]) * aspect, hy[1] - m[1]), front: c[2] > rc[2] };
  });
  const place = p => [0, 1, 2].map(r => spin[r] * p[0] + spin[3 + r] * p[1] + spin[6 + r] * p[2]), see = p => { const q = [0, 1, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]); return [q[0] / q[2] * .5 + .5, .5 - q[1] / q[2] * .5]; }, touch = place(TOUCH);
  return { eye, view, back: invert(view), turnHand: spin, tiles, touch, spot: see(touch), onScreen: p => see(place(p)), unit: view[5] / (2 * 9.2), rc, rn, ru, rv, rr: radius, spin: turn, front: Math.atan2(rv[2], ru[2]) };
}

/* a rounded square swept with a rounded edge: the metal frame, and the pane inside it */
function frame() {
  const path = [], K = 14, R = .30, S = .70; for (let q = 0; q < 4; q++) for (let k = 0; k <= K; k++) { const a = (q + k / K) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1; path.push([sx * S + Math.cos(a) * R, sy * S + Math.sin(a) * R, Math.cos(a), Math.sin(a)]); }
  const edge = [], M = 20, T = .085, W = .17; for (let k = 0; k < M; k++) { const a = k / M * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), p = .80; edge.push([Math.sign(c) * Math.abs(c) ** p * W / 2 - W / 2, Math.sign(s) * Math.abs(s) ** p * T, Math.sign(c) * Math.abs(c) ** (2 - p), Math.sign(s) * Math.abs(s) ** (2 - p)]); }
  const v = [], x = []; for (const [px, py, nx, ny] of path) for (const [o, z, en, ez] of edge) { const l = Math.hypot(en, ez) || 1; v.push(px + nx * o, py + ny * o, z, nx * en / l, ny * en / l, ez / l); }
  const P = path.length; for (let i = 0; i < P; i++) for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M, c = ((i + 1) % P) * M + k, d = ((i + 1) % P) * M + (k + 1) % M; x.push(a, c, b, b, c, d); }
  const metal = x.length, base = v.length / 6; v.push(-1, -1, 0, 0, 0, 1, 1, -1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, -1, 1, 0, 0, 0, 1); x.push(base, base + 1, base + 2, base, base + 2, base + 3); return { v: new Float32Array(v), x: new Uint16Array(x), metal };
}

export function Ring(canvas, model, names, { alpha = true } = {}) {
  const gl = canvas.getContext("webgl2", { alpha, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl) throw new Error("no webgl2");
  const build = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, at: n => at[n] ??= gl.getUniformLocation(p, n) }; };
  const hand = build(VS_HAND, FS_HAND), bits = build(VS_FULL, FS_BITS), tile = build(VS_TILE, FS_TILE), none = gl.createVertexArray();
  /* the hand: 24 bytes a corner. Its place, how sheltered it is (ready, then snapped), its direction, and the four bones that move it with how much each one pulls */
  const head = new DataView(model), nv = head.getUint32(0, true), ni = head.getUint32(4, true), hv = gl.createVertexArray(); gl.bindVertexArray(hv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(model, 8, nv * 24), gl.STATIC_DRAW);
  for (const i of [0, 1, 2, 3, 4]) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 24, 0); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, true, 24, 6); gl.vertexAttribPointer(1, 3, gl.SHORT, true, 24, 8); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 16); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 24, 20);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(model, 8 + nv * 24, ni * 2), gl.STATIC_DRAW);
  const f = frame(), fv = gl.createVertexArray(); gl.bindVertexArray(fv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, f.v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.x, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const tex = (unit_, min, mag) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit_); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const lit = tex(0, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR), deep = tex(1, gl.NEAREST, gl.NEAREST), fb = gl.createFramebuffer(), marks = tex(2, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR), glyphs = tex(3, gl.LINEAR, gl.LINEAR);
  { const Z = 256, c = Object.assign(document.createElement("canvas"), { width: Z * 4, height: Z * 2 }), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = "#fff"; g.lineWidth = 1.7; g.lineCap = g.lineJoin = "round"; names.forEach((n, i) => { g.setTransform(Z / 27, 0, 0, Z / 27, (i & 3) * Z + Z / 18, (i >> 2) * Z + Z / 18); g.stroke(shape(n)); }); gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }
  let W = 0, H = 0, w = 0, h = 0, cw = 7, ch = 10;
  /** Size in real pixels, and the size of one digit's cell. */
  this.size = (nw, nh, cellW, cellH) => {
    if (nw === W && nh === H && cellW === cw && cellH === ch && w) return; W = canvas.width = nw; H = canvas.height = nh; cw = cellW; ch = cellH; const k = Math.min(1, 1100 / Math.max(W, H) * 1.6, .75); w = Math.max(2, Math.round(W * k)); h = Math.max(2, Math.round(H * k));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, deep); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lit, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, deep, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = Object.assign(document.createElement("canvas"), { width: Math.ceil(cw) * 4, height: Math.ceil(ch) * 2 }), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic"; for (let i = 0; i < 4; i++) for (let b = 0; b < 2; b++) { g.font = `${[400, 500, 700, 800][i]} ${ch * .98}px "JetBrains Mono",ui-monospace,monospace`; g.fillText(b ? "1" : "0", (i + .5) * Math.ceil(cw), (b + 1) * Math.ceil(ch) - ch * .14, cw * 1.02); }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, glyphs); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  };
  this.fonts = () => { const a = W, b = H; W = 0; this.size(a, b, cw, ch); };
  /**
   * Draw one moment. digits: the tiles are made of ones and zeros too.
   * hand: what hold() takes. flash: the glint between the fingers. burst: { on: how bright, wave: 0 to 1, into: [middle x, middle y, half width, half height] of the window it becomes, corner }, in real pixels from the top left.
   */
  this.draw = (p, { time = 0, lamp = [0, 0], show = 1, stars = 1, tiles = 1, fall = [-1, -2], digits = false, raw = false, metal = .6, lap = 0, hand: grip = {}, flash = 0, burst } = {}) => {
    const { eye, view, tiles: all } = p, flat = k => new Float32Array(all.flatMap(t => t[k])), order = [...all].sort((a, b) => b.far - a.far), most = Math.max(...all.map(t => t.pull));
    const common = q => { gl.useProgram(q.p); gl.uniformMatrix4fv(q.at("view"), false, view); gl.uniform3fv(q.at("eye"), eye); gl.uniform2fv(q.at("lamp"), lamp); gl.uniform1i(q.at("marks"), 2); for (const [n, k] of [["tc", "c"], ["tu", "u"], ["tv", "v"], ["tn", "n"]]) gl.uniform3fv(q.at(n), flat(k)); gl.uniform1fv(q.at("ts"), new Float32Array(all.map(t => t.s))); };
    const panes = small => {
      common(tile); gl.bindVertexArray(fv); gl.uniform1f(tile.at("flat_"), small ? 1 : 0); gl.uniform1f(tile.at("time"), time); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const t of order) { gl.uniform3fv(tile.at("c"), t.c); gl.uniform3fv(tile.at("u"), t.u); gl.uniform3fv(tile.at("v"), t.v); gl.uniform3fv(tile.at("n"), t.n); gl.uniform1f(tile.at("s"), t.s); gl.uniform1i(tile.at("me"), t.i); gl.uniform1f(tile.at("hot"), Math.max(t.pull, t.heat ?? 0)); gl.uniform1f(tile.at("fade"), small ? 1 : tiles * (1 - .62 * Math.max(0, most - t.pull)));
        gl.uniform1f(tile.at("glass"), 1); gl.depthMask(small); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, f.metal * 2); gl.depthMask(true); gl.uniform1f(tile.at("glass"), 0); gl.drawElements(gl.TRIANGLES, f.metal, gl.UNSIGNED_SHORT, 0); }
      gl.disable(gl.BLEND);
    };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (show > .004 || digits) { common(hand); gl.uniformMatrix3fv(hand.at("turn"), false, p.turnHand); gl.uniform1f(hand.at("unit"), 4.5 / 32767); gl.uniformMatrix4fv(hand.at("limb"), false, hold(grip)); gl.uniform1f(hand.at("shut"), Math.min(1, grip.snap ?? 0)); gl.uniform4f(hand.at("spark"), ...p.touch, flash); gl.bindVertexArray(hv); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); if (digits) panes(true); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lit); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, deep); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, glyphs);
    gl.useProgram(bits.p); gl.bindVertexArray(none); for (const [n, u] of [["lit", 0], ["deep", 1], ["glyphs", 3]]) gl.uniform1i(bits.at(n), u); gl.uniform2f(bits.at("res"), W, H); gl.uniform2f(bits.at("cell"), cw, ch); gl.uniform1f(bits.at("time"), time); gl.uniform1f(bits.at("level"), Math.max(0, Math.log2(Math.sqrt(cw * ch) * w / W) - .3)); gl.uniform1f(bits.at("show"), show); gl.uniform1f(bits.at("stars"), stars); gl.uniform1f(bits.at("raw"), raw ? 1 : 0); gl.uniform1f(bits.at("metal"), metal); gl.uniform2fv(bits.at("fall"), fall);
    gl.uniformMatrix4fv(bits.at("back"), false, p.back); gl.uniform3fv(bits.at("eye"), eye); for (const n of ["rc", "rn", "ru", "rv"]) gl.uniform3fv(bits.at(n), p[n]); gl.uniform1f(bits.at("rr"), p.rr); gl.uniform1f(bits.at("lap"), lap); { const b = burst ?? { on: 0, wave: 0, into: [0, 0, 1, 1], corner: 0 }; gl.uniform4f(bits.at("from"), p.spot[0] * W, (1 - p.spot[1]) * H, b.on, 0); gl.uniform4f(bits.at("into"), b.into[0], H - b.into[1], b.into[2], b.into[3]); gl.uniform2f(bits.at("wave"), b.wave, b.corner); } gl.uniform1f(bits.at("spin"), p.spin); gl.depthFunc(gl.ALWAYS); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LEQUAL);
    if (!digits && tiles > .004) panes(false); gl.bindVertexArray(null);
  };
  this.lost = () => gl.isContextLost(); this.gl = gl;
}
