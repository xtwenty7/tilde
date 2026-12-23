/**
 * slug, name, blurb, seconds, description for screen readers, and the part of the picture worth showing small:
 * [the middle across, the middle down, how much of the height], each from 0 to 1.
 */
const row = ([slug, name, blurb, seconds, lens, alt]) => Object.freeze({ slug, name, blurb, seconds, lens: Object.freeze(lens), alt });
export const SCENES = Object.freeze([
  ["evergreen", "Evergreen", "A Christmas tree written in the word for love, in 107 languages. You're the star. The cursor is still typing.", 40, [.655, .5, .88], "A turning Christmas tree written in the word for love in 107 languages, with the word you as its star and a cursor typing at its foot"],
  ["night-train", "Night Train", "A late service crosses the viaduct in the snow. It passes once, then leaves you the mountains.", 40, [.52, .43, .8], "A steam train drawn in letters crosses a viaduct in snow"],
  ["one-window", "One Window", "Rain over a sleeping city. One lamp is on, and a cat is watching the street.", 30, [.6, .47, .72], "A rainy city drawn in letters, with one lit window and a cat"],
  ["drift", "Drift", "Jellyfish hanging in dark water. Only one of them is awake.", 40, [.545, .52, .76], "One bright jellyfish among dim ones, drawn in letters"],
  ["lantern-boat", "Lantern Boat", "A small boat, a big moon and a lighthouse going by. Wait for the shooting star.", 60, [.55, .42, .8], "A sailboat with a lantern on a moonlit sea, drawn in letters"],
  ["quicksilver", "Quicksilver", "Liquid metal turning over in space while one small sun circles it.", 30, [.46, .54, .74], "A liquid metal shape drawn in letters, lit by a small sun"],
  ["every-sea", "Every Sea", "A moonlit ocean written in the word for sea, in 97 languages. The moon is a full stop.", 24, [.605, .46, .86], "A moonlit sea whose waves are made of words"],
  ["dead-stare", "Dead Stare", "The moon goes all the way round and he doesn't blink. He's looking at you.", 40, [.65, .43, .74], "A great horned owl drawn in letters stares straight ahead while the moon turns behind it"],
].map(row));
/** What the site opens on. It's only the banner, so it isn't in the list. */
export const HOME = row(["walk", "", "", 0, [.6, .5, .64], "Someone walks past a row of tall lit windows at night, drawn in moving ones and zeros"]);
export const find = slug => SCENES.find(s => s.slug === slug);
