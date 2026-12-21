// Writes lib/changelog.json from the git history (subject "type/title", author date). Run: node scripts/changelog.mjs
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import process from "node:process";
import { URL } from "node:url";

const raw = execFileSync(
  "git",
  ["log", "--no-merges", "--date=short", "--pretty=format:%h%x09%ad%x09%s"],
  {
    encoding: "utf8",
  },
);
const entries = raw
  .split("\n")
  .filter(Boolean)
  .map((line) => {
    const [hash, date, subject] = line.split("\t");
    const m = /^([a-z]+)\/(.+)$/.exec(subject ?? "");
    return { hash, date, type: m ? m[1] : "other", title: m ? m[2] : subject };
  });
writeFileSync(
  new URL("../lib/changelog.json", import.meta.url),
  `${JSON.stringify(entries, null, 2)}\n`,
);
process.stdout.write(`wrote ${entries.length} entries\n`);
