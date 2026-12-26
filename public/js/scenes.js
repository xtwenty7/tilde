/**
 * slug, name, blurb, seconds, description for screen readers, and the part of the picture worth showing small:
 * [the middle across, the middle down, how much of the height], each from 0 to 1.
 * Then the subject: [its middle across, its top, its bottom]. That's what has to fit when the picture only gets the top half of the window.
 */
const row = ([slug, name, blurb, seconds, lens, alt, subject]) => Object.freeze({ slug, name, blurb, seconds, lens: Object.freeze(lens), alt, subject: Object.freeze(subject) });
export const SCENES = Object.freeze([
  ["tree-run", "Tree Run", "Nobody's driving. The chicken's in the back, the tree's on the roof, and the exhaust is laying eggs.", 12, [.43, .55, .84], "A car with nobody at the wheel carries a chicken in the back, belted in and watching the road, and a Christmas tree on the roof. Eggs pop out of its exhaust and hatch", [.25, .24, .82]],
  ["slow-ride", "Slow Ride", "Wading home across a lake with the moon behind her. She's in no hurry. Neither is the horse.", 15, [.525, .47, .84], "A woman in a cowboy hat rides a white horse through shallow water, in front of an enormous full moon, with their reflection breaking up in the ripples, drawn in ones and zeros", [.5, .09, .78]],
  ["deep-pulse", "Deep Pulse", "A jellyfish in very dark water. Every beat sends a light down her threads and leaves a ring behind her.", 16, [.52, .47, .84], "A glowing jellyfish swims through dark water, trailing threads and rings of light, drawn in ones and zeros", [.55, .26, .86]],
  ["fully-charged", "Fully Charged", "One kite, four bolts of lightning, and a battery the size of a house. All that to charge a phone.", 16, [.555, .535, .8], "Lightning strikes a kite and runs down its string into a giant glass battery, filling it one cell at a time, while somebody sits underneath with their phone plugged in", [.5, .19, .88]],
  ["rich-soil", "Rich Soil", "Money falls out of the sky and into an open grave. You can't take it with you, but it does try.", 20, [.49, .57, .84], "Banknotes drift down past a gravestone and vanish into the open grave, drawn in ones and zeros", [.49, .34, .95]],
  ["look-closer", "Look Closer", "An eye with a staircase going down inside it. Every ripple starts in the middle.", 20, [.47, .37, .72], "An eye with a turning spiral for a pupil sends ripples of light outwards, drawn in ones and zeros", [.46, .06, .52]],
  ["last-light", "Last Light", "A black hole with the light bent the way the maths says. Everything you see here is on its way in.", 20, [.5, .5, .84], "Rings of light made of ones and zeros bend around a black hole", [.5, .16, .82]],
  ["no-stops", "No Stops", "It never stops. It only slows down for long enough to show you who's on it.", 16, [.6, .5, .78], "An endless train rushes past towards a bright point far away, drawn in ones and zeros", [.68, .1, .84]],
].map(row));
export function find(slug) { return SCENES.find(s => s.slug === slug); }
/** What the page shows with no wallpaper open, if it can't draw the hand: Last Light's clip, wider. */
export const HOME = Object.freeze({ ...find("last-light"), slug: "home", lens: Object.freeze([.5, .5, .8]), clip: "last-light", name: "", blurb: "" });
