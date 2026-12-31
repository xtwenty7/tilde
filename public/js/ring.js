/**
 * The first scene. A silver hand breaks up through a sand dune with a black sun behind it, and eight old cubes circle it, one for each wallpaper.
 * Everything is made of light first and digits second: the light is smooth and sharp, and the digits lie on it the way they would if they were really there.
 *
 * Each frame goes in five steps:
 *   1. the hand, small and without digits. Nobody sees this picture. It's where the glow comes from
 *   2. the sky, the dunes and the far buildings, also small. How bright each spot is, and how far away
 *   3. the two together, at full size. In the sky the digits go round the sun, on the sand they lie flat and run off into the distance
 *   4. the hand itself, with digits wrapped round its skin, then the eight cubes
 *   5. digits that have come loose: sand still running off the hand, and more of it floating in the air. The near ones and the far ones are out of focus, like dust in front of a lens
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
const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }`;
/* one digit. Its picture holds how far each spot is from the edge of the ink, so it stays sharp at any size and can be drawn thin or heavy.
   px is how many pixels wide the digit is here. Too small to read, and it turns into the grey it would be from far away */
const TYPE = `
uniform sampler2D digits;
float digit(float bit, vec2 in_, float weight, float px) {
  float d = texture(digits, vec2((bit + clamp(in_.x, .01, .99)) * .5, 1. - in_.y)).r - .5, ink = clamp((d * .5 + (weight - .5) * .085) * px + .5, 0., 1.);
  return mix(.16 + .30 * weight, ink, smoothstep(2.2, 4.6, px));
}`;
/* the snap. A shock runs outwards from the fingers through everything that's made of digits. As it goes by, each digit flips over and over, stutters, and in the end gives out.
   Every digit does this in its own time. Flashing them all together would be hard on the eyes, and for some people dangerous.
   zap: where it started, how far it has got, and whether there is one */
const ZAP = `
uniform vec4 zap; float since = -1.;
void feel(vec2 at, vec2 res) { since = zap.w > 0. ? zap.z - length((at - zap.xy) * vec2(res.x / res.y, 1.)) : -1.; }
float late(float a) { return since - .10 * a; }
float tick(float a) { return late(a) > 0. ? floor(time * 21. + a * 9.) : 0.; }
float stutter(float a) { float s = late(a); return s < 0. ? 1. : step(mix(.22, 1.01, smoothstep(.0, .95, s)), hash(vec2(a * 913., tick(a) * 1.7))) * (1. + 2.4 * exp(-s * 6.)); }
float spent() { return (1. - smoothstep(.05, .90, since)) * (1. + .34 * exp(-pow(since / .13, 2.))); }`;
/* light spills off whatever is bright. The small pictures already have smaller ones inside them, so the glow is only a few looks at those */
const GLOW = `
uniform sampler2D lit, land;
float ease2(vec2 at, float k) { vec2 s = exp2(k) / vec2(textureSize(land, 0)) * .75; return (textureLod(land, at + s * vec2(.5, .87), k).r + textureLod(land, at + s * vec2(-.87, .5), k).r + textureLod(land, at + s * vec2(-.5, -.87), k).r + textureLod(land, at + s * vec2(.87, -.5), k).r) * .25; }
float ease1(vec2 at, float k) { vec2 s = exp2(k) / vec2(textureSize(lit, 0)) * .75; return (textureLod(lit, at + s * vec2(.5, .87), k).r + textureLod(lit, at + s * vec2(-.87, .5), k).r + textureLod(lit, at + s * vec2(-.5, -.87), k).r + textureLod(lit, at + s * vec2(.87, -.5), k).r) * .25; }
float glow(vec2 at) { return .16 * ease1(at, 2.) + .20 * ease1(at, 3.6) + .26 * ease1(at, 5.2) + .10 * ease2(at, 2.4) + .16 * ease2(at, 4.) + .20 * ease2(at, 5.4); }
/* cool in the shade, white where it's lit */
vec3 silver(float v) { return mix(vec3(.60, .67, .82), vec3(1.), smoothstep(.02, .60, v)) * v; }
float film(float v) { return v < .7 ? v : .7 + .3 * (1. - exp(-(v - .7) * 2.4)); }`;
/* the dune the arm breaks out of. The hand, the sand and the floating digits all ask this one place how high it is, so they agree on where one ends and the other begins.
   A crest winds up from the bottom of the window to the wrist, a long slope on its left where the light lands, a steep one on its right in the dark. Where the arm came through, the sand is shoved up around it */
