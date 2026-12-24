import { sql } from "drizzle-orm";
import { check } from "./shared";
import { q } from "./db";
import { sameDraft, combine } from "../scripts/radar-db";

export async function radarHealth(day: string) {
  const rows = await q(sql`with log as (
 select distinct on(task) task,status,recorded,
 string_agg(nullif(reason,''),' → ') over(partition by task order by id rows between unbounded preceding and unbounded following) reason
 from radar_log where day=${day} order by task,id desc
 ), tasks as (
 select task from log union select task from radar_tasks where (started at time zone 'America/Sao_Paulo')::date =${day}::date
 union select 'alert:'||id||':'||${day}::text from radar_events
 where not sample and city !~ '[(][A-Z]{2}[)]$' and kind<>'Treino' and starts>=${day}::date and starts<${day}::date+7
 and not exists(select 1 from log where task='plan')
 and exists(select 1 from radar_daily_mail where day=${day})
 )
 select t.task,coalesce(e.title,t.task) label,
 case when r.done or l.status='ok' then 'ok' when r.started>now()-interval '20 minutes' then 'running'
 when l.status in ('critical','failed') then l.status else 'missing' end status,
 l.reason from tasks t left join log l using(task) left join radar_tasks r using(task)
 left join radar_events e on t.task='alert:'||e.id||':'||${day}::text
 order by t.task`);
  const done = rows.filter((r) => r.status === "ok").length;
  const issues = rows
    .filter((r) => r.status !== "ok" || r.reason)
    .map((r) => ({
      ...r,
      retry:
        ["missing", "failed", "critical"].includes(r.status) &&
        !["cron", "mail"].includes(r.task),
    }));
  const state = issues.some((r) => r.status === "critical")
    ? "Falha crítica"
    : issues.some((r) => r.status === "running")
      ? "Em execução"
      : issues.some((r) => r.status !== "ok")
        ? "Cobertura parcial"
        : done
          ? "Concluído"
          : "Aguardando execução";
  return { day, state, done, total: rows.length, issues };
}

export async function mergeDrafts(keep: string, archive: string) {
  const rows = await q(
    sql`select id,payload from radar_drafts where id in (${keep},${archive}) and not dismissed and category='Novo evento'`,
  );
  const a = rows.find((r) => r.id === keep)?.payload,
    b = rows.find((r) => r.id === archive)?.payload;
  check(keep !== archive && a && b && sameDraft(a, b), "Confira os rascunhos.");
  const merged = combine(a, b);
  const result = await q(sql`with locked as (
 select id from radar_drafts where not dismissed and ((id=${keep} and payload=${JSON.stringify(a)}::jsonb) or (id=${archive} and payload=${JSON.stringify(b)}::jsonb)) order by id for update)
 update radar_drafts set dismissed=(id=${archive}),payload=case when id=${keep} then ${JSON.stringify(merged)}::jsonb else payload end
 where id in (select id from locked) and (select count(*) from locked)=2 returning id`);
  check(result.length === 2, "Rascunhos alterados. Atualize o painel.");
  return { merged: true };
}
