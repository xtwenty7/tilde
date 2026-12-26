/**
 * The first scene. A hand comes up out of a desert made of digits with a black sun behind it, and eight stone monuments circle it, one for each wallpaper.
 *
 * Each frame goes in three steps:
 *   1. the hand is lit and drawn small, with its depth. Nobody sees this picture
 *   2. the sky, the dunes and the far buildings are worked out, one dot for each digit
 *   3. every cell of the screen reads both and shows a 0 or a 1 at that brightness. Low on the arm, cells of sand take over from cells of metal
 *   4. the eight monuments are drawn on top at full sharpness. They share the hand's depth, so they pass behind the fingers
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
const vec2 WELL = vec2(0., .98);
/* read first, choose second. The other way round, a graphics chip loses track of the size at the border and draws a thin line there */
float mark(int i, vec2 q) { vec2 k = (q - WELL) * .98 + .5, in_ = clamp(k, .03, .97); float m = texture(marks, vec2((float(i & 3) + in_.x) * .25, (float(i >> 2) + 1. - in_.y) * .5)).r; return m * step(max(abs(k.x - .5), abs(k.y - .5)), .47); }`;

const VS_HAND = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 shade; layout(location=3) in uvec4 bone; layout(location=4) in vec4 pull;
uniform mat4 view, limb[${BONES}]; uniform mat3 turn; uniform float unit, shut; out vec3 P, N; out float A;
void main() { mat4 m = limb[bone.x] * pull.x + limb[bone.y] * pull.y + limb[bone.z] * pull.z + limb[bone.w] * pull.w; P = turn * (m * vec4(pos * unit, 1.)).xyz; N = turn * mat3(m) * nor; A = mix(shade.x, shade.y, shut); gl_Position = view * vec4(P, 1.); }`;
const FS_HAND = `#version 300 es
precision highp float; in vec3 P, N; in float A; uniform vec3 eye; uniform vec4 spark; uniform float ground; out vec4 o;` + LIGHT + TILES + `
void main() {
  if (P.y < ground - .06) discard;                                          /* the rest of the arm is under the sand */
  vec3 n = normalize(N), v = normalize(eye - P); if (dot(n, v) < 0.) n = normalize(n - 2. * dot(n, v) * v); vec3 r = reflect(-v, n); float edge = pow(1. - max(dot(n, v), 0.), 4.);
  float metal = studio(r, .26), glint = studio(r, .07), body = studio(n, .75), nv = max(dot(n, v), 0.);
  /* the tiles are mirrored in the metal as they go by */
  for (int i = 0; i < 8; i++) { float k = dot(r, tn[i]); if (abs(k) < .02) continue; float t = dot(tc[i] - P, tn[i]) / k; if (t < .05 || t > 4.) continue; vec3 h = P + r * t - tc[i]; vec2 q = vec2(dot(h, tu[i]), dot(h, tv[i])) / ts[i]; float d = rim(q); if (d > .10) continue; metal = mix(metal, mix(.0, .9, smoothstep(-.16, -.04, d)) * smoothstep(4., .8, t), smoothstep(.06, -.06, d) * .55 * smoothstep(4., 2., t)); }
  float open_ = pow(A, 1.8); float key = max(dot(n, normalize(vec3(-.55, .62, .56))), 0.); float l = metal * (.40 + .5 * edge) * mix(open_, 1., .10) + max(glint - .75, 0.) * .42 * mix(open_, 1., .1) + (body * .46 + key * .34) * open_ + pow(1. - nv, 2.6) * .36 * mix(open_, 1., .4);
  l *= mix(.30, .80, smoothstep(ground, .2, P.y)) + .34 * smoothstep(-.7, .9, P.y);
  /* the sun is behind it, so every edge burns */
  l += (pow(1. - nv, 3.2) * 2.1 + pow(1. - nv, 9.) * 2.6) * mix(.35, 1., open_) * smoothstep(ground - .1, ground + .9, P.y);
  vec3 to = spark.xyz - P; float near = dot(to, to); l += spark.w * exp(-near * 3.4) * (.12 + 1.1 * max(dot(n, normalize(to + v * .2)), 0.)) * mix(open_, 1., .3);   /* the glint when the fingers let go */
  o = vec4(1. - exp(-pow(l, 1.35) * 2.0), clamp((P.y - ground) / 1.4, 0., 1.), 0., 1.);
}`;
const VS_FULL = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }`;
/* the sky, the sun, the dunes and what stands on them. One dot of this picture becomes one digit, so it can afford real hills.
   It answers with: how bright, how much of it is sky, and how far away the sand is */
const FS_LAND = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform mat4 back; uniform vec3 eye; uniform vec4 sun; uniform float time, ground, wide; uniform vec2 part, man; uniform float track; uniform vec3 tc[8]; uniform float ts[8];` + NOISE + `
const vec2 FOOT = vec2(-.24, .04);
float up(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
/* round the arm: a stepped stone court, older than the sand that has nearly covered it, and the drift the arm comes out of */
float court(vec2 p) {
  vec2 d = p - FOOT; float r = length(d) + .05 * (soft(d * 4.) - .5), steps = .07 * (up(2.05, 2.0, r) + up(1.62, 1.57, r) + up(1.20, 1.15, r)), wind = soft(d * vec2(1.1, .8) + 21.);
  vec2 t1 = d - vec2(.62, .34), t2 = d + vec2(.66, -.10); float drift = .56 * exp(-dot(d * vec2(1., 1.25), d) * 1.55) + .26 * exp(-dot(t1, t1) * 1.5) + .20 * exp(-dot(t2, t2) * 2.) + .15 * wind * up(3., .6, r), bury = .10 * up(.35, .75, wind);
  return max(steps, drift - .02) + bury * up(2.6, 1.6, r) * .6;
}
/* how high the sand is. Low inside the circle, with great dunes on both sides and a gap in the middle for the sun */
float high(vec2 p) {
  float off = length(p * vec2(.85, 1.)), calm = smoothstep(3.8, 13., off), small = .10 * (soft(p * vec2(.55, .9) + 5.) - .5) * smoothstep(1.4, 3.2, off) + (off < 3.4 ? court(p) : 0.); if (calm <= 0.) return small;
  float side = .09 + .92 * smoothstep(2.6, 17., abs(p.x + .4)); vec2 q = p + 1.6 * vec2(soft(p * .16 + 3.), soft(p * .16 + 40.));
  float a = 1. - abs(2. * soft(q * vec2(.105, .15) + vec2(2.3, 8.1)) - 1.), b = 1. - abs(2. * soft(q * vec2(.30, .42) + 17.) - 1.);
  float ridge = 1.12 * exp(-pow((p.y + 15. + 1.6 * sin(p.x * .28 + .6)) / 3.4, 2.)) * (.85 + .3 * soft(vec2(p.x * .35, 4.)));     /* one long low dune under the sun */
  return calm * side * (3.5 * a * a + .55 * b * b * (.4 + a)) + ridge * smoothstep(0., .1, calm) + small;
}
/* the sky from Last Light. Each dot follows its ray past a black hole, the way gravity would bend it. On its way it can cross a spinning disc of light, sometimes twice,
   which is why the far side of the disc shows up over the top of the sun. x is light, y is how much of what's behind still gets through. The rest is where the ray ends up */
vec4 bend(vec2 q) {
  vec3 pos = vec3(q * 2.598, 13.), vel = vec3(0., 0., -1.), n = vec3(.105, .986, .128), e1 = normalize(cross(vec3(0., 0., 1.), n)), e2 = cross(n, e1), c = cross(pos, vel); float h2 = dot(c, c), light = 0., through = 1.;
  for (int i = 0; i < 80; i++) {
    float r = length(pos); if (r < 1.02) { through = 0.; break; } if (r > 14. && dot(pos, vel) > 0.) break;
    float dt = clamp(r * .14, .04, .9); vel += -1.5 * h2 * pos / pow(r, 5.) * dt; vec3 was = pos; pos += vel * dt; float a = dot(was, n), b = dot(pos, n);
    if (a * b < 0.) {
      vec3 x = mix(was, pos, a / (a - b)); float R = length(x); if (R > 2.7 && R < 6.4) {
        /* a few broad bands with black between them, each with its own brightness and its own speed. Any finer and the digits would smear them into grey */
        float place = (R - 2.7) * 3.0, row = floor(place), rowR = 2.7 + (row + .5) / 3.0, turn = time * 1.5 * pow(2.9 / rowR, 1.5) + row * 2.4, cs = cos(turn), sn = sin(turn); vec2 g = vec2(dot(x, e1), dot(x, e2)); g = vec2(g.x * cs + g.y * sn, g.y * cs - g.x * sn);
        float front = step(0., x.z), band = mix(pow(sin(3.14159 * fract(place)), 1.6) * (.16 + .84 * fract(row * .618 + .35)), .46, front), clump = soft(g * .62 + row * 9.7), hot = smoothstep(2.7, 2.95, R) * (1. - smoothstep(3.4, 6.4, R)), beam = pow(1. / (1. + .34 * dot(x, e1) / R * pow(3. / R, .5)), 2.);
        light += through * band * hot * beam * (.35 + 1.1 * clump) ; through *= 1. - .85 * smoothstep(2.7, 3.2, R) * (1. - smoothstep(4.4, 6.4, R));
      }
    }
  }
  vec3 out_ = normalize(vel); return vec4(light, through, atan(out_.x, -out_.z), out_.y);
}
float sky(vec2 at, out float clear) {
  vec2 q = (at - sun.xy) * vec2(wide, 1.) / sun.z; float out_ = length(q) - 1., an = atan(q.y, q.x); vec4 b = bend(q); float l = 0.;
  if (out_ > -.05) {
    /* its own light: a white rim, and threads of it pulled out into the dark */
    float o_ = max(out_, 0.), arm = soft(vec2(an * 2.1 + 11., time * .03)), thread = soft(vec2(an * 13. + 40., o_ * .7 - time * .07)), hair = soft(vec2(an * 46. + 9., o_ * 1.3 - time * .11)), far = mix(1.9, 4.2, 1. - arm);
    l = 1.25 * exp(-o_ * 21.) + .40 * exp(-o_ * far * 1.35) * (.42 + .8 * thread * thread) + .42 * exp(-o_ * far * .62) * pow(thread * .55 + hair * .45, 2.6) * 1.5;
    /* lines of falling starlight, wrapped round the hole like everything else */
    float col = b.z * 15., id = floor(col), z = hash(vec2(id, 4.)), wire = exp(-pow((fract(col) - .5) / .075, 2.)) * step(z, .62), drop = soft(vec2(b.w * 7. + time * (.25 + .5 * z), id * 3.1)); l += .26 * wire * smoothstep(.35, .85, drop) * smoothstep(.05, .35, out_);
  }
  clear = b.y * step(0., out_); return (l * b.y + b.x * mix(1., .10, smoothstep(.10, .9, out_))) * sun.w;
}
/* buildings on the horizon, too big to be buildings. Each one is a leaning slab: where it stands, how wide at the foot and at the top, and how tall, left and right.
   x is how much of it is there, y is its lit edge */
vec2 tower(vec2 p, float x, float foot, float head, float left, float right, float lean) {
  float k = clamp(p.y / max(left, right), 0., 1.), mid = x + lean * p.y, half_ = mix(foot, head, k), dx = p.x - mid, top = mix(left, right, clamp(dx / half_ * .5 + .5, 0., 1.)), in_ = min(half_ - abs(dx), top - p.y);
  float toSun = p.x < 0. ? half_ - dx : dx + half_; return vec2(step(0., in_), step(0., in_) * (exp(-max(toSun, 0.) / .0045) + .7 * exp(-max(top - p.y, 0.) / .003)));
}
vec3 city(vec2 p) {                                              /* how solid, how lit, how far off */
  vec3 all = vec3(0.); vec2 t;
  t = tower(p, -.300, .060, .050, .070, .070, 0.);  if (t.x > 0.) all = vec3(1., t.y * .5, .35);                /* the low block */
  t = tower(p, -.330, .036, .010, .226, .176, .05); if (t.x > 0.) all = vec3(1., t.y, .75);                      /* the great blade */
  t = tower(p, -.258, .015, .011, .138, .156, 0.);  if (t.x > 0.) all = vec3(1., t.y, .8);
  t = tower(p, -.420, .050, .030, .104, .128, 0.);  if (t.x > 0.) all = vec3(1., t.y, .6);
  t = tower(p, .266, .012, .010, .196, .212, 0.);   if (t.x > 0.) all = vec3(1., t.y, .8);                       /* the gate: two legs and a lintel */
  t = tower(p, .338, .012, .010, .212, .196, 0.);   if (t.x > 0.) all = vec3(1., t.y, .8);
  if (abs(p.x - .302) < .044 && p.y > .166 && p.y < .186) all = vec3(1., .6 * exp(-(.186 - p.y) / .003) + .8 * exp(-(p.y - .166) / .003), .8);
  t = tower(p, .405, .034, .020, .158, .122, -.03); if (t.x > 0.) all = vec3(1., t.y, .6);
  return all;
}
void main() {
  /* film, not a lamp: the brighter it gets, the harder it is to get brighter, so nothing up here ever burns out to white */
  vec2 at = uv * part; vec4 f4 = back * vec4(at * 2. - 1., 1., 1.); vec3 ray = normalize(f4.xyz / f4.w - eye); float t = 2.5, h = 0., gap = 1.; bool hit = false; vec3 p;
  if (ray.y < .30) for (int i = 0; i < 64; i++) { p = eye + ray * t; h = high(p.xz) + ground; gap = p.y - h; if (gap < .002 * t) { hit = true; break; } if (t > 64. || (ray.y > 0. && p.y > ground + 5.)) break; t += max(.03, gap * .6); }
  if (!hit && ray.y < 0.) { hit = true; t = min(64., (ground - eye.y) / ray.y); p = eye + ray * t; }
  float l, side = (at.x - sun.x) * wide;
  if (!hit) {
    vec2 flat2 = ray.xy / -ray.z; float low = max(0., ray.y), clear; l = sky(at, clear) * smoothstep(.0, .03, ray.y);
    /* the air near the ground holds the light, and the wind drags sand through it */
    float haze_ = exp(-low * 11.) * (.34 * exp(-side * side * 1.2) + .30), blown = soft(vec2(flat2.x * 26. - time * .35, flat2.y * 90.)) * soft(vec2(flat2.x * 9. - time * .16, flat2.y * 30. + 7.)); l += clear * sun.w * (haze_ + .55 * blown * exp(-low * 26.));
    float band = soft(vec2(flat2.x * 3.2 + 3., flat2.y * 34. + 1.4 * soft(flat2 * vec2(6., 10.)))); l += clear * sun.w * .10 * up(.52, .95, band) * exp(-low * 4.);
    l = .92 * (1. - exp(-l * l / (l + .30) * 2.0));
    vec3 far = city(flat2); if (far.x > 0.) {
      vec2 g = flat2 / vec2(.0052, .0088), id = floor(g); float floors = .5 + .5 * step(.22, fract(flat2.y / .021)), lamps = step(.965, hash(id + 3.)) * (.45 + .55 * step(.4, soft(vec2(time * .3, id.x + id.y * 7.))));
      float air = exp(-low * 9.), body = mix(l * .40, .02, far.z * (1. - .35 * air)) * floors; l = body + sun.w * (far.y * (.75 + .55 * exp(-side * side * 3.)) + .55 * lamps * up(.004, .02, flat2.y));
    }
    o = vec4(clamp(l * .5, 0., 1.), smoothstep(.0, .035, ray.y) * (1. - far.x), 1., 1.); return;
  }
  /* lit from behind and very low, so flat sand shines on the way to the sun, crests burn, and every near side is black */
  float e = .012 + t * .0045; vec2 x = p.xz; vec3 n = normalize(vec3(high(x - vec2(e, 0.)) - high(x + vec2(e, 0.)), 2. * e, high(x - vec2(0., e)) - high(x + vec2(0., e))));
  float bend = 2.4 * soft(x * .8 + 3.) + 5. * soft(x * .22), phase = x.y * 9.5 + x.x * 2.2 + bend * 3.1 - time * .10, near = exp(-max(0., t - 4.) * .16); vec3 smooth_ = n;
  /* the wind's ripples, and the arm's: rings that leave it slowly, one after another, and run out under the monuments */
  vec2 d = x - FOOT; float r = length(d), k = fract(time / 7.), beat = exp(-pow((r - .4 - k * 8.) / (.14 + .25 * k), 2.)) * (1. - k) * (1. - k), rings = (.55 * exp(-r * .42) * cos(r * 9. - time * .8) + 2.2 * beat) * up(.45, 1.1, r);
  n = normalize(n + vec3(.12, 0., .60) * cos(phase) * near * (.25 + .75 * soft(x * .5 + 9.)) * (1. - .8 * exp(-r * .5)) + vec3(d.x, 0., d.y) / max(r, .1) * rings * .55);
  vec3 to = normalize(vec3((sun.x - .5) * 6. - x.x * .10, 1.6 + .02 * t, -9.)), half_ = normalize(to - ray); float lam = max(dot(n, to), 0.), shine = pow(max(dot(n, half_), 0.), 26.), way = exp(-pow(x.x / (1.6 + .22 * max(0., 6. - x.y)), 2.));
  /* and where a crest turns away from you, the light comes over the top of it */
  float over = pow(1. - max(dot(smooth_, -ray), 0.), 5.) * smoothstep(5., 12., t);
  l = .030 + .42 * lam * lam + shine * (.17 + .95 * way) + over * (.10 + .55 * way + .22 * exp(-abs(x.x) * .10)) + .10 * beat;
  float tall_ = p.y - ground, heap = up(.10, .62, tall_) * up(3.4, 2.2, r), grainy = soft(x * vec2(9., 22.)), slide = soft(vec2(atan(d.x, d.y) * 9., r * 2.6 + time * .06)); l += up(3.2, .8, r) * (.07 + .10 * grainy) + heap * (.16 + .62 * heap * (.45 + .8 * slide) + .30 * abs(smooth_.x)) + .35 * pow(1. - max(dot(smooth_, -ray), 0.), 3.) * up(3., 1., r);
  /* long shadows, thrown towards you by the arm, the monuments and whoever that is */
  vec2 lamp = vec2(0., -12.); float shade = 0.;
  { vec2 a = FOOT, w2 = normalize(a - lamp), v = x - a; float al = dot(v, w2), ac = abs(v.x * w2.y - v.y * w2.x), w = .27 + .035 * max(al, 0.); shade = smoothstep(w * 1.45, w * .7, ac) * smoothstep(.55, 1.7, al); }
  { vec2 w2 = normalize(man - lamp), v = x - man; float al = dot(v, w2), ac = abs(v.x * w2.y - v.y * w2.x), w = .036 + .012 * max(al, 0.); shade = max(shade, smoothstep(w * 1.5, w * .8, ac) * smoothstep(-.02, .03, al) * exp(-max(0., al - .8) * .8)); }
  for (int i = 0; i < 8; i++) { vec2 w2 = normalize(tc[i].xz - lamp), v = x - tc[i].xz; float al = dot(v, w2), ac = abs(v.x * w2.y - v.y * w2.x), w = ts[i] * (1.05 + .10 * max(al, 0.)); shade = max(shade, smoothstep(w * 1.3, w * .8, ac) * smoothstep(-.1, .06, al) * exp(-max(0., al - 1.) * .34)); }
  l *= 1. - .94 * shade;
  /* the monuments don't quite touch the ground, and there's light in the gap */
  for (int i = 0; i < 8; i++) { vec2 v = (x - tc[i].xz) / ts[i]; l += .42 * exp(-dot(v, v) * 1.1); }
  { vec2 c = x - vec2(-.05, 0.); float lane = abs(length(c) - track), kerb = exp(-pow((lane - .33) / (.022 + t * .0022), 2.)), run = pow(.5 + .5 * sin(atan(c.x, c.y) * 8. + time * .55), 6.); l = l * mix(1., .62, up(.34, .28, lane)) + (.16 + .10 * way) * kerb * (1. - .8 * shade) + .20 * run * exp(-pow(lane / (.03 + t * .003), 2.)); }
  l = mix(l, .26 * way + .07, (1. - exp(-max(0., t - 10.) * .022)) * .7); l = .86 * (1. - exp(-l * l / (l + .13) * 1.15)) * sun.w; float away = clamp(t / 64., 0., .9999) * 255.;
  o = vec4(clamp(l * .5, 0., 1.), 0., floor(away) / 255., fract(away));
}`;
const FS_BITS = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;
uniform sampler2D lit, deep, glyphs, land; uniform vec2 res, cell, fall, wave, part; uniform float time, level, show, stars, metal; uniform vec4 from, into, sun, man; uniform mat4 back, view; uniform vec3 eye;` + NOISE + `
void main() {
  vec2 px = uv * res, id = floor(px / cell), in_ = fract(px / cell), mid = (id + .5) * cell / res; vec4 fine = texture(lit, uv), blur = textureLod(lit, mid, level); float d = texture(deep, uv).r; gl_FragDepth = d;
  float a = hash(id), b = hash(id + 71.7), light = blur.a > .01 ? blur.r / blur.a : 0., bare = texture(land, uv / part).g;
  vec4 dot_ = texelFetch(land, ivec2(id), 0);
  /* the arm goes into the sand. Low down, digits of sand have climbed over it, more of them the lower you look, until it's all sand. Behind the drift it can't be seen at all */
  float rise = (blur.a > .01 ? blur.g / blur.a : 1.) * 1.4, climb = .40 * soft(vec2(id.x * .55, id.y * .13 - time * .25)) + .30 * soft(id * vec2(.16, .10)) + .30 * a * a, sunk = step(rise, .30 + climb), solid = smoothstep(.45, 1.35, rise); float there = texture(deep, mid).r; if (there > .9999) there = d; vec4 h4 = back * vec4(mid * 2. - 1., there * 2. - 1., 1.);
  if (length(h4.xyz / h4.w - eye) > (dot_.b * 255. + dot_.a) / 255. * 64. + .02) sunk = 1.; if (blur.a < .05) sunk = 0.; float cover = fine.a * (1. - sunk);
  /* where there's no arm there's sand, and it stands somewhere too. So a monument at the back goes behind the drift, not over it */
  if (cover < .5) { float far_ = (dot_.b * 255. + dot_.a) / 255. * 64.; vec4 f4 = back * vec4(mid * 2. - 1., 1., 1.); vec4 at_ = view * vec4(eye + normalize(f4.xyz / f4.w - eye) * (far_ + .06), 1.); d = gl_FragDepth = far_ > 63.5 ? 1. : clamp(at_.z / at_.w * .5 + .5, 0., 1.); }
  /* the odd digit flips. Bright ones flip more */
  float bit = step(.5, hash(id + floor(time * (.12 + .5 * b) + a * 40.) * 3.17)), far = dot_.r * 2., round_ = textureLod(lit, mid, level + 3.2).a; far *= 1. - .80 * smoothstep(.0, .55, round_) * bare; light = mix(light, clamp(far, .18, .8), .85 * smoothstep(1.25, .45, rise));
  if (bare > .9) far = max(far, step(1. - .0034 * stars, a) * (.2 + .4 * b) * step(sun.z * 1.05, length((mid - sun.xy) * vec2(res.x / res.y, 1.))));
  float l = mix(far, mix(light, fine.r, .62 * solid), step(.5, cover)), w = clamp(floor(pow(l, .75) * 4.), 0., 3.), g = texture(glyphs, vec2((w + in_.x) * .25, (bit + 1. - in_.y) * .5)).r;
  vec2 os_ = vec2(res.x / res.y, 1.); float outside = step(sun.z, length((uv - sun.xy) * os_)); if (outside < .5 && length((mid - sun.xy) * os_) > sun.z && cover < .5) l = 0.;      /* the sun's edge is a clean one, whatever the digits do */
  float v = mix(l * g * 1.35, mix(light * g * 1.35, fine.r * (metal + (1.25 - metal * .55) * g), solid), cover);
  /* the rim of the sun, drawn sharp */
  if (sun.w > 0.) { vec2 q = (uv - sun.xy) * vec2(res.x / res.y, 1.); float off = (length(q) - sun.z) * res.y, an = atan(q.y, q.x), px1 = res.y / 1000., hot = .75 + .5 * soft(vec2(an * 3. + 5., time * .08)) + 1.4 * exp(-pow((an - .86) / .12, 2.)), sharp = (exp(-pow(off / (1.3 * px1), 2.)) + .30 * exp(-max(off, 0.) / (6. * px1)) * step(0., off)) * hot * sun.w; v = max(v, sharp * .8 * bare * (1. - cover)); }
  /* two small moons, lit from the sun's side */
  if (res.x > res.y * 1.15) for (int i = 0; i < 2; i++) { vec2 c = i == 0 ? vec2(-.545, .215) : vec2(-.445, .275), q = (uv - sun.xy) * vec2(res.x / res.y, 1.) - c * vec2(min(1., res.x / res.y / 1.5), 1.); float R = i == 0 ? .026 : .0095, rad = length(q), aa = 1.2 / res.y; if (rad < R + aa) v = mix(v, sun.w * smoothstep(-.1, .9, dot(q / R, normalize(vec2(.93, -.36)))) * .95 + .015, smoothstep(R + aa, R - aa, rad) * bare * (1. - cover)); }
  /* and someone, for scale. man is where their feet are, how tall they look, and how far off they stand */
  if (man.z > 0.) { vec2 q = (uv - man.xy) * vec2(res.x / res.y, 1.) / man.z; q.x += .035 * sin(time * 1.1 + q.y * 5.) * (1. - q.y); float body = abs(q.x) - (q.y < .78 ? mix(.215, .125, smoothstep(0., .78, q.y)) : .125 * sqrt(max(0., 1. - pow((q.y - .78) / .10, 2.)))), robe = max(body, max(-q.y, q.y - .88)), head = length((q - vec2(.0, .915)) * vec2(1.25, 1.)) - .078, off = min(robe, head), aa = 1. / (res.y * man.z);
    if (off < aa * 2.) { v = mix(v, .012 + .95 * exp(-pow(off / (aa * 1.3), 2.)) * smoothstep(.25, .9, q.y), smoothstep(aa * 2., 0., off) * (1. - cover)); if (off < 0. && cover < .5) gl_FragDepth = min(gl_FragDepth, man.w); } }
  /* the wind takes it: digits leave one by one, the near side first */
  float gone = 1. - show, stay = smoothstep(gone * 1.45 - .22, gone * 1.45, .16 + .55 * a + .45 * (1. - uv.x) * .6 + .25 * (1. - uv.y)); if (show > .999) stay = 1.;
  float in2 = stay * step(.001, show) * smoothstep(fall.y, fall.x, uv.y); if (in2 < .5) gl_FragDepth = 1.; o = vec4(vec3(v * in2), in2);
  /* the snap: digits fly out from the fingertips as a circle, and land as the outline of a window. "from" is the spot and how bright, "into" is the window, "wave" is how far along and how round its corners are */
  if (from.z > .003) {
    float e = wave.x, unit_ = cell.y; vec2 half_ = max(e * mix(vec2(length(into.zw) * .7), into.zw, e), vec2(1.)), q = abs((id + .5) * cell - mix(from.xy, into.xy, e)); float least = min(half_.x, half_.y), corner = min(least, mix(least, wave.y, e * e)); q -= half_ - corner;
    float gap = (length(max(q, 0.)) + min(max(q.x, q.y), 0.) - corner) / unit_, wide = mix(7., .75, smoothstep(.45, 1., e)), c = hash(id + floor(time * 14.) * 1.7), edge = exp(-pow(gap / wide, 2.)) * mix(step(.38, c), 1., smoothstep(.8, 1., e));
    float tail = gap < 0. ? exp(gap / mix(5., 11., b)) * step(.62, a) * (1. - .8 * e) : 0., lw = clamp((edge + tail * .8) * from.z, 0., 1.), flip = step(.5, hash(id + floor(time * 18. + a * 9.) * 2.3)), ww = clamp(floor(pow(lw, .75) * 4.), 0., 3.), gw = texture(glyphs, vec2((ww + in_.x) * .25, (flip + 1. - in_.y) * .5)).r * lw;
    vec3 hue = vec3(1.); o = vec4(max(o.rgb, hue * gw * 1.3), max(o.a, min(1., gw * 1.4)));
  }
}`;
const VS_TILE = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in float kind; uniform mat4 view; uniform vec3 c, u, v, n; uniform float s; out vec3 P, N, L; out float K;
void main() { L = pos; K = kind; P = c + (u * pos.x + v * pos.y + n * pos.z) * s; N = u * nor.x + v * nor.y + n * nor.z; gl_Position = view * vec4(P, 1.); }`;
const FS_TILE = `#version 300 es
precision highp float; in vec3 P, N, L; in float K; uniform vec3 eye, n, c, u, v; uniform float hot, fade, dim, time; uniform int me; uniform sampler2D glyphs; out vec4 o;` + LIGHT + TILES + NOISE + `
float cut(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
/* how deep the stone is carved at this spot. The sign sits at the bottom of a stepped well, a slot runs from it to the foot, and the blocks show their joints */
float carve(vec2 q, float shaft, float w) {
  float r = length(q - WELL), id = float(me), row = (q.y + TALL) / .56 + .3 * hash(vec2(id, 3.)), j = abs(fract(row + .5) - .5) * .56, h = -.026 * cut(.020 + w, .006, j) * cut(.70, .74, r);
  h += .020 * hash(vec2(floor(row) + id * 11., step(0., q.x) + shaft * 5.)) * cut(.70, .74, r);
  if (shaft < .5) return h - .022 * cut(.020 + w, .006, abs(abs(q.x) - .93));
  h -= .055 * cut(.66 + w, .65, r) + .055 * cut(.58 + w, .57, r) + .04 * cut(.50 + w, .49, r); h = max(h, -.165);
  h -= .13 * cut(.098 + w, .085, abs(q.x)) * step(q.y, WELL.y - .5) * cut(-2.24, -2.20, q.y); h -= .03 * cut(.020 + w, .008, abs(abs(q.x) - .44)) * step(q.y, .1) * step(-1.7, q.y);
  return h;
}
void main() {
  vec3 m = normalize(N), v_ = normalize(eye - P), to = normalize(vec3(-P.x * .9, .75, -7.)); float side = dot(m, n), l, w = fwidth(L.x) + fwidth(L.y), dy = fwidth(L.y); bool front = side > 0.; vec2 q = front ? L.xy : vec2(-L.x, L.y); float sign_ = mark(me, q), high_ = smoothstep(-TALL, TALL, L.y), shaft = step(K, .5);
  if (abs(side) > .82) {
    /* the carved faces. The light rakes down across them from high on the left, so every cut has a bright lip and a dark one */
    float e = max(.012, w * .7), h0 = carve(q, shaft, w), hx = carve(q + vec2(e, 0.), shaft, w), hy = carve(q + vec2(0., e), shaft, w); vec3 g = normalize(vec3(-(hx - h0) / e, -(hy - h0) / e, 1.)), key = normalize(vec3(-.62, .70, .36)); if (!front) key.x = -key.x;
    float dark = 1.; for (int i = 1; i < 5; i++) { float k = float(i) * .035; dark = min(dark, 1. - cut(.004, .03, carve(q + key.xy * k, shaft, w) - h0 - k * .55)); }
    float ray = max(dot(g, key), 0.) * dark, grain = .75 + .5 * soft(q * 13. + float(me) * 7.) * soft(q * vec2(31., 5.));
    l = .012 + (.085 * ray + .55 * max(ray - key.z, 0.)) * grain * mix(.45, 1., high_) + .05 * (1. - high_) * (1. - high_) + .10 * pow(1. - abs(dot(m, v_)), 3.);
    if (shaft > .5) {
      float r = length(q - WELL); l *= 1. - .75 * cut(.50, .47, r); l += (.30 + 1.1 * hot) * exp(-pow((r - .535) / (.012 + w * .5), 2.)) * (front ? 1. : .4);
      /* ones and zeros running down the slot. From far away they're just light */
      float in_ = cut(.098 + w, .085, abs(q.x)) * step(q.y, WELL.y - .52) * cut(-2.24, -2.20, q.y); vec2 cell = vec2(.17, .215), at = vec2(q.x / cell.x + .5, q.y / cell.y + time * .55 + float(me) * 3.7), f = fract(at), id = floor(at); float pulse = pow(.5 + .5 * sin(q.y * 1.9 + time * 1.5 + float(me) * 2.1), 3.), bit = step(.5, hash(id + float(me)));
      float digit = texture(glyphs, vec2((2. + clamp(f.x, .02, .98)) * .25, (bit + 1. - f.y) * .5)).r, glow = mix(digit, .34, cut(.05, .14, dy / cell.y * 1.4)); l += in_ * glow * (.14 + .9 * pulse + .8 * hot) * (front ? 1. : .5); l += .10 * exp(-max(abs(q.x) - .09, 0.) / .09) * step(q.y, .5) * pulse;
      l += sign_ * (front ? mix(1.6, 2.8, hot) : .40);
    }
  } else {
    /* the edges: whichever side is nearer the sun burns, and the other just shows */
    float sunny = dot(m, to), up_ = max(m.y, 0.), out_ = dot(m, vec3(-sign(P.x) * min(1., abs(c.x) * 1.4), 0., 0.)), row = (L.y + TALL) / .56 + .3 * hash(vec2(float(me), 3.)), j = abs(fract(row + .5) - .5) * .56; l = .035 + 2.6 * smoothstep(-.05, .55, sunny) + 2.4 * up_ * up_ + max(out_, 0.) * (.12 + 2.4 * high_ * high_ * high_) + .4 * hot; l *= 1. - .55 * cut(.018 + w, .004, j) * step(up_, .5);
  }
  float back_ = smoothstep(7.4, 12.6, length(eye - P)); l = mix(l * 1.12, l * .50 + .022, back_);
  l = 1. - exp(-l * 1.7 * (1. - .55 * dim)); o = vec4(vec3(l), 1.) * fade;
}`;

