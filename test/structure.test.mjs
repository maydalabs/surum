import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync as read } from "node:fs";
const app = read(new URL("../app/page.tsx", import.meta.url), "utf8");
test("The captioned film precedes the interactive lab", () => {
  const video = app.indexOf("<video");
  assert(video > 0 && video < app.indexOf("<Lab"));
  assert(app.includes('kind="captions"') && app.includes('srcLang="tr"'));
  assert(!/autoPlay|dangerouslySetInnerHTML/.test(app));
  for (const f of ["poster.jpg", "surum.mp4", "surum.vtt"]) {
    assert(app.includes("/surum/" + f));
    assert(read(new URL("../public/" + f, import.meta.url)).length > 0);
  }
});
test("Timed Turkish captions fit the 25-second spot without overlapping", () => {
  const vtt = read(new URL("../public/surum.vtt", import.meta.url), "utf8");
  assert(vtt.startsWith("WEBVTT"));
  let end = 0;
  for (const [, from, to] of vtt.matchAll(
    /00:00:(\d+\.\d+) --> 00:00:(\d+\.\d+)/g,
  )) {
    assert(+from >= end && +from < +to && +to <= 25);
    end = +to;
  }
  assert(end >= 24);
});
