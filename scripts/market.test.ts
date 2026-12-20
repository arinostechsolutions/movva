import test from "node:test";
import assert from "node:assert/strict";
import { extract, rank, formulate } from "./market";
import { decide } from "../lib/office";
import { produce } from "./producer";
import { orlaBrief } from "../lib/orla";
test("Roteiros locais alternam locação e câmera sem misturar público e patrocinador", () => {
  const scenes = [19,20,21,22].map(day => orlaBrief("comunidade", false, "Conheça", "2026-12-" + day));
  assert.equal(new Set(scenes.map(s => s.prompt)).size, 4);
  assert.equal(new Set(scenes.map(s => s.place)).size, 2);
  assert.ok(scenes.every(s => s.shots[2].includes("comunidade") && s.shots[3].endsWith("Conheça")));
  const commercial = orlaBrief("comunidade", true, "Patrocine", "2026-12-19");
  assert.match(commercial.shots[2], /patrocinar/);
  assert.ok(!commercial.prompt.includes("Patrocine"));
});
test("Discovery exclui links inseguros, datas vencidas e repetições", () => {
  const now = Date.parse("2026-12-19");
  const rss = extract(
    "Revista",
    "<rss><channel>" +
      ["https://a.com/", "javascript:alert(1)"]
        .map(
          (link) =>
            "<item><title>Marathon</title><link>" +
            link +
            "</link><pubDate>2026-12-18</pubDate></item>",
        )
        .join("") +
      "</channel></rss>",
    now,
  );
  const yt =
    '<feed><entry><title>5k</title><link href="https://b.com/"/><published>2026-12-17</published></entry></feed>';
  const second = extract("Runna", yt, now);
  assert.equal(extract("Runna", yt, now + 86400000 * 15).length, 0);
  assert.equal(rss.length, 1);
  const signals = [...rss, ...rss, ...second];
  const top = rank(signals, ["https://a.com/"]).scores[0];
  assert.equal(top.sources, 2);
  assert.equal(top.fresh, 1);
  const plan = decide("accounts", {
    accounts: 10,
    ambassadors: 0,
    published: 0,
    leads: 0,
    applications: 0,
    pilots: 0,
    cold: 0,
    radar_queue: 0,
    week: 1,
    previous: 0,
    referred: 0,
    visits: 70,
    opens: 4,
    done: 2,
    complete: true,
    participations: 0,
  });
  assert.ok(formulate(signals, [], plan).copy);
  assert.equal(formulate(rss, [], plan).copy, "");
  assert.equal(
    formulate(signals, [], { ...plan, s: { ...plan.s, complete: false } }).copy,
    "",
  );
});
test("Estúdio produz PNG e MP4", async () => {
  const { image, video, qa } = await produce("comunidade", false);
  assert.ok(image && video, qa.issues.join(", "));
  assert.equal(qa.status, "checked");
  assert.equal(qa.frames, 270);
  assert.equal(Buffer.from(image, "base64").toString("ascii", 1, 4), "PNG");
  assert.equal(Buffer.from(video, "base64").toString("ascii", 4, 8), "ftyp");
});