const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const invert = m => { const a = Array.from({ length: 4 }, (_, r) => [...Array.from({ length: 4 }, (_, c) => m[c * 4 + r]), ...Array.from({ length: 4 }, (_, c) => +(r === c))]); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map(v => v / d); for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((v, c) => v - f * a[i][c]); } } const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][c + 4]; return o; };

export const N = 8, GROUND = -1.45, RISE = 1.22, TALL = 2.42, MAN = [.56, 2.0];
/** Where everything is at one moment. No drawing, so the page can also ask it where the slabs and the hand are. */
export function pose({ aspect, turn, sway = 0, nod = 0, zoom = .57, shift = [0, 0], pulls = [], radius = 2.9, size = .225, drift = 0 }) {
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
  const place = p => [0, 1, 2].map(r => spin[r] * p[0] + spin[3 + r] * p[1] + spin[6 + r] * p[2]), see = p => { const q = [0, 1, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]); return [q[0] / q[2] * .5 + .5, .5 - q[1] / q[2] * .5]; }, touch = place(TOUCH); const clip = p => [0, 1, 2, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]), feet = clip([MAN[0], GROUND, MAN[1]]), hat = clip([MAN[0], GROUND + .205, MAN[1]]), man = [feet[0] / feet[3] * .5 + .5, feet[1] / feet[3] * .5 + .5, (hat[1] / hat[3] - feet[1] / feet[3]) / 2, feet[2] / feet[3] * .5 + .5];
  return { eye, view, man, back: invert(view), turnHand: spin, tiles, touch, spot: see(touch), onScreen: p => see(place(p)), unit: view[5] / (2 * 9.2), rr: radius, front: Math.atan2(rv[2], ru[2]) };
}

