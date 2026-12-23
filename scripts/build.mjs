/** Bundles engine/ into public/js/bits.js. Only needed after changing the engine. */
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
const root = new URL("..", import.meta.url).pathname, licence = await readFile(root + "engine/mp4-muxer.LICENSE", "utf8");
await build({
  entryPoints: [root + "engine/engine.js"], outfile: root + "public/js/bits.js", bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "none", logLevel: "info",
  banner: { js: `/* Tilde picture maker. It all runs in your own browser.\n\nIncludes mp4-muxer: https://github.com/Vanilagy/mp4-muxer\n${licence}\nIncludes part of JetBrains Mono, under the SIL Open Font License 1.1: /fonts/LICENSES.txt */` },
});