const SAND = `
const vec2 FOOT = vec2(-.09, .11);
float up(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }
float spine(float z) { return FOOT.x + .05 + (.46 * sin(z * .92) - .16 * z) * up(0., 1.5, z) + .20 * min(z, 0.) + .05 * sin(z * 3.1 + 1.); }
float dune(vec2 p) {
  vec2 d = p - FOOT; float r = length(d), z = d.y, off = p.x - spine(z), tall = (.15 + .25 * exp(-r * r * .34)) * up(-3.0, -.3, z) * (1. - .45 * up(2.6, 5., z));
  float slip = .56 + .10 * soft(vec2(z * 2.2, 5.)), h = tall - (off < 0. ? .20 * -off + .035 * off * off : slip * off);
  h = join(h, .02 * soft(p * 1.3), .10);
  /* what it shoved aside on its way up. Loose sand always settles at the same slope, so it's a cone, not a curve: steeper here, longer there, with a torn lip where the arm came through and clods that rolled off */
  if (r < 2.4) {
    vec2 way = d / max(r, .05); float lobe = soft(way * 1.9 + 7.), torn = soft(way * 4.6 + 21.), pile = .60 + .10 * lobe - (.40 + .26 * soft(way * 1.4 + 31.)) * r; h = join(h, pile, .035);
    h += (.02 + .13 * torn * torn) * up(.62, .40, r) - .10 * up(.36, .24, r) * up(.7, .3, torn);
    vec2 g = d * 4.3 + 40., c = floor(g), f = fract(g) - .5 - .5 * (vec2(hash(c), hash(c + 5.)) - .5); float big = .10 + .24 * hash(c + 11.); h += .24 * sqrt(max(0., big * big - dot(f, f))) * step(.42, hash(c + 23.)) * up(.34, .44, r) * up(1.7, .7, r);
    h += .016 * (soft(d * 21.) - .5) * up(1.4, .4, r);
  }
  return h;
}`;
const VS_HAND = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 shade; layout(location=3) in uvec4 bone; layout(location=4) in vec4 pull;
uniform mat4 view, limb[${BONES}]; uniform mat3 turn; uniform float unit, shut; out vec3 P, N, R, M; out float A;
void main() { mat4 m = limb[bone.x] * pull.x + limb[bone.y] * pull.y + limb[bone.z] * pull.z + limb[bone.w] * pull.w; R = pos * unit; M = nor; P = turn * (m * vec4(R, 1.)).xyz; N = turn * mat3(m) * nor; A = mix(shade.x, shade.y, shut); gl_Position = view * vec4(P, 1.); }`;
const FS_HAND = `#version 300 es
precision highp float; in vec3 P, N, R, M; in float A; uniform vec3 eye; uniform vec4 spark; uniform vec2 res; uniform float ground, plain, show, time; out vec4 o;` + LIGHT + NOISE + TYPE + GLOW + SAND + ZAP + `
uniform vec3 tc[8]; uniform float ts[8];
void main() {
  float tall = P.y - ground - dune(P.xz) - .025 * (soft(P.xz * 34.) - .5); float vis = tall;     /* the rest of the arm is under the sand */
  /* and the sand that's piled up in front of it hides a bit more. Look back towards you along the line of sight to see if any is in the way */
  if (tall < .6) { vec3 go = normalize(eye - P); for (int i = 1; i < 5; i++) { vec3 q = P + go * float(i) * .13; vis = min(vis, q.y - ground - dune(q.xz) + .004); } }
  if (vis < (plain > 1.5 ? .008 : -.010)) discard;
  if (plain > 1.5) { o = vec4(0.); return; }
  vec3 n = normalize(N), v = normalize(eye - P); if (dot(n, v) < 0.) n = normalize(n - 2. * dot(n, v) * v); vec3 r = reflect(-v, n); float nv = max(dot(n, v), 0.), edge = pow(1. - nv, 4.);
  float metal = studio(r, .19), glint = studio(r, .05), body = studio(n, .75), open_ = pow(A, 1.8), key = max(dot(n, normalize(vec3(-.55, .62, .56))), 0.);
  float l = metal * (.48 + .5 * edge) * mix(open_, 1., .12) + max(glint - .80, 0.) * .80 * mix(open_, 1., .1) + (.05 + body * .36 + key * .30) * open_ + pow(1. - nv, 2.6) * .30 * mix(open_, 1., .4);
  /* the cubes light it a little as they go by */
  for (int i = 0; i < 8; i++) { vec3 to = tc[i] - P; float d2 = dot(to, to); l += .16 * max(dot(n, normalize(to)), 0.) / (.6 + d2) * open_; }
  l *= mix(.20, .80, smoothstep(-.05, .85, tall)) + .34 * smoothstep(-.7, .9, P.y);
  l += (pow(1. - nv, 3.4) * 1.7 + pow(1. - nv, 9.) * 2.4) * mix(.35, 1., open_) * smoothstep(-.1, .7, tall);      /* the sun is behind it, so every edge burns */
  vec3 to = spark.xyz - P; float near = dot(to, to); l += spark.w * exp(-near * 3.4) * (.12 + 1.1 * max(dot(n, normalize(to + v * .2)), 0.)) * mix(open_, 1., .3);   /* the glint when the fingers let go */
  /* sand still stuck to it: thick at the bottom, running out into streaks further up, and a little left on every ledge. It has no shine, only light and shade */
  float an = atan(P.x - .15 - .283 * (P.y + .16), P.z - .04 + .12 * (P.y + .16)), streak = .62 * soft(vec2(an * 4.2 + 9., tall * 1.1)) + .38 * soft(vec2(an * 11. + 3., tall * 2.6)), speck = soft(vec2(an * 34., R.y * 30.)), sandy = up(-.10, .16, streak - .20 - .66 * tall + .22 * (speck - .5)) * .95;
  sandy = max(sandy, .5 * up(.55, .95, n.y) * up(.40, .75, .6 * speck + .5 * soft(R.xz * 7. + R.y * 3.))); float dull = (.09 + .86 * pow(.5 + .5 * dot(n, normalize(vec3(-.86, .40, .05))), 2.4) + .30 * pow(1. - nv, 2.5)) * (.50 + .80 * speck);
  l = mix(l, dull, sandy) * mix(.62, 1., up(-.02, .22, tall)) + .05 * exp(-max(tall, 0.) * 5.);
  l = 1. - exp(-pow(l, 1.36) * 1.72);
  /* the digits are wrapped round the skin, so they turn with it and close up where it curves away */
  const vec3 ACROSS = vec3(.4941, -.0887, .8648), OUT = vec3(-.865, .0494, .4993); vec3 m = normalize(M); bool flat_ = abs(dot(m, OUT)) > abs(dot(m, ACROSS));
  vec3 right = vec3(m.z, 0., -m.x);                                        /* so they read the right way round on every side */
  vec2 at = vec2(flat_ ? dot(R, ACROSS) * sign(dot(right, ACROSS)) : dot(R, OUT) * sign(dot(right, OUT)) + 3., R.y) / vec2(.0252, .0370); vec2 id = floor(at), in_ = at - id, w = fwidth(at); float px = 1. / max(max(w.x, w.y * .68), 1e-4);
  float a = hash(id);
  if (plain > .5) { o = vec4(l, 0., 0., 1.); return; }
  feel(gl_FragCoord.xy / res, res); float bit = step(.5, hash(id + floor(time * (.10 + .4 * hash(id + 7.)) + a * 40.) * 3.17 + tick(a))), g = digit(bit, in_, .30 + .62 * l, px) * stutter(a), at_ = 1.;
  float s = l * (.46 * spent() + .72 * g * (.88 + .24 * a)) + .035 * g + .22 * pow(l, 9.) * spent(); vec2 uv = gl_FragCoord.xy / res; s += glow(uv) * .22;
  at_ = up(-.010, .022, vis);
  float gone = 1. - show; if (gone > .001) at_ *= smoothstep(gone * 1.4 - .3, gone * 1.4, .1 + .9 * soft(id * .12 + 3.));
  o = vec4(silver(film(s)), 1.) * at_;
}`;
const VS_FULL = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
/* the sky, the sun, the dunes and what stands on them. It's worked out small and stretched smoothly, so it can afford real hills.
   It answers with: how bright, how much of it is sky, how far away the sand is, and how flat it lies there, because ripples only form on the flat */
const FS_LAND = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform mat4 back; uniform vec3 eye; uniform vec4 sun; uniform float time, ground, wide; uniform vec2 man; uniform vec3 tc[8]; uniform float ts[8];` + NOISE + SAND + `
/* how high the sand is. Low inside the circle, with great dunes on both sides and a gap in the middle for the sun */
float high(vec2 p) {
  float off = length(p * vec2(.85, 1.)), calm = smoothstep(3.8, 13., off), small = .10 * (soft(p * vec2(.55, .9) + 5.) - .5) * smoothstep(1.4, 3.2, off) + (off < 6.5 ? dune(p) * up(6.5, 4.5, off) : 0.); if (calm <= 0.) return small;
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
  vec2 at = uv; vec4 f4 = back * vec4(at * 2. - 1., 1., 1.); vec3 ray = normalize(f4.xyz / f4.w - eye); float t = 2.5, h = 0., gap = 1., graze = 9., over_ = 99.; bool hit = false; vec3 p;
  if (ray.y < .30) for (int i = 0; i < 64; i++) { p = eye + ray * t; h = high(p.xz) + ground; gap = p.y - h; if (gap < .002 * t) { hit = true; break; } if (t > 5. && gap / t < graze) { graze = gap / t; over_ = t; } if (t > 64. || (ray.y > 0. && p.y > ground + 5.)) break; t += max(.03, gap * .6); }
  if (!hit && ray.y < 0.) { hit = true; t = min(64., (ground - eye.y) / ray.y); p = eye + ray * t; }
  float l, side = (at.x - sun.x) * wide, spray = 0.;
  /* sand blowing off a crest this ray only just missed */
  if (over_ < t - 1.1) { vec2 f = ray.xy / -ray.z; spray = exp(-graze * 75.) * (.12 + 1.7 * soft(vec2(f.x * 24. - time * .55, f.y * 70.)) * soft(vec2(f.x * 8. - time * .22, 3.))) * (.22 + .8 * exp(-side * side * 1.6)) * sun.w; }
  if (!hit) {
    vec2 flat2 = ray.xy / -ray.z; float low = max(0., ray.y), clear; l = sky(at, clear) * smoothstep(.0, .03, ray.y);
    /* the air near the ground holds the light, and the wind drags sand through it */
    float haze_ = exp(-low * 11.) * (.34 * exp(-side * side * 1.2) + .30), blown = soft(vec2(flat2.x * 26. - time * .35, flat2.y * 90.)) * soft(vec2(flat2.x * 9. - time * .16, flat2.y * 30. + 7.)); l += clear * sun.w * (haze_ + .55 * blown * exp(-low * 26.));
    float band = soft(vec2(flat2.x * 3.2 + 3., flat2.y * 34. + 1.4 * soft(flat2 * vec2(6., 10.)))); l += clear * sun.w * .10 * up(.52, .95, band) * exp(-low * 4.);
    l += .5 * spray; l = .92 * (1. - exp(-l * l / (l + .30) * 2.0));
    vec3 far = city(flat2); if (far.x > 0.) {
      vec2 g = flat2 / vec2(.0052, .0088), id = floor(g); float floors = .5 + .5 * step(.22, fract(flat2.y / .021)), lamps = step(.965, hash(id + 3.)) * (.45 + .55 * step(.4, soft(vec2(time * .3, id.x + id.y * 7.))));
      float air = exp(-low * 9.), body = mix(l * .40, .02, far.z * (1. - .35 * air)) * floors; l = body + sun.w * (far.y * (.75 + .55 * exp(-side * side * 3.)) + .55 * lamps * up(.004, .02, flat2.y));
    }
    o = vec4(clamp(l, 0., 4.), smoothstep(.0, .035, ray.y) * (1. - far.x), 64., 1.); return;
  }
  /* lit from behind and very low, so flat sand shines on the way to the sun, crests burn, and every near side is black */
  float e = .012 + t * .0045; vec2 x = p.xz; vec3 n = normalize(vec3(high(x - vec2(e, 0.)) - high(x + vec2(e, 0.)), 2. * e, high(x - vec2(0., e)) - high(x + vec2(0., e))));
  vec2 d = x - FOOT; float r = length(d), near = exp(-max(0., t - 4.) * .16); vec3 smooth_ = n;
  /* broad waves the wind left. The fine ones are drawn later, at full size */
  float bend = 2.4 * soft(x * .8 + 3.) + 5. * soft(x * .22), phase = x.y * 6.5 + x.x * 3.4 + bend * 2.6, flat_ = up(.80, .97, n.y);
  n = normalize(n + vec3(.16, 0., .34) * cos(phase) * near * (.2 + .8 * soft(x * .5 + 9.)) * flat_ * up(.5, 1.6, r));
  vec3 to = normalize(vec3((sun.x - .5) * 6. - x.x * .10, 1.6 + .02 * t, -9.)), half_ = normalize(to - ray); float lam = max(dot(n, to), 0.), shine = pow(max(dot(n, half_), 0.), 26.), way = exp(-pow(x.x / (1.6 + .22 * max(0., 6. - x.y)), 2.));
  /* and where a crest turns away from you, the light comes over the top of it */
  float over = pow(1. - max(dot(smooth_, -ray), 0.), 5.) * smoothstep(5., 12., t);
  /* a second light, low on the left, the same one that lights the hand. It's what gives every dune a bright side and a black one */
  float low_ = max(dot(n, normalize(vec3(-.86, .34, -.36))), 0.), fore = up(9., 3.5, length(x));
  l = .022 + .30 * lam * lam + 1.25 * low_ * sqrt(low_) * (.28 + .72 * fore) + shine * (.17 + .95 * way) + over * (.10 + .55 * way + .22 * exp(-abs(x.x) * .10));
  { float an = atan(d.x, d.y), slide = soft(vec2(an * 8., r * 2.4 - time * .10)) * soft(vec2(an * 21., r * 6. - time * .22)), close_ = up(1.7, .4, r); l = l * (1. + .5 * close_) + close_ * (.30 * slide + .10 * low_); }      /* it's still sliding, close to the arm */
  l *= mix(.45, 1., up(.22, .44, r));                                          /* no light gets down between the sand and the wrist */
  l += .10 * pow(soft(vec2(x.x * 1.1 - time * .7, x.y * 5.)), 3.) * (.3 + way) * near;      /* and a little is always blowing along the ground */
  /* long shadows, thrown towards you by the arm, the cubes and whoever that is. They get softer and paler the further they fall */
  vec2 lamp = vec2(-3.4, -12.); float shade = 0.;
  { vec2 a = FOOT, w2 = normalize(a - lamp), v = x - a; float al = dot(v, w2), ac = abs(v.x * w2.y - v.y * w2.x), far_ = max(al, 0.), w = .27 + .035 * far_, blur = .09 + .17 * far_; shade = smoothstep(w + blur, max(w - blur, 0.) * .6, ac) * smoothstep(.55, 1.7, al) * exp(-max(0., al - 1.6) * .22); }
  { vec2 w2 = normalize(man - lamp), v = x - man; float al = dot(v, w2), ac = abs(v.x * w2.y - v.y * w2.x), w = .036 + .012 * max(al, 0.); shade = max(shade, smoothstep(w * 1.5 + .05 * max(al, 0.), w * .6, ac) * smoothstep(-.02, .03, al) * exp(-max(0., al - .8) * .8)); }
  for (int i = 0; i < 8; i++) { vec2 w2 = normalize(tc[i].xz - lamp), v = x - tc[i].xz; float al = dot(v, w2), ac = abs(v.x * w2.y - v.y * w2.x), w = ts[i] * (1.15 + .12 * max(al, 0.)), blur = .05 + .17 * max(al, 0.); shade = max(shade, smoothstep(w + blur, max(w - blur, 0.) * .6, ac) * smoothstep(-.1, .06, al) * exp(-max(0., al - .6) * .55)); }
  l *= 1. - .86 * shade;
  l += .20 * pow(.5 + .5 * dot(n, normalize(vec3(-.72, .30, .52))), 3.) * up(2.6, .3, r) * (1. - .5 * shade);          /* and what the bright side of the hand throws back */
  /* the cubes float, and what leaks out of them falls on the sand */
  for (int i = 0; i < 8; i++) { vec2 v = (x - tc[i].xz) / ts[i]; l += .50 * exp(-dot(v, v) * .75); }
  l = mix(l, .26 * way + .07, (1. - exp(-max(0., t - 10.) * .022)) * .7); l = .86 * (1. - exp(-(l + .4 * spray) * l / (l + .13) * 1.15)) * sun.w;
  o = vec4(clamp(l, 0., 4.), 0., t, up(.84, .97, smooth_.y) * up(.55, 1.3, r));
}`;
/* the background, full size: the smooth picture, the digits on it, the glow, and the few things that need a hard edge */
const FS_BACK = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 res, fall; uniform float time, show, ground, pitch; uniform vec4 sun, man; uniform mat4 back, view; uniform vec3 eye;` + NOISE + TYPE + GLOW + SAND + ZAP + `
/* digits on the sand. They lie flat, so the rows close up with distance. Every time they'd get too small to read, the next ones are twice the size */
float strewn(vec3 p, float t, float k, float tone, float px1) {
  float s = pitch * 1.16 * 5.2 / px1 * exp2(k), depth = (log(max(eye.z - p.z, .2)) * 1.22 + p.y - ground) / (1.45 * s); vec2 at = vec2(p.x / s, depth), id = floor(at), in_ = at - id; float a = hash(id + k * 17.), px = s / t * px1;
  float bit = step(.5, hash(id + floor(time * (.12 + .5 * a) + a * 40.) * 3.17 + k + tick(a))); return stutter(a) * digit(bit, in_, .12 + .75 * tone, px) * (.40 + .85 * a * a + 1.1 * step(.972, a));         /* like grains, most are dull and a few catch the light */
}
/* digits in the sky. They go round the sun in rings, the inner ones faster, and the further out the bigger */
float rings(vec2 q, float r, float R, float k, float tone) {
  float h = 1.5 * pitch * exp2(k) / R, row = floor(log(r) / h), in_ = log(r) / h - row, many = floor(6.28318 / (h * .68)), a0 = hash(vec2(row, k + 3.)), an = atan(q.y, q.x) / 6.28318 + .5 + time * (.004 + .010 * a0) / pow(exp((row + .5) * h), 1.5) + a0, at = fract(an) * many, id = floor(at), a = hash(vec2(id, row) + k * 31.);
  float bit = step(.5, hash(vec2(id, row) + floor(time * (.10 + .4 * a) + a * 30.) * 3.17 + tick(a))); return stutter(a) * digit(bit, vec2(at - id, in_), .10 + .75 * tone, h * .68 * r * R) * (.45 + .85 * a);
}
void main() {
  vec2 px = uv * res, wide = vec2(res.x / res.y, 1.), q = (uv - sun.xy) * wide / sun.z; vec4 L = texture(land, uv); float bare = smoothstep(.35, .65, L.g), t = L.b, tone = L.r, r = length(q), off = (r - 1.) * sun.z * res.y, one = res.y / 1000., g = 1., R = sun.z * res.y;
  feel(uv, res); float lasts = spent();
  float inside = max(bare, step(60., t)) * smoothstep(.8, -.8, off); tone *= 1. - inside;
  vec4 f4 = back * vec4(uv * 2. - 1., 1., 1.); vec3 ray = normalize(f4.xyz / f4.w - eye);
  if (bare < .5) {
    /* the wind's ripples: small, close together, and never quite straight */
    vec2 x = (eye + ray * t).xz; float ph = dot(x, vec2(2.1, 5.2)) * 5.6 + 5. * soft(x * vec2(1.5, .9)) + 2.2 * soft(x * 3.7 + 5.), wave = sin(ph + .7 * sin(ph)); tone *= 1. + .80 * wave * clamp(L.a, 0., 1.) * smoothstep(13., 6., t) * (.45 + .55 * soft(x * .7 + 2.));
    /* the crest that leads to the hand, kept sharp: bright along its edge, black just behind it */
    vec2 d = x - FOOT; float off_ = x.x - spine(d.y), w = .006 + .0011 * t, on = up(.50, .95, length(d)) * up(-.3, .3, d.y) * up(6., 2.5, d.y); tone *= 1. - .62 * on * smoothstep(-w, w, off_) * exp(-max(off_, 0.) * 5.); tone += .42 * on * exp(-pow((off_ + w) / (w * 1.5), 2.)) * (.5 + .7 * soft(x * 5.));
  }
  if (tone > .004) {
    float w = clamp(pow(tone, .8), 0., 1.);
    if (bare < .5) { vec3 p = eye + ray * t; float k = log2(max(t / 5.2, .5)), f = smoothstep(.72, 1., fract(k)); k = floor(k); float p1 = view[1][1] * res.y * .5; g = strewn(p, t, k, w, p1); if (f > 0.) g = mix(g, strewn(p, t, k + 1., w, p1), f); }
    else { float k = log2(max(r, 1.)) * -.62, f = smoothstep(.72, 1., fract(-k)); k = -floor(-k); g = rings(q, max(r, .9), R, k, w); if (f > 0.) g = mix(g, rings(q, max(r, .9), R, k - 1., w), f); }
  }
  float v = tone * mix(.52 * lasts + 1.05 * g, .34 * lasts + 1.22 * g, bare) * mix(.86, .74, bare);
  /* a few stars, far from the sun */
  if (bare > .9 && r > 1.6) { vec2 c = floor(px / (6. * one)), h = vec2(hash(c), hash(c + 9.)), d = (fract(px / (6. * one)) - .2 - .6 * h) * 6.; v += step(.9962, hash(c + 31.)) * (.15 + .5 * h.y) * (.6 + .4 * sin(time * (.6 + h.x) + h.y * 40.)) * exp(-dot(d, d) * 1.6) * smoothstep(1.6, 2.6, r); }
  /* the rim of the sun, drawn sharp */
  if (sun.w > 0.) { float an = atan(q.y, q.x), hot = .70 + .5 * soft(vec2(an * 3. + 5., time * .08)) + 1.6 * exp(-pow((an - .86) / .16, 2.)), rim = (exp(-pow(off / (1.1 * one), 2.)) + .34 * exp(-max(off, 0.) / (5. * one)) * step(0., off) + .16 * exp(-max(off, 0.) / (26. * one)) * step(0., off)) * hot * sun.w; v = max(v, rim * .92 * bare) + rim * .08 * bare; }
  v += glow(uv) * mix(.62, .80, bare) * (1. - .45 * inside) * lasts;
  /* two small moons, lit from the sun's side */
  if (res.x > res.y * 1.15) for (int i = 0; i < 2; i++) { vec2 c = i == 0 ? vec2(-.545, .215) : vec2(-.445, .275), m = (uv - sun.xy) * wide - c * vec2(min(1., res.x / res.y / 1.5), 1.); float M = i == 0 ? .026 : .0095, rad = length(m), aa = 1.2 / res.y; if (rad < M + aa) { vec3 n = vec3(m / M, sqrt(max(0., 1. - rad * rad / M / M))); v = mix(v, sun.w * smoothstep(-.05, .95, dot(n, normalize(vec3(.90, -.34, .25)))) * (.78 + .20 * soft(m / M * 2.6 + 9.) - .10 * soft(m / M * 6. + 3.)) + .012, smoothstep(M + aa, M - aa, rad) * bare); } }
  /* how far off it stands, so a cube at the back goes behind a dune, not over it. Close to the arm the sand steps back a little, because the hand knows better where it goes in */
  vec4 at_ = view * vec4(eye + ray * (t + .04 + .7 * up(1.0, .6, length((eye + ray * t).xz - FOOT))), 1.); float d = t > 60. ? 1. : clamp(at_.z / at_.w * .5 + .5, 0., 1.);
  /* and someone, for scale. man is where their feet are, how tall they look, and how far off they stand */
  if (man.z > 0.) { vec2 m = (uv - man.xy) * wide / man.z; m.x += .035 * sin(time * 1.1 + m.y * 5.) * (1. - m.y); float body = abs(m.x) - (m.y < .78 ? mix(.215, .125, smoothstep(0., .78, m.y)) : .125 * sqrt(max(0., 1. - pow((m.y - .78) / .10, 2.)))), robe = max(body, max(-m.y, m.y - .88)), head = length((m - vec2(.0, .915)) * vec2(1.25, 1.)) - .078, e = min(robe, head), aa = 1. / (res.y * man.z);
    if (e < aa * 2.) { v = mix(v, .012 + .95 * exp(-pow(e / (aa * 1.3), 2.)) * smoothstep(.25, .9, m.y), smoothstep(aa * 2., 0., e)); if (e < 0.) d = min(d, man.w); } }
  vec2 c = (uv - .5) * vec2(1.05, 1.); v *= 1. - .42 * smoothstep(.32, .74, length(c));
  v += (hash(px + fract(time)) - .5) * .008;                                 /* a grain too fine to see, so the dark parts don't show steps */
  /* when a wallpaper opens, the wind takes it all */
  float gone = 1. - show, stay = show > .999 ? 1. : smoothstep(gone * 1.4 - .35, gone * 1.4, .1 + .55 * soft(uv * wide * 7.) + .35 * (1. - uv.x)), a = stay * step(.001, show) * smoothstep(fall.y, fall.x, uv.y);
  gl_FragDepth = a < .5 ? 1. : d; o = vec4(silver(film(max(v, 0.))), 1.) * a;
}`;
/* the snap: digits fly out from the fingertips as a circle, and land as the outline of a window. "from" is the spot and how bright, "into" is the window, "wave" is how far along and how round its corners are */
const FS_SNAP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 res, cell; uniform vec3 wave; uniform vec4 from, into; uniform float time;` + NOISE + TYPE + `
void main() {
  vec2 px = uv * res, id = floor(px / cell), in_ = fract(px / cell); float a = hash(id), b = hash(id + 71.7), e = wave.x, unit_ = cell.y; vec2 half_ = max(e * mix(vec2(length(into.zw) * .7), into.zw, e), vec2(1.)), q = abs((id + .5) * cell - mix(from.xy, into.xy, e)); float least = min(half_.x, half_.y), corner = min(least, mix(least, wave.y, e * e)); q -= half_ - corner;
  float gap = (length(max(q, 0.)) + min(max(q.x, q.y), 0.) - corner) / unit_, wide = mix(5., .75, smoothstep(.45, 1., e)), c = hash(id + floor(time * 14.) * 1.7), edge = exp(-pow(gap / wide, 2.)) * mix(step(.38, c), 1., smoothstep(.8, 1., e));
  float tail = gap < 0. ? exp(gap / mix(5., 11., b)) * step(.62, a) * (1. - .8 * e) : 0., l = clamp((edge + tail * .8) * from.z, 0., 1.), t = floor(time * 20. + b * 9.), left = step(.90, hash(id + 131.)) * step(.45, hash(id * 1.3 + t)) * exp(-abs(gap) / 26.) * smoothstep(0., .25, e) * wave.z; l = max(l, left * (.35 + .65 * a));
  float v = digit(step(.5, hash(id + floor(time * 18. + a * 9.) * 2.3)), in_, .2 + .7 * l, cell.x) * l * 1.3 + .22 * exp(-pow(gap / wide / 1.8, 2.)) * from.z; if (v < .004) discard; o = vec4(vec3(v), min(1., v * 1.1));
}`;
/* digits in the air. Each is a small card that always faces you. Where it is comes from its number and the time, so there's nothing to keep track of */
const VS_DUST = `#version 300 es
uniform mat4 view; uniform vec3 eye; uniform vec4 sun; uniform float time, ground, tallpx, many; uniform vec2 res; uniform vec4 spark; out vec2 q; out float bit, soft_, lum, px;` + NOISE + SAND + ZAP + `
/* where sand still runs off the hand: the fingertips, the little finger, and round the wrist */
const vec3 LIP[5] = vec3[5](vec3(-.40, 1.02, .55), vec3(-.27, .52, .12), vec3(-.17, -.26, .16), vec3(.36, -.16, .12), vec3(.06, -.34, .36));
void main() {
  float i = float(gl_InstanceID), a = hash(vec2(i, 1.)), b = hash(vec2(i, 2.)), c = hash(vec2(i, 3.)), d = hash(vec2(i, 4.)), e = hash(vec2(i, 5.)), close = step(.86, hash(vec2(i, 6.))); vec3 p; float life = fract(d + time * (.010 + .016 * e));
  if (close > .5) p = vec3((a - .5) * 3.4 + .25 * sin(time * .12 + i), eye.y - .75 + life * 1.7, eye.z - 1.9 - 2.4 * b); else { float an = 6.28318 * a + time * (.018 + .05 * b) / (.6 + c), rad = .55 + 5.6 * pow(c, .8); p = vec3(cos(an) * rad, ground + .05 + life * (1.6 + 3.6 * e), sin(an) * rad * .9); }
  float pour = step(many - 200., i), fell = fract(d + time * (.20 + .05 * b)); if (pour > .5) { vec3 lip = LIP[int(a * 4.99)]; float side = c - .5; p = lip + vec3(side * (.03 + .09 * fell), 0., (e - .5) * .08); p.y = mix(lip.y, ground + dune(p.xz), fell * fell); }
  /* when the fingers let go, the sand that was running off them flies apart instead: fast at first, then it hangs, then it falls */
  float hot = 0.; if (pour > .5 && spark.w >= 0.) { float up_ = 2. * c - 1., an = 6.28318 * d; vec3 dir = vec3(sqrt(1. - up_ * up_) * vec2(cos(an), sin(an)), up_).xzy; float gone = 1. - exp(-spark.w * (3.5 + 4. * b)); p = spark.xyz + dir * gone * (.25 + 2.3 * e * e + .5 * a) + vec3(0., .25 * gone - .9 * spark.w * spark.w, .4 * gone); hot = exp(-spark.w * (2.2 + 2.5 * a)); }
  float away = eye.z - p.z, s = pour > .5 ? mix(.013, .024, b) * (hot > 0. ? 1.5 : 1.) : mix(.020, .046, e * e), scale = tallpx / away, out_ = abs(1. / away - 1. / 8.9) * 58. * tallpx / 2400.; px = s * scale; soft_ = out_ / max(px, 1.); float grow = 1. + soft_ * 1.6, turn = (b - .5) * 1.1 + .3 * sin(time * .3 + i);
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); q = (k - .5) * grow * 1.15; vec2 off = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * (q * vec2(1., 1.5)) * s; vec4 g = view * vec4(p + vec3(off, 0.), 1.), mid = view * vec4(p, 1.); gl_Position = g; bit = step(.5, c);
  vec2 at = (mid.xy / mid.w * .5 + .5 - sun.xy) * vec2(res.x / res.y, 1.) / sun.z; float r = length(at); lum = (.22 + .95 * exp(-abs(r - 1.) * 2.2)) * (.5 + .8 * b) * smoothstep(0., .12, life) * smoothstep(1., .75, life) / (1. + 1.5 * soft_ * soft_) * (.75 + .25 * sin(time * (.5 + a) + i)); if (pour > .5) lum = (.30 + .6 * b) * smoothstep(0., .06, fell) * smoothstep(1., .93, fell) * step(.25, soft(vec2(floor(a * 4.99) * 9., time * .30 - fell * .6)));
  feel(mid.xy / mid.w * .5 + .5, res); lum *= stutter(a); if (hot > 0.) { float t = floor(time * 24. + a * 9.); bit = step(.5, hash(vec2(i, t))); lum = 2.6 * hot * step(.32, hash(vec2(t, i * .37))); }
}`;
const FS_DUST = `#version 300 es
precision highp float; in vec2 q; in float bit, soft_, lum, px; uniform float show; out vec4 o;` + TYPE + `
void main() {
  vec2 k = q + .5; float in_ = step(abs(q.x), .5) * step(abs(q.y), .5), d = texture(digits, vec2((bit + clamp(k.x, .01, .99)) * .5, 1. - clamp(k.y, .0, 1.))).r - .5, far_ = length(max(abs(q) - .42, 0.)), wide = .5 / max(px, 1.) + soft_ * .32, ink = smoothstep(-wide, wide, d * .5 + .02 - far_ * .8), blob = exp(-dot(q, q) * 5.5 / (1. + soft_)); float v = mix(ink, blob * .8, smoothstep(.35, 1.3, soft_)) * lum * show; if (v < .003) discard; o = vec4(vec3(.82, .88, 1.) * v, 0.);
}`;
/* a cube: black metal, older than anyone, with something still running inside. Each side has a lens with the wallpaper's sign in it, and round that a plate of digits lights up in waves */
const VS_TILE = `#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; uniform mat4 view; uniform vec3 c, u, v, n; uniform float s; out vec3 P, N, L, O;
void main() { L = pos; O = nor; P = c + (u * pos.x + v * pos.y + n * pos.z) * s; N = u * nor.x + v * nor.y + n * nor.z; gl_Position = view * vec4(P, 1.); }`;
const FS_TILE = `#version 300 es
precision highp float; in vec3 P, N, L, O; uniform vec3 eye; uniform float hot, fade, dim, dark, time; uniform int me; uniform sampler2D marks; uniform vec2 res; out vec4 o;` + LIGHT + NOISE + TYPE + ZAP + `
float cut(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float square(vec2 q, float half_, float round_) { vec2 d = abs(q) - half_ + round_; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - round_; }
/* how deep it's cut here: a frame round the outside, the plate inside it, and a lens in the middle with two steps going down */
float carve(vec2 q, float w) {
  float r = length(q), f = square(q, .70, .16), h = -.075 * cut(w + .012, -.012 - w, f); h -= .030 * cut(.022 + w, .010, abs(square(q, .865, .2)));
  h += .085 * cut(.60 + w, .585, r) - .050 * cut(.535 + w, .52, r) - .10 * cut(.475 + w, .46, r); vec2 c = abs(q); h -= .04 * cut(.016 + w, .006, abs(c.x - c.y)) * step(.80, max(c.x, c.y)); return h;
}
void main() {
  feel(gl_FragCoord.xy / res, res); vec3 m = normalize(N), v_ = normalize(eye - P), a = abs(O); bool z = a.z >= a.x && a.z >= a.y, x_ = !z && a.x >= a.y; vec2 q = z ? vec2(L.x * sign(O.z), L.y) : x_ ? vec2(-L.z * sign(O.x), L.y) : vec2(L.x, -L.z * sign(O.y)); float side = z ? a.z : x_ ? a.x : a.y, w = max(fwidth(q.x), fwidth(q.y));
  float r = length(q), face = smoothstep(.90, .995, side), e = max(.010, w * .7), h0 = carve(q, w), hx = carve(q + vec2(e, 0.), w), hy = carve(q + vec2(0., e), w); vec2 slope = vec2(hx - h0, hy - h0) / e * face;
  /* turn the slope into a real direction, so the cuts catch the same light as the rest */
  vec3 ex = normalize(dFdx(P)), ey = normalize(dFdy(P)); vec2 gx = vec2(dFdx(q.x), dFdy(q.x)), gy = vec2(dFdx(q.y), dFdy(q.y)); vec3 rx = ex * gx.x + ey * gx.y, ry = ex * gy.x + ey * gy.y; rx = normalize(rx - m * dot(rx, m) + 1e-5); ry = normalize(ry - m * dot(ry, m) + 1e-5); vec3 n = normalize(m - (rx * slope.x + ry * slope.y) * .85);
  vec3 re = reflect(-v_, n), to = normalize(vec3(-P.x * .9, .85, -7.)); float nv = max(dot(n, v_), 0.), plate = cut(.0, -.02, square(q, .70, .16)) * cut(.585, .60, r) * face, lens = cut(.47, .455, r) * face, worn = .72 + .5 * soft(L.xy * 7. + L.z * 5. + float(me) * 9.) * soft(L.yz * 19. + 3.);
  float l = studio(re, .20) * .20 * worn + max(studio(re, .05) - .8, 0.) * .30 * worn + max(dot(n, normalize(vec3(-.5, .75, .45))), 0.) * .045 + pow(1. - nv, 4.) * .28;
  l += (2.0 * smoothstep(.02, .75, dot(n, to)) + 1.1 * pow(max(n.y, 0.), 3.)) * (.5 + .5 * worn) * (1. - .8 * plate) * (1. - lens);          /* the sun is behind them */
  l *= 1. - .90 * lens; l *= 1. - .72 * plate;
  /* the plate of digits, lit in waves that start at the lens */
  vec2 cell = vec2(.092, .132), at = q / cell, id = floor(at), in_ = at - id; float h = hash(id + float(me) * 13. + (z ? 0. : 40.)), wave = pow(.5 + .5 * sin(length((id + .5) * cell) * 7. - time * 1.5 + float(me) * 1.7), 5.), on = plate * digit(step(.5, hash(id + floor(time * (.2 + h) + h * 9.) + tick(h))), in_, .5, cell.x / w) * stutter(h);
  l += on * ((.10 + .16 * h) + wave * (.55 + .5 * h) + hot * .75);
  /* the seam of the frame, the ring of the lens, and the sign inside it */
  float seam = exp(-pow(square(q, .865, .2) / (.010 + w * .6), 2.)) * face, ring_ = exp(-pow((r - .497) / (.010 + w * .6), 2.)) * face; l += seam * (.16 + .30 * wave + .9 * hot) + ring_ * (.55 + 1.3 * hot) + .10 * (1. + 2. * hot) * exp(-max(r - .5, 0.) * 9.) * face * (1. - lens);
  vec2 k = q * 1.18 + .5, c = clamp(k, .03, .97); float sign_ = texture(marks, vec2((float(me & 3) + c.x) * .25, (float(me >> 2) + 1. - c.y) * .5)).r * step(max(abs(k.x - .5), abs(k.y - .5)), .47), halo = textureLod(marks, vec2((float(me & 3) + c.x) * .25, (float(me >> 2) + 1. - c.y) * .5), 4.6).r; l += lens * (sign_ * mix(1.5, 2.6, hot) + halo * (.28 + .5 * hot) + .05 * (1. - r * 1.6));
  float far_ = smoothstep(7.4, 12.6, length(eye - P)); l = mix(l * 1.05, l * .52 + .018, far_); l = 1. - exp(-l * 1.55 * (1. - .55 * dim)); o = vec4(mix(vec3(.62, .69, .84), vec3(1.), smoothstep(.02, .55, l)) * l * (1. - dark), 1.) * fade;
}`;

