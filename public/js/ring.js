/**
 * The first scene. A hand stands in a desert made of digits with a black sun behind it, and eight black slabs circle it, one for each wallpaper.
 *
 * Each frame goes in three steps:
 *   1. the hand is lit and drawn small, with its depth. Nobody sees this picture
 *   2. every cell of the screen reads it and shows a 0 or a 1 at that brightness. Where there is no hand, the cell works out the sun, the sky or the sand
 *   3. the eight slabs are drawn on top at full sharpness. They share the hand's depth, so they pass behind the fingers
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
const float TALL = 2.42;
float rim(vec2 q) { return max(abs(q.x) - 1., abs(q.y) - TALL); }
float mark(int i, vec2 q) { vec2 k = vec2(q.x, q.y - .98) * .74 + .5; if (min(k.x, k.y) < 0. || max(k.x, k.y) > 1.) return 0.; return texture(marks, vec2((float(i & 3) + k.x) * .25, (float(i >> 2) + 1. - k.y) * .5)).r; }`;

const VS_HAND = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 shade; layout(location=3) in uvec4 bone; layout(location=4) in vec4 pull;
uniform mat4 view, limb[${BONES}]; uniform mat3 turn; uniform float unit, shut; out vec3 P, N; out float A;
void main() { mat4 m = limb[bone.x] * pull.x + limb[bone.y] * pull.y + limb[bone.z] * pull.z + limb[bone.w] * pull.w; P = turn * (m * vec4(pos * unit, 1.)).xyz; N = turn * mat3(m) * nor; A = mix(shade.x, shade.y, shut); gl_Position = view * vec4(P, 1.); }`;
const FS_HAND = `#version 300 es
precision highp float; in vec3 P, N; in float A; uniform vec3 eye; uniform vec4 spark; uniform float ground; out vec4 o;` + LIGHT + TILES + `
void main() {
  vec2 foot = P.xz - vec2(-.24, .06); if (P.y < ground - .03 + .15 * exp(-dot(foot, foot) * 6.)) discard;                                          /* the rest of the arm is under the sand */
  vec3 n = normalize(N), v = normalize(eye - P); if (dot(n, v) < 0.) n = normalize(n - 2. * dot(n, v) * v); vec3 r = reflect(-v, n); float edge = pow(1. - max(dot(n, v), 0.), 4.);
  float metal = studio(r, .26), glint = studio(r, .07), body = studio(n, .75), nv = max(dot(n, v), 0.);
  /* the tiles are mirrored in the metal as they go by */
  for (int i = 0; i < 8; i++) { float k = dot(r, tn[i]); if (abs(k) < .02) continue; float t = dot(tc[i] - P, tn[i]) / k; if (t < .05 || t > 4.) continue; vec3 h = P + r * t - tc[i]; vec2 q = vec2(dot(h, tu[i]), dot(h, tv[i])) / ts[i]; float d = rim(q); if (d > .10) continue; metal = mix(metal, mix(.0, .9, smoothstep(-.16, -.04, d)) * smoothstep(4., .8, t), smoothstep(.06, -.06, d) * .55 * smoothstep(4., 2., t)); }
  float open_ = pow(A, 1.8); float key = max(dot(n, normalize(vec3(-.55, .62, .56))), 0.); float l = metal * (.40 + .5 * edge) * mix(open_, 1., .10) + max(glint - .75, 0.) * .42 * mix(open_, 1., .1) + (body * .46 + key * .34) * open_ + pow(1. - nv, 2.6) * .36 * mix(open_, 1., .4);
  l *= mix(.10, .80, smoothstep(ground, .2, P.y)) + .34 * smoothstep(-.7, .9, P.y);
  /* the sun is behind it, so every edge burns */
  l += (pow(1. - nv, 3.2) * 2.1 + pow(1. - nv, 9.) * 2.6) * mix(.35, 1., open_) * smoothstep(ground - .1, ground + .9, P.y);
  vec3 to = spark.xyz - P; float near = dot(to, to); l += spark.w * exp(-near * 3.4) * (.12 + 1.1 * max(dot(n, normalize(to + v * .2)), 0.)) * mix(open_, 1., .3);   /* the glint when the fingers let go */
  o = vec4(1. - exp(-pow(l, 1.35) * 2.0), 0., 0., 1.);
}`;
const VS_FULL = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }`;
/* the sky, the sun and the dunes. One dot of this picture becomes one digit, so it can afford real hills */
const FS_LAND = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform mat4 back; uniform vec3 eye; uniform vec4 sun; uniform float time, ground, wide; uniform vec2 part; uniform vec3 tc[8]; uniform float ts[8];` + NOISE + `
/* how high the sand is. Flat inside the circle, with great dunes on both sides and a low gap in the middle for the sun */
float high(vec2 p) {
  float off = length(p * vec2(.85, 1.)), calm = smoothstep(3.8, 13., off), small = .10 * (soft(p * vec2(.55, .9) + 5.) - .5) * smoothstep(.4, 2.6, off) + .15 * exp(-dot(p - vec2(-.24, .06), p - vec2(-.24, .06)) * 6.); if (calm <= 0.) return small;
  float side = .32 + .95 * smoothstep(1., 15., abs(p.x + .8)); vec2 q = p + 1.6 * vec2(soft(p * .16 + 3.), soft(p * .16 + 40.));
  float a = 1. - abs(2. * soft(q * vec2(.105, .15) + vec2(2.3, 8.1)) - 1.), b = 1. - abs(2. * soft(q * vec2(.30, .42) + 17.) - 1.);
  float ridge = 1.75 * exp(-pow((p.y + 15. + 1.6 * sin(p.x * .28 + .6)) / 3.4, 2.)) * (.85 + .3 * soft(vec2(p.x * .35, 4.)));     /* one long low dune under the sun */
  return calm * side * (3.5 * a * a + .55 * b * b * (.4 + a)) + ridge * smoothstep(0., .1, calm) + small;
}
/* the light round a black sun: burnt white at the rim, then threads of it pulled out into the dark */
float sky(vec2 at) {
  vec2 q = (at - sun.xy) * vec2(wide, 1.); float out_ = (length(q) - sun.z) / sun.z, an = atan(q.y, q.x); if (out_ < -.05) return 0.; out_ = max(out_, 0.);
  float arm = soft(vec2(an * 2.1 + 11., time * .03)), thread = soft(vec2(an * 13. + 40., out_ * .7 - time * .07)), hair = soft(vec2(an * 46. + 9., out_ * 1.3 - time * .11)), far = mix(1.9, 4.2, 1. - arm);
  float l = 1.7 * exp(-out_ * 13.) + .62 * exp(-out_ * far * 1.35) * (.42 + .8 * thread * thread) + .50 * exp(-out_ * far * .62) * pow(thread * .55 + hair * .45, 2.6) * 1.5;
  return l * sun.w;
}
void main() {
  vec2 at = uv * part; vec4 f4 = back * vec4(at * 2. - 1., 1., 1.); vec3 ray = normalize(f4.xyz / f4.w - eye); float t = 2.5, h = 0., gap = 1.; bool hit = false; vec3 p;
  if (ray.y < .30) for (int i = 0; i < 60; i++) { p = eye + ray * t; h = high(p.xz) + ground; gap = p.y - h; if (gap < .002 * t) { hit = true; break; } if (t > 64. || (ray.y > 0. && p.y > ground + 5.)) break; t += max(.03, gap * .62); }
  if (!hit && ray.y < 0.) { hit = true; t = min(64., (ground - eye.y) / ray.y); p = eye + ray * t; }
  float l;
  if (!hit) { l = sky(at) * smoothstep(.0, .03, ray.y); /* the air over the dunes holds a little of it */ float low = max(0., ray.y); l += sun.w * .34 * exp(-low * 13.) * exp(-pow((at.x - sun.x) * wide / .95, 2.)) ; o = vec4(clamp(l * .5, 0., 1.), smoothstep(.0, .035, ray.y), 0., 1.); return; }
  /* lit from behind and very low, so flat sand shines on the way to the sun, crests burn, and every near side is black */
  float e = .012 + t * .0045; vec2 x = p.xz; vec3 n = normalize(vec3(high(x - vec2(e, 0.)) - high(x + vec2(e, 0.)), 2. * e, high(x - vec2(0., e)) - high(x + vec2(0., e))));
  float bend = 2.4 * soft(x * .8 + 3.) + 5. * soft(x * .22), phase = x.y * 9.5 + x.x * 2.2 + bend * 3.1 - time * .10, near = exp(-max(0., t - 4.) * .16); vec3 smooth_ = n; n = normalize(n + vec3(.12, 0., .60) * cos(phase) * near * (.25 + .75 * soft(x * .5 + 9.)));
  vec3 to = normalize(vec3((sun.x - .5) * 6. - x.x * .10, 1.6 + .02 * t, -9.)), half_ = normalize(to - ray); float lam = max(dot(n, to), 0.), shine = pow(max(dot(n, half_), 0.), 26.), way = exp(-pow(x.x / (1.6 + .22 * max(0., 6. - x.y)), 2.));
  /* and where a crest turns away from you, the light comes over the top of it */
  float over = pow(1. - max(dot(smooth_, -ray), 0.), 5.) * smoothstep(5., 12., t);
  l = .030 + .42 * lam * lam + shine * (.24 + .95 * way) + over * (.10 + .55 * way + .22 * exp(-abs(x.x) * .10));
  /* long shadows, thrown towards you by the arm and the slabs */
  vec2 lamp = vec2(0., -12.); float shade = 0.;
  { vec2 a = vec2(-.24, -.02), d = normalize(a - lamp), r = x - a; float al = dot(r, d), ac = abs(r.x * d.y - r.y * d.x), w = .25 + .035 * max(al, 0.); shade = smoothstep(w * 1.35, w * .75, ac) * smoothstep(-.3, .1, al); shade = max(shade, smoothstep(.66, .40, length((x - vec2(-.24, .12)) * vec2(1., 1.15)))); }
  for (int i = 0; i < 8; i++) { vec2 d = normalize(tc[i].xz - lamp), r = x - tc[i].xz; float al = dot(r, d), ac = abs(r.x * d.y - r.y * d.x), w = ts[i] * (1.05 + .10 * max(al, 0.)); shade = max(shade, smoothstep(w * 1.3, w * .8, ac) * smoothstep(-.1, .06, al) * exp(-max(0., al - 1.) * .34)); }
  l *= 1. - .94 * shade; l = mix(l, .26 * way + .07, (1. - exp(-max(0., t - 10.) * .022)) * .7) * sun.w;
  o = vec4(clamp(l * .5, 0., 1.), 0., 0., 1.);
}`;
const FS_BITS = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;
uniform sampler2D lit, deep, glyphs, land; uniform vec2 res, cell, fall, wave, part; uniform float time, level, show, stars, metal; uniform vec4 from, into, sun;` + NOISE + `
void main() {
  vec2 px = uv * res, id = floor(px / cell), in_ = fract(px / cell), mid = (id + .5) * cell / res; vec4 fine = texture(lit, uv), blur = textureLod(lit, mid, level); float d = texture(deep, uv).r; gl_FragDepth = d;
  float a = hash(id), b = hash(id + 71.7), cover = fine.a, light = blur.a > .01 ? blur.r / blur.a : 0., bare = texture(land, uv / part).g;
  /* the odd digit flips. Bright ones flip more */
  float bit = step(.5, hash(id + floor(time * (.12 + .5 * b) + a * 40.) * 3.17)), far = texture(land, mid / part).r * 2.;
  if (bare > .9) far = max(far, step(1. - .0016 * stars, a) * (.2 + .4 * b) * step(sun.z * 1.05, length((mid - sun.xy) * vec2(res.x / res.y, 1.))));
  float l = mix(far, mix(light, fine.r, .62), step(.5, cover)), w = clamp(floor(pow(l, .75) * 4.), 0., 3.), g = texture(glyphs, vec2((w + in_.x) * .25, (bit + 1. - in_.y) * .5)).r;
  /* where it's bright enough the digits burn into one another, like film held open too long */
  float v = mix(l * g * 1.35 + smoothstep(.80, 1.5, texture(land, uv / part).r * 2.) * bare, fine.r * (metal + (1.25 - metal * .55) * g), cover);
  /* the rim of the sun, drawn sharp */
  if (sun.w > 0.) { vec2 q = (uv - sun.xy) * vec2(res.x / res.y, 1.); float off = (length(q) - sun.z) * res.y, an = atan(q.y, q.x), px1 = res.y / 1000., hot = .75 + .5 * soft(vec2(an * 3. + 5., time * .08)) + 1.4 * exp(-pow((an - .86) / .12, 2.)), sharp = (exp(-pow(off / (1.6 * px1), 2.)) + .55 * exp(-max(off, 0.) / (7. * px1)) * step(0., off)) * hot * sun.w; v = mix(off < 0. ? min(v, mix(v, 0., bare)) : v, v, cover); v = max(v, sharp * bare * (1. - cover)); }
  /* the wind takes it: digits leave one by one, the near side first */
  float gone = 1. - show, stay = smoothstep(gone * 1.45 - .22, gone * 1.45, .16 + .55 * a + .45 * (1. - uv.x) * .6 + .25 * (1. - uv.y)); if (show > .999) stay = 1.;
  float in2 = stay * step(.001, show) * smoothstep(fall.y, fall.x, uv.y); if (in2 < .5) gl_FragDepth = 1.; o = vec4(vec3(v * in2), mix(in2, 1., 0.));
  /* the snap: digits fly out from the fingertips as a circle, and land as the outline of a window. "from" is the spot and how bright, "into" is the window, "wave" is how far along and how round its corners are */
  if (from.z > .003) {
    float e = wave.x, unit_ = cell.y; vec2 half_ = max(e * mix(vec2(length(into.zw) * .7), into.zw, e), vec2(1.)), q = abs((id + .5) * cell - mix(from.xy, into.xy, e)); float least = min(half_.x, half_.y), corner = min(least, mix(least, wave.y, e * e)); q -= half_ - corner;
    float gap = (length(max(q, 0.)) + min(max(q.x, q.y), 0.) - corner) / unit_, wide = mix(7., .75, smoothstep(.45, 1., e)), c = hash(id + floor(time * 14.) * 1.7), edge = exp(-pow(gap / wide, 2.)) * mix(step(.38, c), 1., smoothstep(.8, 1., e));
    float tail = gap < 0. ? exp(gap / mix(5., 11., b)) * step(.62, a) * (1. - .8 * e) : 0., lw = clamp((edge + tail * .8) * from.z, 0., 1.), flip = step(.5, hash(id + floor(time * 18. + a * 9.) * 2.3)), ww = clamp(floor(pow(lw, .75) * 4.), 0., 3.), gw = texture(glyphs, vec2((ww + in_.x) * .25, (flip + 1. - in_.y) * .5)).r * lw;
    vec3 hue = vec3(1.); o = vec4(max(o.rgb, hue * gw * 1.3), max(o.a, min(1., gw * 1.4)));
  }
}`;
const VS_TILE = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; uniform mat4 view; uniform vec3 c, u, v, n; uniform float s; out vec3 P, N; out vec2 q;
void main() { q = pos.xy; P = c + (u * pos.x + v * pos.y + n * pos.z) * s; N = u * nor.x + v * nor.y + n * nor.z; gl_Position = view * vec4(P, 1.); }`;
const FS_TILE = `#version 300 es
precision highp float; in vec3 P, N; in vec2 q; uniform vec3 eye, n, c, u; uniform float hot, fade, time; uniform int me; out vec4 o;` + LIGHT + TILES + `
void main() {
  vec3 m = normalize(N), v = normalize(eye - P), to = normalize(vec3(-P.x * .9, .75, -7.)); float face = abs(dot(m, n)), l;
  if (face > .93) {
    /* the flat of it: black stone, a little light coming up off the sand, and the sign cut into it */
    bool front = dot(m, n) > 0.; vec2 k = front ? q : vec2(-q.x, q.y); float g = mark(me, k), low = smoothstep(.4, -TALL, q.y); l = .010 + .055 * low * low + .10 * pow(1. - abs(dot(m, v)), 3.) + g * (front ? mix(1.5, 2.6, hot) : .34);
  } else {
    /* its edges: whichever side is nearer the sun burns, and the other just shows */
    float sunny = dot(m, to), up = max(m.y, 0.), side = dot(m, vec3(-sign(P.x) * min(1., abs(c.x) * 1.4), 0., 0.)); float fall_ = smoothstep(-TALL, TALL, q.y); l = .035 + 2.6 * smoothstep(-.05, .55, sunny) + 2.6 * up + max(side, 0.) * (.10 + 2.6 * fall_ * fall_ * fall_) + .5 * hot;
  }
  l = 1. - exp(-l * 1.7); o = vec4(vec3(l), 1.) * fade;
}`;

const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const invert = m => { const a = Array.from({ length: 4 }, (_, r) => [...Array.from({ length: 4 }, (_, c) => m[c * 4 + r]), ...Array.from({ length: 4 }, (_, c) => +(r === c))]); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map(v => v / d); for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((v, c) => v - f * a[i][c]); } } const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][c + 4]; return o; };

export const N = 8, GROUND = -1.45, RISE = 1.0, TALL = 2.42;
/** Where everything is at one moment. No drawing, so the page can also ask it where the slabs and the hand are. */
export function pose({ aspect, turn, sway = 0, nod = 0, zoom = .57, shift = [0, 0], pulls = [], radius = 2.9, size = .215, drift = 0 }) {
  const eye = [sway * 2.2, GROUND + RISE + nod * 1.6, 9.2], f = zoom / Math.tan(.155), near = 3, far = 80;
  const look = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]), lens = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shift[0], -shift[1], -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]), view = mul(lens, look);
  const cy = Math.cos(sway), sy = Math.sin(sway), spin = new Float32Array([cy, 0, -sy, 0, 1, 0, sy, 0, cy]);
  /* the slabs stand upright in a circle, floating just off the sand */
  const rn = [0, 1, 0], ru = [1, 0, 0], rv = [0, 0, -1], rc = [-.05, GROUND + size * TALL + .16, 0];
  const tiles = Array.from({ length: N }, (_, i) => {
    const a = turn + i / N * 2 * Math.PI, out = add(ru.map(v => v * Math.cos(a)), rv, Math.sin(a)); let n = out, v = rn, c = add(rc, out, radius), s = size; c[1] += .03 * Math.sin(drift * .9 + a * 3);
    const e = pulls[i] ?? 0; if (e > 0) { n = unit(mix(n, unit(sub(eye, c)), e)); v = unit(mix(v, [0, 1, 0], e)); c = add(c, unit(sub(eye, c)), .35 * e); s *= 1 + .06 * e; }
    const u = unit(cross(v, n)); v = cross(n, u);
    const at = p => { const q = [0, 1, 2, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]); return [q[0] / q[3], q[1] / q[3]]; }, m = at(c), hx = at(add(c, u, s)), hy = at(add(c, v, s * TALL)), hz = at(add(c, n, s * .3));
    return { i, c, u, v, n, s, pull: e, far: len(sub(eye, c)), x: m[0] * .5 + .5, y: .5 - m[1] * .5, w: Math.hypot(hx[0] - m[0], (hx[1] - m[1]) / aspect) + Math.abs(hz[0] - m[0]), h: Math.hypot((hy[0] - m[0]) * aspect, hy[1] - m[1]), front: c[2] > rc[2] };
  });
  const place = p => [0, 1, 2].map(r => spin[r] * p[0] + spin[3 + r] * p[1] + spin[6 + r] * p[2]), see = p => { const q = [0, 1, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]); return [q[0] / q[2] * .5 + .5, .5 - q[1] / q[2] * .5]; }, touch = place(TOUCH);
  return { eye, view, back: invert(view), turnHand: spin, tiles, touch, spot: see(touch), onScreen: p => see(place(p)), unit: view[5] / (2 * 9.2), front: Math.atan2(rv[2], ru[2]) };
}

/* a tall block with its edges just taken off, so they can catch the light. Flat faces: four corners each, six numbers a corner */
function slab() {
  const T = .26, B = .045, v = [], x = [], quad = (a, b, c, d) => { const n = unit(cross(sub(b, a), sub(d, a))), at = v.length / 6; for (const p of [a, b, c, d]) v.push(...p, ...n); x.push(at, at + 1, at + 2, at, at + 2, at + 3); };
  const ring = (w, h, z) => [[-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z]], loops = [ring(1 - B, TALL - B, -T), ring(1, TALL, -T + B), ring(1, TALL, T - B), ring(1 - B, TALL - B, T)];
  quad(...loops[3]); quad(...[...loops[0]].reverse()); for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(loops[k][i], loops[k][j], loops[k + 1][j], loops[k + 1][i]); }
  return { v: new Float32Array(v), x: new Uint16Array(x) };
}

export function Ring(canvas, model, names, { alpha = true } = {}) {
  const gl = canvas.getContext("webgl2", { alpha, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl) throw new Error("no webgl2");
  const build = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, at: n => at[n] ??= gl.getUniformLocation(p, n) }; };
  const hand = build(VS_HAND, FS_HAND), hills = build(VS_FULL, FS_LAND), bits = build(VS_FULL, FS_BITS), tile = build(VS_TILE, FS_TILE), none = gl.createVertexArray();
  /* the hand: 24 bytes a corner. Its place, how sheltered it is (ready, then snapped), its direction, and the four bones that move it with how much each one pulls */
  const head = new DataView(model), nv = head.getUint32(0, true), ni = head.getUint32(4, true), hv = gl.createVertexArray(); gl.bindVertexArray(hv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(model, 8, nv * 24), gl.STATIC_DRAW);
  for (const i of [0, 1, 2, 3, 4]) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 24, 0); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, true, 24, 6); gl.vertexAttribPointer(1, 3, gl.SHORT, true, 24, 8); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 16); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 24, 20);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(model, 8 + nv * 24, ni * 2), gl.STATIC_DRAW);
  const f = slab(), fv = gl.createVertexArray(); gl.bindVertexArray(fv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, f.v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.x, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const tex = (unit_, min, mag) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit_); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const lit = tex(0, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR), deep = tex(1, gl.NEAREST, gl.NEAREST), fb = gl.createFramebuffer(), marks = tex(2, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR), glyphs = tex(3, gl.LINEAR, gl.LINEAR), land = tex(4, gl.LINEAR, gl.LINEAR), fb2 = gl.createFramebuffer();
  { const Z = 256, c = Object.assign(document.createElement("canvas"), { width: Z * 4, height: Z * 2 }), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = "#fff"; g.lineWidth = 1.7; g.lineCap = g.lineJoin = "round"; names.forEach((n, i) => { g.setTransform(Z / 27, 0, 0, Z / 27, (i & 3) * Z + Z / 18, (i >> 2) * Z + Z / 18); g.stroke(shape(n)); }); gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }
  let W = 0, H = 0, w = 0, h = 0, cw = 7, ch = 10, cols = 0, rows = 0;
  /** Size in real pixels, and the size of one digit's cell. */
  this.size = (nw, nh, cellW, cellH) => {
    if (nw === W && nh === H && cellW === cw && cellH === ch && w) return; W = canvas.width = nw; H = canvas.height = nh; cw = cellW; ch = cellH; const k = Math.min(1, 1100 / Math.max(W, H) * 1.6, .75); w = Math.max(2, Math.round(W * k)); h = Math.max(2, Math.round(H * k));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, deep); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lit, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, deep, 0); cols = Math.ceil(W / cw); rows = Math.ceil(H / ch); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, land); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, land, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = Object.assign(document.createElement("canvas"), { width: Math.ceil(cw) * 4, height: Math.ceil(ch) * 2 }), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic"; for (let i = 0; i < 4; i++) for (let b = 0; b < 2; b++) { g.font = `${[400, 500, 700, 800][i]} ${ch * .98}px "JetBrains Mono",ui-monospace,monospace`; g.fillText(b ? "1" : "0", (i + .5) * Math.ceil(cw), (b + 1) * Math.ceil(ch) - ch * .14, cw * 1.02); }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, glyphs); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  };
  this.fonts = () => { const a = W, b = H; W = 0; this.size(a, b, cw, ch); };
  /**
   * Draw one moment. digits: the tiles are made of ones and zeros too.
   * hand: what hold() takes. flash: the glint between the fingers. burst: { on: how bright, wave: 0 to 1, into: [middle x, middle y, half width, half height] of the window it becomes, corner }, in real pixels from the top left.
   */
  this.draw = (p, { time = 0, lamp = [0, 0], show = 1, stars = 1, tiles = 1, fall = [-1, -2], metal = .6, sun = [.5, .6, .3, 1], hand: grip = {}, flash = 0, burst } = {}) => {
    const { eye, view, tiles: all } = p, flat = k => new Float32Array(all.flatMap(t => t[k])), order = [...all].sort((a, b) => b.far - a.far), most = Math.max(...all.map(t => t.pull));
    const common = q => { gl.useProgram(q.p); gl.uniformMatrix4fv(q.at("view"), false, view); gl.uniform3fv(q.at("eye"), eye); gl.uniform2fv(q.at("lamp"), lamp); gl.uniform1i(q.at("marks"), 2); for (const [n, k] of [["tc", "c"], ["tu", "u"], ["tv", "v"], ["tn", "n"]]) gl.uniform3fv(q.at(n), flat(k)); gl.uniform1fv(q.at("ts"), new Float32Array(all.map(t => t.s))); };
    const panes = () => {
      common(tile); gl.bindVertexArray(fv); gl.uniform1f(tile.at("time"), time); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const t of order) { gl.uniform3fv(tile.at("c"), t.c); gl.depthMask(true); gl.uniform3fv(tile.at("u"), t.u); gl.uniform3fv(tile.at("v"), t.v); gl.uniform3fv(tile.at("n"), t.n); gl.uniform1f(tile.at("s"), t.s); gl.uniform1i(tile.at("me"), t.i); gl.uniform1f(tile.at("hot"), Math.max(t.pull, t.heat ?? 0)); gl.uniform1f(tile.at("fade"), tiles * (1 - .62 * Math.max(0, most - t.pull)));
        gl.drawElements(gl.TRIANGLES, f.x.length, gl.UNSIGNED_SHORT, 0); }
      gl.disable(gl.BLEND);
    };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (show > .004) { common(hand); gl.uniformMatrix3fv(hand.at("turn"), false, p.turnHand); gl.uniform1f(hand.at("unit"), 4.5 / 32767); gl.uniform1f(hand.at("ground"), GROUND); gl.uniformMatrix4fv(hand.at("limb"), false, hold(grip)); gl.uniform1f(hand.at("shut"), Math.min(1, grip.snap ?? 0)); gl.uniform4f(hand.at("spark"), ...p.touch, flash); gl.bindVertexArray(hv); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); }
    /* the land: one dot for each digit */
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb2); gl.viewport(0, 0, cols, rows);
    if (show > .004) { gl.useProgram(hills.p); gl.uniformMatrix4fv(hills.at("back"), false, p.back); gl.uniform3fv(hills.at("eye"), eye); gl.uniform4fv(hills.at("sun"), sun); gl.uniform1f(hills.at("time"), time); gl.uniform1f(hills.at("ground"), GROUND); gl.uniform1f(hills.at("wide"), W / H); gl.uniform3fv(hills.at("tc"), flat("c")); gl.uniform1fv(hills.at("ts"), new Float32Array(all.map(t => t.s))); gl.uniform2f(hills.at("part"), cols * cw / W, rows * ch / H); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, land);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lit); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, deep); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, glyphs);
    gl.useProgram(bits.p); gl.bindVertexArray(none); for (const [n, u] of [["lit", 0], ["deep", 1], ["glyphs", 3], ["land", 4]]) gl.uniform1i(bits.at(n), u); gl.uniform2f(bits.at("part"), cols * cw / W, rows * ch / H); gl.uniform2f(bits.at("res"), W, H); gl.uniform2f(bits.at("cell"), cw, ch); gl.uniform1f(bits.at("time"), time); gl.uniform1f(bits.at("level"), Math.max(0, Math.log2(Math.sqrt(cw * ch) * w / W) - .3)); gl.uniform1f(bits.at("show"), show); gl.uniform1f(bits.at("stars"), stars); gl.uniform1f(bits.at("metal"), metal); gl.uniform2fv(bits.at("fall"), fall);
    gl.uniform4fv(bits.at("sun"), sun); { const b = burst ?? { on: 0, wave: 0, into: [0, 0, 1, 1], corner: 0 }; gl.uniform4f(bits.at("from"), p.spot[0] * W, (1 - p.spot[1]) * H, b.on, 0); gl.uniform4f(bits.at("into"), b.into[0], H - b.into[1], b.into[2], b.into[3]); gl.uniform2f(bits.at("wave"), b.wave, b.corner); } gl.depthFunc(gl.ALWAYS); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LEQUAL);
    if (tiles > .004) panes(); gl.bindVertexArray(null);
  };
  this.lost = () => gl.isContextLost(); this.gl = gl;
}
