import { sql } from "drizzle-orm";
import { one, q } from "./db";

type Seat =
  "ops" | "strategy" | "studio" | "growth" | "geo" | "sales" | "research";

// Keep one slot per routine. Observability must never retry a business operation.
export async function observe<T>(seat: Seat, work: () => Promise<T>) {
  const row = await one(sql`insert into office_activity(seat) values(${seat})
    on conflict(seat) do update set run=excluded.run,started=now(),pulse=now(),ended=null,failed=false
    where office_activity.ended is not null or office_activity.pulse<now()-interval '90 seconds'
    returning run`).catch(() => null);
  if (!row) return work();
  const key = sql`seat=${seat} and run=${row.run} and ended is null`;
  const beat = setInterval(() => {
    void q(sql`update office_activity set pulse=now() where ${key}`).catch(
      () => {},
    );
  }, 30000);
  let failed = true;
  try {
    const value = await work();
    failed = false;
    return value;
  } finally {
    clearInterval(beat);
    await q(
      sql`update office_activity set ended=now(),failed=${failed} where ${key}`,
    ).catch(() => console.warn("Escritório sem atualização", seat));
  }
}

export async function activity() {
  // Radar has its own process and already persists running and terminal events.
  return q(sql`select seat,started,ended,case
    when failed then 'error' when ended is not null then 'finished'
    when pulse<now()-interval '90 seconds' then 'stale' else 'running' end as state
    from office_activity
    union all
    (select 'radar',coalesce((select recorded from radar_log where task=l.task and day=l.day
      and status='running' and id<=l.id order by id desc limit 1),l.recorded),
      case when status<>'running' then recorded end,
      case when status='running' and recorded<now()-interval '15 minutes' then 'stale'
        when status='running' then 'running' when status='ok' then 'finished' else 'error' end
      from radar_log l where status in ('running','failed','critical','ok') order by id desc limit 1)`);
}