const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const invert = m => { const a = Array.from({ length: 4 }, (_, r) => [...Array.from({ length: 4 }, (_, c) => m[c * 4 + r]), ...Array.from({ length: 4 }, (_, c) => +(r === c))]); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map(v => v / d); for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((v, c) => v - f * a[i][c]); } } const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][c + 4]; return o; };

export const N = 8, GROUND = -1.45, RISE = 1.22, MAN = [.56, 2.0];
/** Where everything is at one moment. No drawing, so the page can also ask it where the cubes and the hand are. */
export function pose({ aspect, turn, sway = 0, nod = 0, zoom = .57, shift = [0, 0], pulls = [], radius = 2.9, size = .205, drift = 0 }) {
  const eye = [sway * 2.2, GROUND + RISE + nod * 1.6, 9.2], f = zoom / Math.tan(.155), near = 3, far = 80;
  const look = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]), lens = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shift[0], -shift[1], -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]), view = mul(lens, look);
  const cy = Math.cos(sway), sy = Math.sin(sway), spin = new Float32Array([cy, 0, -sy, 0, 1, 0, sy, 0, cy]);
  /* the cubes hang in a circle, just off the sand, each turning a little on its own */
  const rn = [0, 1, 0], ru = [1, 0, 0], rv = [0, 0, -1], rc = [-.05, GROUND + size + .22, 0];
  const tiles = Array.from({ length: N }, (_, i) => {
    const a = turn + i / N * 2 * Math.PI, out = add(ru.map(v => v * Math.cos(a)), rv, Math.sin(a)); const yaw = .30 * Math.sin(drift * .22 + i * 2.1), cy_ = Math.cos(yaw), sy_ = Math.sin(yaw); let n = [out[0] * cy_ + out[2] * sy_, 0, out[2] * cy_ - out[0] * sy_], v = rn, c = add(rc, out, radius), s = size; c[1] += .035 * Math.sin(drift * .9 + a * 3);
    const e = pulls[i] ?? 0; if (e > 0) { n = unit(mix(n, unit(sub(eye, c)), e)); v = unit(mix(v, [0, 1, 0], e)); c = add(c, unit(sub(eye, c)), .35 * e); s *= 1 + .06 * e; }
    const u = unit(cross(v, n)); v = cross(n, u);
    const at = p => { const q = [0, 1, 2, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]); return [q[0] / q[3], q[1] / q[3]]; }, m = at(c), hx = at(add(c, u, s)), hy = at(add(c, v, s)), hz = at(add(c, n, s));
    return { i, c, u, v, n, s, pull: e, far: len(sub(eye, c)), x: m[0] * .5 + .5, y: .5 - m[1] * .5, w: Math.hypot(hx[0] - m[0], (hx[1] - m[1]) / aspect) + Math.abs(hz[0] - m[0]), h: Math.hypot((hy[0] - m[0]) * aspect, hy[1] - m[1]) * 1.12, front: c[2] > rc[2] };
  });
  const place = p => [0, 1, 2].map(r => spin[r] * p[0] + spin[3 + r] * p[1] + spin[6 + r] * p[2]), see = p => { const q = [0, 1, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]); return [q[0] / q[2] * .5 + .5, .5 - q[1] / q[2] * .5]; }, touch = place(TOUCH); const clip = p => [0, 1, 2, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]), feet = clip([MAN[0], GROUND, MAN[1]]), hat = clip([MAN[0], GROUND + .205, MAN[1]]), man = [feet[0] / feet[3] * .5 + .5, feet[1] / feet[3] * .5 + .5, (hat[1] / hat[3] - feet[1] / feet[3]) / 2, feet[2] / feet[3] * .5 + .5];
  return { eye, view, man, back: invert(view), turnHand: spin, tiles, touch, spot: see(touch), onScreen: p => see(place(p)), unit: view[5] / (2 * 9.2), rr: radius, front: Math.atan2(rv[2], ru[2]) };
}

