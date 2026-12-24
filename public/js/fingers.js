/**
 * How the hand moves. 21 bones: the arm, the wrist, four through the palm, then three for each finger, thumb first.
 * A pose is how far each bone turns, in degrees: [bend, sideways, twist], or one number for just the bend.
 * ring.js moves the hand's skin with the answer, so nothing here draws.
 */
const PARENT = [-1, 0, 1, 1, 1, 1, 1, 6, 7, 2, 9, 10, 3, 12, 13, 4, 15, 16, 5, 18, 19];
/* where each bone starts, which way it points, and the two lines it turns around */
const AT = [[-.6301, -2.9111, .3682], [.147, -.1639, .0367], [.0556, .2017, .1521], [.0556, .2017, .1521], [-.0743, .2906, -.0593], [-.0743, .2906, -.0593], [.169, .2407, .3867], [.2051, .4507, .6455], [.1888, .7978, .9411], [.4154, 1.032, .3679], [.4414, 1.3415, .4451], [.4085, 1.6155, .5255], [.2535, 1.0544, .1008], [.2516, 1.4587, .0902], [.2044, 1.7703, .126], [.1497, .9935, -.1237], [.1237, 1.3448, -.1861], [.0572, 1.6382, -.1901], [.0114, .9035, -.3193], [-.0575, 1.165, -.3586], [-.1229, 1.3327, -.3707]];
const ALONG = [[.2703, .9558, -.1153], [-.2319, .9276, .2928], [.3868, .8925, .232], [.2257, .9724, -.0585], [.3026, .9492, -.0869], [.1277, .913, -.3873], [.1075, .6265, .772], [-.0357, .7608, .648], [-.0848, .7921, .6045], [.0813, .9671, .2412], [-.1144, .9533, .2796], [-.1442, .9452, .2931], [-.0047, .9996, -.0262], [-.149, .9824, .1128], [-.1601, .9831, .0889], [-.0726, .982, -.1745], [-.2212, .9751, -.0133], [-.2415, .9683, -.0632], [-.2522, .9569, -.1438], [-.3626, .9295, -.0672], [-.3972, .9145, -.0772]];
const BEND = [[.4941, -.0887, .8648], [.4941, -.0887, .8648], [.4941, -.0887, .8648], [.4941, -.0887, .8648], [.4941, -.0887, .8648], [.4941, -.0887, .8648], [-.9864, .1643, .0041], [-.9991, -.0412, -.0067], [-.995, -.0991, -.0097], [.3665, -.254, .8951], [.3717, -.2199, .9019], [.3712, -.2229, .9014], [.5008, .025, .8652], [.4988, -.0239, .8664], [.5001, .0031, .866], [.6245, .1812, .7597], [.6268, .1527, .7641], [.6223, .2045, .7556], [.7235, .2852, .6287], [.7147, .3236, .6201], [.7057, .3582, .6113]];
const LEAN = [[-.865, .0494, .4993], [-.865, .0494, .4993], [-.865, .0494, .4993], [-.865, .0494, .4993], [-.865, .0494, .4993], [-.865, .0494, .4993], [.1243, .7619, -.6356], [-.0216, .6477, -.7616], [-.0522, .6023, -.7965], [-.9269, -.0156, .3751], [-.9213, -.2071, .3291], [-.9173, -.2388, .3188], [-.8655, .009, .5008], [-.8538, -.1854, .4864], [-.8511, -.1831, .4921], [-.7776, .0538, .6264], [-.7471, -.1607, .645], [-.7446, -.1432, .6519], [-.6426, -.0545, .7642], [-.5981, -.1768, .7817], [-.5867, -.1884, .7876]];

/* thumb on middle finger, ready. Then pressing, then the moment after the snap */
const READY = { 4: 4, 5: 8, 6: [22.2, -31.6, 39.2], 7: 10.7, 8: -1.2, 9: [16, 3, 0], 10: 26, 11: 14, 12: [54.4, .7, 0], 13: 48.1, 14: 26.6, 15: [66, -1, 0], 16: 74, 17: 40, 18: [66, -3, 0], 19: 70, 20: 38 };
const PRESS = { 1: -7, 4: 4, 5: 8, 6: [25.2, -29.6, 39.2], 7: 13.7, 8: -10.2, 9: [10, 3, 0], 10: 34, 11: 14, 12: [57.4, .7, 0], 13: 53.1, 14: 16.6, 15: [71, -1, 0], 16: 74, 17: 40, 18: [71, -3, 0], 19: 70, 20: 38 };
const SNAPPED = { 1: 9, 4: 4, 5: 8, 6: [20, -9, 22], 7: 6, 8: -8, 9: [4, 5, 0], 10: 14, 11: 8, 12: [80, 3, 0], 13: 94, 14: 46, 15: [70, -1, 0], 16: 84, 17: 44, 18: [70, -3, 0], 19: 80, 20: 42 };
/** Where thumb and middle finger touch: the spot everything flies out of. */
export const TOUCH = [-.3207, .9958, .4455];
export const BONES = PARENT.length;