/* eight monuments, no two alike. Each is a leaning shaft that holds the sign, with a foot, and wings or a blade beside it.
   Everything is a flat shape with thickness, its edges just taken off so they can catch the light. Seven numbers a corner: place, direction, and whether it's the shaft */
function monuments() {
  const v = [], x = [], parts = [], Y = TALL, lean = y => 1 - .20 * (y + Y) / (2 * Y);
  /* the outline runs anticlockwise. Thicker at the bottom than the top, like a wall that has to last */
  const soften = (line, r) => line.flatMap((p, i) => {      /* the top corners are worn round, like something wind and hands have been at for a long time */
    if (p[1] < 0) return [p]; const n = line.length, way = q => unit([q[0] - p[0], q[1] - p[1]]), far_ = q => Math.hypot(q[0] - p[0], q[1] - p[1]), a = line[(i + n - 1) % n], b = line[(i + 1) % n], k = Math.min(r, far_(a) * .42, far_(b) * .42), A = way(a), Z = way(b);
    return [0, .25, .5, .75, 1].map(t => [0, 1].map(c => p[c] + k * ((1 - t) ** 2 * A[c] + t * t * Z[c])));
  });
  const block = (kind, hard, deep, B = .035) => {
    const line = soften(hard, .20), at = (p, z) => [p[0], p[1], z * deep * lean(p[1])], n = line.length, face = pts => { const o = unit(cross(sub(pts[1], pts[0]), sub(pts.at(-1), pts[0]))), i0 = v.length / 7; for (const p of pts) v.push(...p, ...o, kind); for (let i = 1; i + 1 < pts.length; i++) x.push(i0, i0 + i, i0 + i + 1); };
    const small = line.map((p, i) => { const a = line[(i + n - 1) % n], b = line[(i + 1) % n], e = (s, t) => { const d = [t[0] - s[0], t[1] - s[1]], l = Math.hypot(...d); return [-d[1] / l, d[0] / l]; }, m = e(a, p), k = e(p, b), c = 1 + m[0] * k[0] + m[1] * k[1]; return [p[0] + (m[0] + k[0]) * B / c, p[1] + (m[1] + k[1]) * B / c]; }), z = 1 - B / deep;
    face(small.map(p => at(p, 1))); face([...small].reverse().map(p => at(p, -1)));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([at(line[i], z), at(line[j], z), at(small[j], 1), at(small[i], 1)]); face([at(line[i], -z), at(line[j], -z), at(line[j], z), at(line[i], z)]); face([at(small[i], -1), at(small[j], -1), at(line[j], -z), at(line[i], -z)]); }
  };
  const shaft = (left, right) => block(0, [[-.86, -Y], [.86, -Y], [.76, right], [-.76, left]], .40), foot = () => block(1, [[-1.14, -Y], [1.14, -Y], [1.07, -Y + .24], [-1.07, -Y + .24]], .56);
  const wing = (s, inner, outer, w = 1.02) => { const p = [[.80, -Y], [w, -Y], [w - .07, outer], [.70, inner]]; block(1, s > 0 ? p : p.map(([a, b]) => [-a, b]).reverse(), .29); };
  const blade = (s, a, b, top, deep = .17) => { const p = [[a, 0], [b, 0], [b - .02, top - .16], [a, top]]; block(1, s > 0 ? p : p.map(([a_, b_]) => [-a_, b_]).reverse(), deep); };
  const kinds = [
    () => { shaft(Y - .42, Y); wing(-1, .95, .45); wing(1, 1.5, 1.2); },
    () => { shaft(1.86, 1.86); blade(-1, .50, .74, Y); blade(1, .50, .74, Y); wing(-1, .2, -.1); wing(1, .2, -.1); },
    () => { shaft(Y, Y - .30); wing(-1, 1.6, .5); },
    () => { shaft(2.02, 2.02); wing(-1, 1.3, 1.3); wing(1, 1.3, 1.3); blade(1, -.12, .12, Y, .26); },
    () => { shaft(Y - .24, Y - .24); wing(-1, .3, -.5, 1.10); wing(1, .3, -.5, 1.10); },
    () => { shaft(Y, Y - .52); wing(1, 1.15, .75); wing(-1, 1.75, 1.45); },
    () => { shaft(1.92, 1.92); blade(1, .46, .72, Y); wing(1, 1.5, 1.5); wing(-1, .4, .1); },
    () => { shaft(Y - .10, Y - .46); wing(1, 1.6, .3, 1.08); },
  ];
  for (const k of kinds) { const from = x.length; foot(); k(); parts.push([from, x.length - from]); }
  return { v: new Float32Array(v), x: new Uint16Array(x), parts };
}

