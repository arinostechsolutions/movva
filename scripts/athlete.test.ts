import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { one, q } from "../lib/db";
import {
  activityWeeks,
  athlete,
  handleOf,
  publicAthlete,
} from "../lib/athlete";
import { dateAdd, today } from "../lib/shared";

const base = {
  name: "Ana",
  bio: "Corro na orla",
  city: "Araruama",
  links: { instagram: "https://www.instagram.com/ana.corre/?hl=pt", tiktok: "" },
  public: false,
  showDays: true,
};
test("Perfil do atleta começa privado e só expõe o que foi liberado", async () => {
  delete process.env.DATABASE_URL;
  const [me, kid] = (
    await q(
      sql`insert into athletes(name,birth_date) values ('Ana','1990-01-01'),('Teen',${dateAdd(today(), -5000)}::date) returning id`,
    )
  ).map((r) => r.id);
  const first = await athlete("athleteMine", {}, me);
  assert.equal(first.public, false);
  assert.equal(first.code, null);
  const day = today();
  assert.deepEqual(await athlete("athleteDays", { days: [day] }, me), {
    ok: false,
  });

  const hidden = await athlete("athleteSave", base, me);
  assert.equal(hidden.showDays, false);
  assert.equal(await publicAthlete(hidden.code), null);

  const open = await athlete("athleteSave", { ...base, public: true }, me);
  assert.equal(open.code, hidden.code);
  await athlete(
    "athleteDays",
    { days: [day, day, dateAdd(day, -3), dateAdd(day, 2), dateAdd(day, -500)] },
    me,
  );
  const seen = await publicAthlete(open.code);
  assert.deepEqual(seen?.days, [dateAdd(day, -3), day]);
  assert.deepEqual(seen?.links, [
    { label: "Instagram", url: "https://www.instagram.com/ana.corre" },
  ]);
  assert.deepEqual(Object.keys(seen!).sort(), [
    "bio",
    "city",
    "days",
    "links",
    "name",
    "photo",
  ]);

  await athlete("athleteSave", { ...base, public: true, showDays: false }, me);
  assert.equal((await publicAthlete(open.code))?.days, null);
  assert.deepEqual(
    (await one(sql`select days::text[] as days from athlete_profiles where athlete=${me}`)).days,
    [],
  );
  await q(sql`update athlete_profiles set blocked=true where athlete=${me}`);
  assert.equal(await publicAthlete(open.code), null);
  assert.equal(await publicAthlete("x"), null);

  await assert.rejects(athlete("athleteSave", { ...base, public: true }, kid));
  await athlete("athleteSave", base, kid);
  await assert.rejects(athlete("athletePhoto", { photo: "<svg>" }, me));
  await assert.rejects(athlete("athleteSave", { ...base, bio: "x".repeat(161) }, me));
});
test("Redes aceitam usuário ou link e recusam outros endereços", () => {
  assert.equal(handleOf("strava", "https://www.strava.com/athletes/12345"), "12345");
  assert.equal(handleOf("youtube", "@ana-corre"), "ana-corre");
  assert.equal(handleOf("instagram", " "), "");
  assert.throws(() => handleOf("instagram", "https://golpe.com/a/b"));
  assert.throws(() => handleOf("tiktok", "javascript:alert(1)"));
});
test("Quadro tem 26 semanas e termina na semana atual", () => {
  const weeks = activityWeeks(["2026-12-21", "2026-12-24"], "2026-12-23");
  assert.equal(weeks.length, 26);
  assert.equal(weeks[25][0].day, "2026-12-21");
  assert.ok(weeks[25][0].done);
  assert.ok(weeks[25][3].future && !weeks[25][3].done);
});