const NONE = [0, 0, 0], full = v => v === undefined ? NONE : typeof v === "number" ? [v, 0, 0] : v;
const ease = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
const poses = [READY, PRESS, SNAPPED].map(p => PARENT.map((_, i) => full(p[i])));

/* 3 by 4 matrices, row by row */
const spin = (axis, deg) => { const long = Math.hypot(...axis), [x, y, z] = axis.map(v => v / long), t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, 0, y * x * k + z * s, c + y * y * k, y * z * k - x * s, 0, z * x * k - y * s, z * y * k + x * s, c + z * z * k, 0]; };
const times = (a, b) => { const o = new Array(12); for (let r = 0; r < 12; r += 4) for (let c = 0; c < 4; c++) o[r + c] = a[r] * b[c] + a[r + 1] * b[4 + c] + a[r + 2] * b[8 + c] + (c === 3 ? a[r + 3] : 0); return o; };

/**
 * The hand at one moment.
 *   press   0 to 1, how hard thumb and finger are squeezed together
 *   snap    0 is ready, 1 is just after. A little over 1 is the recoil
 *   life    an angle that keeps growing, so a still hand never looks frozen. A full turn brings it back to the start
 */
export function hold({ press = 0, snap = 0, life = 0 } = {}) {
  const [a, b, c] = poses, live = { 1: [1.3 * Math.sin(life), .8 * Math.sin(life + 2), 0], 9: [2.2 * Math.sin(life + 1), .8 * Math.sin(2 * life), 0], 10: [2.6 * Math.sin(life + .4), 0, 0], 11: [1.4 * Math.sin(life), 0, 0], 15: [2 * Math.sin(life + 3), 0, 0], 16: [2.4 * Math.sin(life + 2.6), 0, 0], 18: [2.4 * Math.sin(life + 3.6), 0, 0], 19: [2.8 * Math.sin(life + 3.1), 0, 0] }, all = [], out = new Float32Array(BONES * 16);
  for (let i = 0; i < BONES; i++) {
    const l = live[i] ?? NONE, [bend, side, twist] = [0, 1, 2].map(k => { const r = a[i][k] + (b[i][k] - a[i][k]) * press; return r + (c[i][k] - r) * snap + l[k] * (1 - .6 * press); });
    let m = times(times(spin(LEAN[i], side), spin(BEND[i], bend)), spin(ALONG[i], twist)); const p = AT[i]; for (let r = 0; r < 3; r++) m[r * 4 + 3] = p[r] - m[r * 4] * p[0] - m[r * 4 + 1] * p[1] - m[r * 4 + 2] * p[2];
    if (PARENT[i] >= 0) m = times(all[PARENT[i]], m); all.push(m); for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) out[i * 16 + k * 4 + r] = m[r * 4 + k]; out[i * 16 + 15] = 1;
  }
  return out;
}
/** The bones as lines, [from, to, thickness], so the page can tell when the pointer is on the hand. */
export const lines = limbs => { const at = (i, p) => [0, 1, 2].map(r => limbs[i * 16 + r] * p[0] + limbs[i * 16 + 4 + r] * p[1] + limbs[i * 16 + 8 + r] * p[2] + limbs[i * 16 + 12 + r]); return PARENT.flatMap((p, i) => p < 0 ? [] : [[at(p, AT[p]), at(i, AT[i]), i === 1 ? .30 : i < 7 ? .34 : .16]]).concat([8, 11, 14, 17, 20].map(i => [at(i, AT[i]), at(i, AT[i].map((v, k) => v + ALONG[i][k] * .3)), .15])); };

/**
 * One snap, by the clock: squeeze, let go, recoil. "lead" is how long the squeeze takes, in seconds.
 * wave runs from 0 to 1 while the digits fly out, and flash is the glint between the fingers.
 */
export function snapping(t, lead = .17, spread = .62) {
  const s = t - lead, hit = s / .055, after = s - .055, ring = after > 0 ? .11 * Math.exp(-after * 8) * Math.sin(after * 34) : 0;
  return { press: ease(t / lead), snap: hit <= 0 ? 0 : Math.min(1, hit * hit) + ring, wave: Math.min(1, Math.max(0, (s - .03) / spread)), flash: s < .03 ? 0 : Math.exp(-(s - .03) * 7) };
}
