import { sql } from "drizzle-orm";
import { z } from "zod";
import { q, one } from "./db";
import { check, dateAdd } from "./shared";
import { clockRJ } from "./races";
import { verify, logoUrl } from "./media";

const uuid = z.uuid();
const place = z.string().trim().min(2).max(120);
const time = z.iso.time({ precision: -1 });
const monday = (day: string) =>
  dateAdd(day, -((new Date(day).getUTCDay() + 6) % 7));
const image = (id: string) => (id ? logoUrl(id, true) : "");
const visible = sql`from teams t join ambassadors m on m.athlete=t.owner_id and m.active`;
const limit = 25;
export async function teams(
  action: string,
  b: Record<string, unknown>,
  user?: string,
) {
  const me = user ?? null;
  const now = clockRJ(),
    current = monday(now.slice(0, 10));
  const page = z.number().int().min(0).max(10000).default(0).parse(b.page);
  if (action === "teamList") {
    const search = z.string().trim().max(80).default("").parse(b.search);
    const rows =
      await q(sql`select t.id,t.name,t.city,t.photo,t.cover,t.owner_id=${me} as mine,u.approved
 ${visible} left join team_members u on u.team=t.id and u.athlete=${me}
 where position(lower(${search}) in lower(t.name||' '||t.city))>0
 order by mine desc nulls last,u.approved desc nulls last,t.name,t.id limit 13 offset ${page * 12}`);
    return {
      create:
        !!me &&
        !!(await one(
          sql`select 1 from ambassadors where active and athlete=${me}`,
        )),
      more: rows.length > 12,
      items: rows
        .slice(0, 12)
        .map((t) => ({ ...t, photo: image(t.photo), cover: image(t.cover) })),
    };
  }
  if (action === "teamSave") {
    check(
      me &&
        (await one(
          sql`select 1 from ambassadors where active and athlete=${me}`,
        )),
      "Exclusivo para embaixadores ativos.",
    );
    const { name, city, story } = z
      .object({
        name: place.max(60),
        city: place.max(60),
        story: z.string().trim().min(5).max(900),
      })
      .parse(b);
    const old = b.id
      ? await one(
          sql`select * from teams where id=${uuid.parse(b.id)} and owner_id=${me}`,
        )
      : null;
    check(!b.id || old, "Equipe indisponível.");
    const asset = async (id: unknown) =>
      verify(z.string().parse(id), "amb-" + me, true);
    const media = async (key: string) =>
      b[key] ? asset(b[key]) : b[key] === null ? null : (old?.[key] ?? null);
    const removed = z.array(z.number().int()).default([]).parse(b.removed);
    const kept: string[] = (old?.gallery ?? []).filter(
      (_: string, i: number) => !removed.includes(i),
    );
    const extra = z
      .array(z.string())
      .max(6 - kept.length)
      .default([])
      .parse(b.gallery);
    const gallery = JSON.stringify([
      ...kept,
      ...(await Promise.all(extra.map(asset))),
    ]);
    const photo = await media("photo"),
      cover = await media("cover");
    const saved = old
      ? await one(
          sql`update teams set name=${name},city=${city},story=${story},photo=${photo},cover=${cover},gallery=${gallery}::jsonb where id=${old.id} and owner_id=${me} returning id`,
        )
      : await one(
          sql`insert into teams(owner_id,name,city,story,photo,cover,gallery) values(${me},${name},${city},${story},${photo},${cover},${gallery}::jsonb) returning id`,
        );
    check(saved, "Não foi possível salvar.");
    return saved;
  }
  const id = uuid.parse(b.id);
  const t = await one(
    sql`select t.*,left(md5(t.id::text||u.athlete::text),6) as tag,a.name as leader,u.approved ${visible} join athletes a on a.id=t.owner_id left join team_members u on u.team=t.id and u.athlete=${me} where t.id=${id}`,
  );
  check(t, "Equipe indisponível.");
  const mine = t.owner_id === me;
  if (action === "teamDetail") {
    const delta = z.number().int().min(-520).max(12).default(0).parse(b.offset);
    const week = dateAdd(current, 7 * delta);
    const runs =
      await q(sql`with days as (select r.id,r.weekday,to_char(r.at_time,'HH24:MI') as time,r.place as usual,
 coalesce(d.starts,${week}::date+r.weekday+r.at_time) as start_at,coalesce(d.place,r.place) as place,d.cancelled,
 d.starts is not null and (d.starts<>${week}::date+r.weekday+r.at_time or d.place<>r.place) as changed,r.last_week is not null as ending
 from team_runs r left join team_dates d on d.run=r.id and d.week=${week}
 where r.team=${id} and r.first_week<=${week} and (r.last_week is null or r.last_week>=${week}))
 select days.id,weekday,time,usual,place,cancelled,changed,ending,to_char(start_at,'YYYY-MM-DD"T"HH24:MI') as starts,
 exists(select 1 from team_checkins k where k.run=days.id and k.week=${week} and k.athlete=${me}) as attended
 ${mine ? sql`,(select count(*)::int from team_checkins k where k.run=days.id and k.week=${week}) as total` : sql.empty()}
 from days order by start_at,id`);
    const stats = mine
      ? await one(
          sql`select count(*) filter(where approved)::int as members,count(*) filter(where not approved)::int as pending from team_members where team=${id}`,
        )
      : null;
    const { owner_id, ...info } = t;
    return {
      ...info,
      mine,
      logged: !!me,
      photo: image(t.photo),
      cover: image(t.cover),
      gallery: t.gallery.map(image),
      week,
      runs,
      stats,
    };
  }
  check(me, "Entre na sua conta.");
  if (action === "teamJoin" || action === "teamLeave") {
    check(!mine, "Você já administra esta equipe.");
    if (action === "teamJoin")
      await q(
        sql`insert into team_members(team,athlete) values(${id},${me}) on conflict do nothing`,
      );
    else
      await q(sql`delete from team_members where team=${id} and athlete=${me}`);
    return {};
  }
  const stale = "Atualize a equipe e tente novamente.";
  if (action === "teamCheck") {
    check(mine || t.approved, "Aguarde a aprovação da equipe.");
    const week = z.iso.date().parse(b.week),
      run = uuid.parse(b.run);
    // Freeze the schedule once. Subsequent arrivals only write their own check-in.
    const hit = await one(sql`with candidate as (
      select r.id as run,${week}::date as week,coalesce(d.starts,${week}::date+r.weekday+r.at_time) as starts,
             coalesce(d.place,r.place) as place,coalesce(d.frozen,false) as frozen
      from team_runs r join teams t on t.id=r.team
      left join team_dates d on d.run=r.id and d.week=${week}
      where r.id=${run} and r.team=${id} and r.first_week<=${week} and (r.last_week is null or r.last_week>=${week})
      and extract(isodow from ${week}::date)=1 and not coalesce(d.cancelled,false)
      and (t.owner_id=${me} or exists(select 1 from team_members where team=t.id and athlete=${me} and approved))
    ), eligible_run as (
      select * from candidate where ${now}::timestamp between starts-interval '30 minutes' and starts+interval '3 hours'
    ), locked as (
      insert into team_dates(run,week,starts,place,frozen)
      select run,week,starts,place,true from eligible_run where not frozen
      on conflict(run,week) do update set frozen=true
      where not team_dates.cancelled and team_dates.starts=excluded.starts and team_dates.place=excluded.place
      returning run,week
    )
    insert into team_checkins(run,week,athlete)
    select run,week,${me} from (select run,week from locked union all select run,week from eligible_run where frozen) valid
    on conflict do nothing returning run`);
    check(hit, "Check-in já feito, cancelado ou fora do horário.");
    return {};
  }
  check(mine, "Somente o responsável pela equipe.");
  if (action === "teamPeople") {
    const kind = z.enum(["members", "pending", "attendance"]).parse(b.kind);
    const rows =
      kind === "attendance"
        ? await q(
            sql`select a.name,left(md5(r.team::text||a.id::text),6) as tag,to_char(k.arrived at time zone 'America/Sao_Paulo','HH24:MI') as arrival from team_checkins k join team_runs r on r.id=k.run join athletes a on a.id=k.athlete where r.team=${id} and k.run=${uuid.parse(b.run)} and k.week=${z.iso.date().parse(b.week)} order by k.arrived,k.athlete limit 26 offset ${limit * page}`,
          )
        : await q(
            sql`select a.name,left(md5(u.team::text||a.id::text),6) as tag,u.athlete from team_members u join athletes a on a.id=u.athlete where u.team=${id} and u.approved=${kind === "members"} order by u.requested,u.athlete limit 26 offset ${limit * page}`,
          );
    return { items: rows.slice(0, limit), more: rows.length > limit };
  }
  if (action === "teamDecide") {
    const athlete = uuid.parse(b.athlete);
    const result = z.boolean().parse(b.accept)
      ? await one(
          sql`update team_members set approved=true where athlete=${athlete} and team=${id} and not approved returning team`,
        )
      : await one(
          sql`delete from team_members where athlete=${athlete} and team=${id} and approved=${z.boolean().parse(b.member)} returning team`,
        );
    check(result, stale);
    return {};
  }
  if (action === "teamRun") {
    const day = z.number().int().min(0).max(6).parse(b.weekday),
      hour = time.parse(b.time),
      local = place.parse(b.place);
    const first =
      dateAdd(current, day) + "T" + hour < now ? dateAdd(current, 7) : current;
    await q(
      sql`insert into team_runs(team,weekday,at_time,place,first_week) values(${id},${day},${hour},${local},${first})`,
    );
    return { first };
  }
  const run = uuid.parse(b.run);
  if (action === "teamEnd") {
    check(
      await one(
        sql`update team_runs set last_week=${current} where id=${run} and team=${id} and last_week is null returning id`,
      ),
      stale,
    );
    return {};
  }
  check(action === "teamChange", "Operação inválida.");
  const week = z.iso.date().parse(b.week),
    day = z.iso.date().parse(b.day);
  const start = day + "T" + time.parse(b.time),
    cancel = z.boolean().parse(b.cancelled);
  check(
    monday(day) === week && week >= current && start >= now,
    "Escolha uma data futura na mesma semana.",
  );
  const result =
    await one(sql`insert into team_dates(run,week,starts,place,cancelled)
 select r.id,${week},${start},${place.parse(b.place)},${cancel} from team_runs r
 where r.team=${id} and r.id=${run} and r.first_week<=${week} and (r.last_week is null or r.last_week>=${week})
 and coalesce((select starts from team_dates where run=r.id and week=${week}),${week}::date+r.weekday+r.at_time)>=${now}::timestamp
 on conflict(run,week) do update set starts=excluded.starts,place=excluded.place,cancelled=excluded.cancelled where not team_dates.frozen and team_dates.starts>=${now}::timestamp returning run`);
  check(result, "Corre já iniciado, encerrado ou com presenças registradas.");
  return {};
}
