import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { one } from "../lib/db";
import { personal } from "../lib/personal";

test("Desafio pessoal sem parceiro: adesão, dias únicos, limite e correção", async () => {
  delete process.env.DATABASE_URL;
  const { id } = await one(
    sql`insert into athletes(name) values('Teste') returning id`,
  );
  const act = (action: string, d = 16) =>
    personal(action, "ritmo", id, "2026-12-" + d);
  await assert.rejects(act("markGoal"));
  await act("joinGoal");
  assert.equal((await act("markGoal")).count, 1);
  await act("joinGoal");
  await assert.rejects(act("markGoal"));
  assert.equal((await act("markGoal", 17)).count, 2);
  assert.equal((await act("markGoal", 19)).count, 3);
  await assert.rejects(act("markGoal", 20));
  assert.equal((await act("undoGoal", 19)).count, 2);
  await assert.rejects(personal("joinGoal", "invalido", id, "2026-12-16"));
});
