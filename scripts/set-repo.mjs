/** Points security.txt and both policies at the public GitHub repository that takes reports:  npm run set-repo -- owner/repo */
import { readFile, writeFile } from "node:fs/promises";
const m = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]{1,100})$/.exec(process.argv[2] ?? "");
if (!m) { console.error("Use it like this, with your own GitHub name and repository: npm run set-repo -- owner/repo"); process.exit(1); }
if (/^(username|user|owner|your-?(user)?name|your-?account|example|my-?(user)?name)$/i.test(m[1]) || /^(repo|repository|your-?repo|my-?repo)$/i.test(m[2])) {
  console.error(`"${m[0]}" is the example, not a real repository. Nothing was changed.\nSwap in your own. If the repo's page is https://github.com/night-owl/tilde, run: npm run set-repo -- night-owl/tilde`); process.exit(1);
}
for (const f of ["public/.well-known/security.txt", "public/security-policy.txt", "SECURITY.md"]) {
  const at = new URL("../" + f, import.meta.url), text = await readFile(at, "utf8");
  await writeFile(at, text.replace(/github\.com\/[^/\s]+\/[^/\s]+\/security/g, `github.com/${m[1]}/${m[2]}/security`)); console.log("Updated", f);
}
console.log(`\nThat repository has to be public. Now turn on private reports, or the link won't work:\nhttps://github.com/${m[1]}/${m[2]}/settings/security_analysis -> Private vulnerability reporting`);