/* one cube with its edges and corners worn round. Six numbers a corner: place, then direction */
function cube(round = .17, many = 9) {
  const v = [], x = [];
  for (let f = 0; f < 6; f++) {
    const i0 = v.length / 6, k = f >> 1, s = f & 1 ? -1 : 1;
    for (let i = 0; i <= many; i++) for (let j = 0; j <= many; j++) {
      /* the corners get most of the points. The flat middle needs none */
      const at = n => { const t = n / many * 2 - 1; return Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.9); }, p = [0, 0, 0]; p[k] = s; p[(k + 1) % 3] = at(i) * s; p[(k + 2) % 3] = at(j);
      const core = p.map(c => Math.max(round - 1, Math.min(1 - round, c))), n = unit(sub(p, core)); v.push(...core.map((c, q) => c + n[q] * round), ...n);
    }
    for (let i = 0; i < many; i++) for (let j = 0; j < many; j++) { const a = i0 + i * (many + 1) + j, b = a + many + 1; x.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  return { v: new Float32Array(v), x: new Uint16Array(x) };
}

/** 0 and 1, as pictures of how far each spot is from the edge of the ink: half-way is the edge, and a quarter of a digit's width further it's all the way in or out. */
function type() {
  const W = 128, H = 192, k = 2, c = Object.assign(document.createElement("canvas"), { width: W * 2, height: H }), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.font = `500 ${H * .98}px "JetBrains Mono",ui-monospace,monospace`; g.fillText("0", W / 2, H * .85, W * 1.02); g.fillText("1", W * 1.5, H * .85, W * 1.02);
  const px = g.getImageData(0, 0, W * 2, H).data, out = new Uint8Array(W * 2 / k * (H / k)), far = (inside, i0) => {
    /* the distance to the nearest spot of the other kind: along each column first, then along each row */
    const d = new Float32Array(W * H).fill(1e4), f = new Float32Array(W * H); for (let i = 0; i < W * H; i++) if (px[((i / W | 0) * W * 2 + i % W + i0) * 4 + 3] > 127 !== inside) d[i] = 0;
    for (let x = 0; x < W; x++) { for (let y = 1; y < H; y++) d[y * W + x] = Math.min(d[y * W + x], d[(y - 1) * W + x] + 1); for (let y = H - 2; y >= 0; y--) d[y * W + x] = Math.min(d[y * W + x], d[(y + 1) * W + x] + 1); }
    for (let y = 0; y < H; y += k) for (let x = 0; x < W; x += k) { let b = 1e9; for (let q = Math.max(0, x - 34); q < Math.min(W, x + 35); q++) { const e = d[y * W + q], m = (q - x) ** 2 + e * e; if (m < b) b = m; } f[y * W + x] = Math.sqrt(b); } return f;
  };
  for (let b = 0; b < 2; b++) { const in_ = far(true, b * W), out_ = far(false, b * W); for (let y = 0; y < H; y += k) for (let x = 0; x < W; x += k) { const i = y * W + x, d = (in_[i] - out_[i]) / W; out[y / k * (W * 2 / k) + (x + b * W) / k] = Math.max(0, Math.min(255, Math.round((.5 + d * 2) * 255))); } }
  return { w: W * 2 / k, h: H / k, px: out };
}

export function Ring(canvas, model, names, { alpha = true } = {}) {
  const gl = canvas.getContext("webgl2", { alpha, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl) throw new Error("no webgl2");
  const rich = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float")); if (!rich) throw new Error("no room for the light");          /* every graphics chip that can do the rest can do this */
  const build = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, at: n => at[n] ??= gl.getUniformLocation(p, n) }; };
  const hand = build(VS_HAND, FS_HAND), hills = build(VS_FULL, FS_LAND), back = build(VS_FULL, FS_BACK), tile = build(VS_TILE, FS_TILE), dust = build(VS_DUST, FS_DUST), none = gl.createVertexArray(); let burst_;
  /* the hand: 24 bytes a corner. Its place, how sheltered it is (ready, then snapped), its direction, and the four bones that move it with how much each one pulls */
  const head = new DataView(model), nv = head.getUint32(0, true), ni = head.getUint32(4, true), hv = gl.createVertexArray(); gl.bindVertexArray(hv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(model, 8, nv * 24), gl.STATIC_DRAW);
  for (const i of [0, 1, 2, 3, 4]) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 24, 0); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, true, 24, 6); gl.vertexAttribPointer(1, 3, gl.SHORT, true, 24, 8); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 16); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 24, 20);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(model, 8 + nv * 24, ni * 2), gl.STATIC_DRAW);
  const f = cube(), fv = gl.createVertexArray(); gl.bindVertexArray(fv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, f.v, gl.STATIC_DRAW); for (const [i, at] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, at); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.x, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const tex = (unit_, min) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit_); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const lit = tex(0, gl.LINEAR_MIPMAP_LINEAR), land = tex(1, gl.LINEAR_MIPMAP_LINEAR), fb = gl.createFramebuffer(), fb2 = gl.createFramebuffer(), deep = gl.createRenderbuffer(); tex(2, gl.LINEAR_MIPMAP_LINEAR); tex(3, gl.LINEAR);
  { const Z = 256, c = Object.assign(document.createElement("canvas"), { width: Z * 4, height: Z * 2 }), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = "#fff"; g.lineWidth = 1.7; g.lineCap = g.lineJoin = "round"; names.forEach((n, i) => { g.setTransform(Z / 27, 0, 0, Z / 27, (i & 3) * Z + Z / 18, (i >> 2) * Z + Z / 18); g.stroke(shape(n)); }); gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }
  { const t = type(); gl.activeTexture(gl.TEXTURE3); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, t.w, t.h, 0, gl.RED, gl.UNSIGNED_BYTE, t.px); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
  let W = 0, H = 0, w = 0, h = 0, lw = 0, lh = 0, cw = 7, ch = 10, then = -1;
  /** Size in real pixels, and the size of one digit. */
  this.size = (nw, nh, cellW, cellH) => {
    if (nw === W && nh === H && cellW === cw && cellH === ch && w) return; W = canvas.width = nw; H = canvas.height = nh; cw = cellW; ch = cellH; const some = (most, least, part) => { const y = Math.max(2, Math.round(Math.min(Math.max(least, Math.min(most, H * part)), 4096 * H / W))); return [Math.max(2, Math.min(4096, Math.round(y * W / H))), y]; }; [w, h] = some(420, 260, .34); [lw, lh] = some(600, 320, .52); then = -1;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, land); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, lw, lh, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lit, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep); gl.bindFramebuffer(gl.FRAMEBUFFER, fb2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, land, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  /**
   * Draw one moment.
   * tiles: how much of the cubes is there, and each can have its own "fade" too, or go "dark" and stay solid. hand: what hold() takes. flash: the glint between the fingers.
   * burst: { on: how bright, wave: 0 to 1, into: [middle x, middle y, half width, half height] of the window it becomes, corner, trail: how many stray digits still flicker around it }, in real pixels from the top left.
   * zap: how far the shock of the snap has run, in heights of the window. sparks: seconds since the fingers let go.
   */
  this.draw = (p, { time = 0, lamp = [0, 0], show = 1, tiles = 1, fall = [-1, -2], sun = [.5, .6, .3, 1], hand: grip = {}, flash = 0, burst, zap, sparks = -1 } = {}) => {
    const { eye, view, tiles: all } = p, flat = k => new Float32Array(all.flatMap(t => t[k])), order = [...all].sort((a, b) => b.far - a.far), most = Math.max(...all.map(t => t.pull)), sizes = new Float32Array(all.map(t => t.s));
    const use = q => { gl.useProgram(q.p); for (const [n, u] of [["lit", 0], ["land", 1], ["marks", 2], ["digits", 3]]) gl.uniform1i(q.at(n), u); gl.uniformMatrix4fv(q.at("view"), false, view); gl.uniform3fv(q.at("eye"), eye); gl.uniform2fv(q.at("lamp"), lamp); gl.uniform1f(q.at("time"), time); gl.uniform1f(q.at("ground"), GROUND); gl.uniform1f(q.at("show"), show); gl.uniform2f(q.at("res"), W, H); gl.uniform4fv(q.at("sun"), sun); gl.uniform4f(q.at("zap"), p.spot[0], 1 - p.spot[1], zap ?? 0, zap === undefined ? 0 : 1); };
    const bind = (l, g) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, l); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g); };
    const skin = plain => { use(hand); gl.uniform3fv(hand.at("tc"), flat("c")); gl.uniform1fv(hand.at("ts"), sizes); gl.uniform1f(hand.at("plain"), plain); if (plain === 1) gl.uniform2f(hand.at("res"), w, h); gl.uniformMatrix3fv(hand.at("turn"), false, p.turnHand); gl.uniform1f(hand.at("unit"), 4.5 / 32767); gl.uniformMatrix4fv(hand.at("limb"), false, hold(grip)); gl.uniform1f(hand.at("shut"), Math.min(1, grip.snap ?? 0)); gl.uniform4f(hand.at("spark"), ...p.touch, flash); gl.bindVertexArray(hv); };
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0);
    if (show > .004) {
      /* where the glow comes from */
      bind(null, null); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); skin(1); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
      /* the land is most of the work and hardly moves, so while everything's running it's only done every other time */
      const old = !(time > then && time - then < .05); if (old) { then = time; gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none); gl.bindFramebuffer(gl.FRAMEBUFFER, fb2); gl.viewport(0, 0, lw, lh); use(hills); gl.uniformMatrix4fv(hills.at("back"), false, p.back); gl.uniform1f(hills.at("wide"), W / H); gl.uniform3fv(hills.at("tc"), flat("c")); gl.uniform1fv(hills.at("ts"), sizes); gl.uniform2f(hills.at("man"), MAN[0], MAN[1]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(lit, land); if (old) gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    if (show > .004) {
      gl.depthFunc(gl.ALWAYS); gl.bindVertexArray(none); use(back); gl.uniformMatrix4fv(back.at("back"), false, p.back); gl.uniform1f(back.at("pitch"), cw); gl.uniform2fv(back.at("fall"), fall); gl.uniform4fv(back.at("man"), p.man); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LEQUAL);
      /* first only how far away its skin is, then the skin. That way it can fade out into the sand without its far side showing through */
      skin(2); gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(hand.at("plain"), 0);
      gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (tiles > .004) {
      gl.enable(gl.CULL_FACE); use(tile); gl.bindVertexArray(fv);
      for (const t of order) { const fade = tiles * (t.fade ?? 1); if (fade < .004) continue; for (const k of ["c", "u", "v", "n"]) gl.uniform3fv(tile.at(k), t[k]); gl.uniform1f(tile.at("s"), t.s); gl.uniform1i(tile.at("me"), t.i); gl.uniform1f(tile.at("hot"), Math.max(t.pull, t.heat ?? 0)); gl.uniform1f(tile.at("fade"), fade); gl.uniform1f(tile.at("dark"), t.dark ?? 0); gl.uniform1f(tile.at("dim"), Math.max(0, most - t.pull)); gl.drawElements(gl.TRIANGLES, f.x.length, gl.UNSIGNED_SHORT, 0); }
      gl.disable(gl.CULL_FACE);
    }
    if (show > .004) { const many = W > H * 1.1 ? 470 : 340; gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); use(dust); gl.uniform1f(dust.at("tallpx"), view[5] * H / 2); gl.uniform1f(dust.at("many"), many); gl.uniform4f(dust.at("spark"), ...p.touch, sparks); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many); gl.depthMask(true); }
    if (burst?.on > .003) { burst_ ??= build(VS_FULL, FS_SNAP); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(burst_); gl.uniform2f(burst_.at("cell"), cw * 1.2, ch * 1.2); gl.uniform4f(burst_.at("from"), p.spot[0] * W, (1 - p.spot[1]) * H, burst.on, 0); gl.uniform4f(burst_.at("into"), burst.into[0], H - burst.into[1], burst.into[2], burst.into[3]); gl.uniform3f(burst_.at("wave"), burst.wave, burst.corner, burst.trail ?? 0); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindVertexArray(null); gl.disable(gl.BLEND);
  };
  this.lost = () => gl.isContextLost(); this.gl = gl;
}