export function Ring(canvas, model, names, { alpha = true } = {}) {
  const gl = canvas.getContext("webgl2", { alpha, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl) throw new Error("no webgl2");
  const build = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, at: n => at[n] ??= gl.getUniformLocation(p, n) }; };
  const hand = build(VS_HAND, FS_HAND), hills = build(VS_FULL, FS_LAND), bits = build(VS_FULL, FS_BITS), tile = build(VS_TILE, FS_TILE), none = gl.createVertexArray();
  /* the hand: 24 bytes a corner. Its place, how sheltered it is (ready, then snapped), its direction, and the four bones that move it with how much each one pulls */
  const head = new DataView(model), nv = head.getUint32(0, true), ni = head.getUint32(4, true), hv = gl.createVertexArray(); gl.bindVertexArray(hv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(model, 8, nv * 24), gl.STATIC_DRAW);
  for (const i of [0, 1, 2, 3, 4]) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 24, 0); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, true, 24, 6); gl.vertexAttribPointer(1, 3, gl.SHORT, true, 24, 8); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 16); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 24, 20);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(model, 8 + nv * 24, ni * 2), gl.STATIC_DRAW);
  const f = monuments(), fv = gl.createVertexArray(); gl.bindVertexArray(fv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, f.v, gl.STATIC_DRAW); for (const [i, n, at] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, at); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.x, gl.STATIC_DRAW); gl.bindVertexArray(null);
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
      common(tile); gl.bindVertexArray(fv); gl.uniform1f(tile.at("time"), time); gl.uniform1i(tile.at("glyphs"), 3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.CULL_FACE);
      for (const t of order) { gl.uniform3fv(tile.at("c"), t.c); gl.depthMask(true); gl.uniform3fv(tile.at("u"), t.u); gl.uniform3fv(tile.at("v"), t.v); gl.uniform3fv(tile.at("n"), t.n); gl.uniform1f(tile.at("s"), t.s); gl.uniform1i(tile.at("me"), t.i); gl.uniform1f(tile.at("hot"), Math.max(t.pull, t.heat ?? 0)); gl.uniform1f(tile.at("fade"), tiles); gl.uniform1f(tile.at("dim"), Math.max(0, most - t.pull));
        const [from, many] = f.parts[t.i % f.parts.length]; gl.drawElements(gl.TRIANGLES, many, gl.UNSIGNED_SHORT, from * 2); }
      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (show > .004) { common(hand); gl.uniformMatrix3fv(hand.at("turn"), false, p.turnHand); gl.uniform1f(hand.at("unit"), 4.5 / 32767); gl.uniform1f(hand.at("ground"), GROUND); gl.uniformMatrix4fv(hand.at("limb"), false, hold(grip)); gl.uniform1f(hand.at("shut"), Math.min(1, grip.snap ?? 0)); gl.uniform4f(hand.at("spark"), ...p.touch, flash); gl.bindVertexArray(hv); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); }
    /* the land: one dot for each digit */
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb2); gl.viewport(0, 0, cols, rows);
    if (show > .004) { gl.useProgram(hills.p); gl.uniformMatrix4fv(hills.at("back"), false, p.back); gl.uniform3fv(hills.at("eye"), eye); gl.uniform4fv(hills.at("sun"), sun); gl.uniform1f(hills.at("time"), time); gl.uniform1f(hills.at("ground"), GROUND); gl.uniform1f(hills.at("wide"), W / H); gl.uniform3fv(hills.at("tc"), flat("c")); gl.uniform1fv(hills.at("ts"), new Float32Array(all.map(t => t.s))); gl.uniform2f(hills.at("part"), cols * cw / W, rows * ch / H); gl.uniform2f(hills.at("man"), MAN[0], MAN[1]); gl.uniform1f(hills.at("track"), p.rr); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, land);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lit); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, deep); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, glyphs);
    gl.useProgram(bits.p); gl.bindVertexArray(none); for (const [n, u] of [["lit", 0], ["deep", 1], ["glyphs", 3], ["land", 4]]) gl.uniform1i(bits.at(n), u); gl.uniform2f(bits.at("part"), cols * cw / W, rows * ch / H); gl.uniform2f(bits.at("res"), W, H); gl.uniform2f(bits.at("cell"), cw, ch); gl.uniform1f(bits.at("time"), time); gl.uniform1f(bits.at("level"), Math.max(0, Math.log2(Math.sqrt(cw * ch) * w / W) - .3)); gl.uniform1f(bits.at("show"), show); gl.uniform1f(bits.at("stars"), stars); gl.uniform1f(bits.at("metal"), metal); gl.uniform2fv(bits.at("fall"), fall);
    gl.uniform4fv(bits.at("sun"), sun); gl.uniformMatrix4fv(bits.at("back"), false, p.back); gl.uniformMatrix4fv(bits.at("view"), false, view); gl.uniform3fv(bits.at("eye"), eye); gl.uniform4fv(bits.at("man"), p.man); { const b = burst ?? { on: 0, wave: 0, into: [0, 0, 1, 1], corner: 0 }; gl.uniform4f(bits.at("from"), p.spot[0] * W, (1 - p.spot[1]) * H, b.on, 0); gl.uniform4f(bits.at("into"), b.into[0], H - b.into[1], b.into[2], b.into[3]); gl.uniform2f(bits.at("wave"), b.wave, b.corner); } gl.depthFunc(gl.ALWAYS); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LEQUAL);
    if (tiles > .004) panes(); gl.bindVertexArray(null);
  };
  this.lost = () => gl.isContextLost(); this.gl = gl;
}
