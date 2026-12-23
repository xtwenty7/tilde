/**
 * Works out the size and SHA-256 of every file people can download, and writes them where the page and visitors can read them.
 *   node scripts/manifest.mjs           write public/js/manifest.js and public/SHA256SUMS.txt
 *   node scripts/manifest.mjs --check   change nothing, fail if a file no longer matches
 */
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const PUBLIC = new URL("../public/", import.meta.url), LIMIT = 25 * 1024 * 1024;   // Workers won't take a file over 25 MiB
export async function measure() {
  const files = {};
  for (const [folder, kind] of [["wallpapers", ".mp4"], ["stills", ".jpg"]])
    for (const f of (await readdir(new URL(folder + "/", PUBLIC))).filter(f => f.endsWith(kind)).sort()) {
      const b = await readFile(new URL(`${folder}/${f}`, PUBLIC)); if (b.length > LIMIT) throw new Error(`${folder}/${f} is over 25 MiB, so Cloudflare won't host it`);
      files[`${folder}/${f}`] = { bytes: b.length, sha256: createHash("sha256").update(b).digest("hex") };
    }
  return files;
}
export const asModule = files => `/** Written by scripts/manifest.mjs. Don't edit by hand: run "npm run manifest" after changing a download. */\nexport const FILES = Object.freeze(${JSON.stringify(files, null, 1)});\n`;
export const asSums = files => Object.entries(files).map(([f, x]) => `${x.sha256}  ${f}\n`).join("");
export const paths = { module: new URL("js/manifest.js", PUBLIC), sums: new URL("SHA256SUMS.txt", PUBLIC) };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = await measure(), want = [[paths.module, asModule(files)], [paths.sums, asSums(files)]];
  if (process.argv.includes("--check")) {
    for (const [at, text] of want) if (await readFile(at, "utf8").catch(() => "") !== text) { console.error(`${fileURLToPath(at)} is out of date. Run: npm run manifest`); process.exit(1); }
    console.log(`${Object.keys(files).length} downloads match their checksums`);
  } else { for (const [at, text] of want) await writeFile(at, text); console.log(`Wrote checksums for ${Object.keys(files).length} downloads`); }
}
