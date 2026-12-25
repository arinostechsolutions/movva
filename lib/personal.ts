import { sql } from "drizzle-orm";
import { one } from "./db";
import { goals } from "./goals";
import { check } from "./shared";

export async function personal(
  action: string,
  id: unknown,
  athlete: string,
  day: string,
) {
  const goal = goals.find((g) => g.id === id);
  check(goal, "Desafio não encontrado.");
  if (action === "joinGoal") {
    await one(
      sql`insert into personal_challenges(athlete,slug,joined) values(${athlete},${goal.id},${day}::date) on conflict do nothing`,
    );
    return { personal: true };
  }
  const undo = action === "undoGoal";
  check(undo || action === "markGoal", "Ação inválida.");
  const row =
    await one(sql`update personal_challenges set days=case when ${undo} then array_remove(days,${day}::date) else array_append(days,${day}::date) end,
 undone=case when ${undo} then array_append(array_remove(undone,${day}::date),${day}::date) else array_remove(undone,${day}::date) end
 where athlete=${athlete} and slug=${goal.id} and joined<=${day}::date
 and (${undo} or (cardinality(days)<${goal.goal} and not (${day}::date=any(days))))
 returning cardinality(days)::int as count`);
  check(row, "Confira seu progresso antes de registrar novamente.");
  return row;
}
