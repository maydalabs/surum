import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
const index = readFileSync("out/index.html", "utf8");
for (const key of [
  "/surum/_next/",
  "/surum/surum.mp4",
  "/surum/surum.vtt",
  "Yayın simülatörü",
  "Geri dönüş",
  "/surum/poster.jpg",
])
  if (!index.includes(key)) throw new Error("Eksik çıktı " + key);
for (const f of ["surum.mp4", "surum.vtt", "poster.jpg", "mark.svg"])
  if (!existsSync("out/" + f)) throw new Error(f);
if (index.indexOf("<video") > index.indexOf('id="demo"'))
  throw new Error("Film konumu");
cpSync("out", "docs", { recursive: true });
writeFileSync("docs/.nojekyll", "");
