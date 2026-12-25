import {community} from "./community-hub";
import {ranking} from "./ranking";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { q, one } from "./db";
import { check, dateAdd } from "./shared";
import { clockRJ } from "./races";
import { communityKinds } from "./community-types";
import { decent, reportTeam } from "./safety";
import { impactReport } from "./impact";
import { sign, verify, logoUrl, teamImage } from "./media";

const uuid = z.uuid();
const place = z.string().trim().min(2).max(120);
const time = z.iso.time({ precision: -1 });
const monday = (day: string) =>
  dateAdd(day, -((new Date(day).getUTCDay() + 6) % 7));
const image = (id: string) => (id ? logoUrl(id, true) : "");
const visible = sql`from visible_teams t`;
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
  if(action==="teamRankWindows"){
    check(me,"Entre na sua conta.")
    return {windows:await q(sql`select r.team as id,t.name,r.since_at as starts,'ranking' as metric from rank_members r join visible_teams t on t.id=r.team
      where r.athlete=${me} and (t.owner_id=${me} or exists(select from team_members m where m.team=t.id and m.athlete=${me} and approved))`)}
  }
  const directory=sql`coalesce((select tags from community_tags where team=t.id),array[]::text[]) tags,t.access_mode as access,a.name as leader,
    (1+(select count(*)::int from team_members m where m.team=t.id and m.approved and m.athlete<>t.owner_id)) as members,
    exists(select from team_invitations i where i.team=t.id and i.athlete=${me} and i.expires>now()) as invited`;
  if (action === "teamImage") {
    check(me,"Entre na sua conta.");
    return teamImage(z.string().max(22000).regex(/^\/9j\/[A-Za-z0-9+/]+={0,2}$/).parse(b.jpeg),me);
  }
  if (action === "teamList") {
    const search = z.string().trim().max(80).default("").parse(b.search);
    const rows =
      await q(sql`select ${directory},t.id,t.name,t.city,t.kind,t.institution,t.founding,t.photo,t.cover,(t.owner_id=${me} or coalesce(u.manager,false)) as mine,u.approved,
 case when t.owner_id=${me} or coalesce(u.manager,false) then (select count(*)::int from team_members m where m.team=t.id and not m.approved and (t.owner_id=${me} or m.shared_with_managers)) else 0 end as pending
 ${visible} join athletes a on a.id=t.owner_id left join team_members u on u.team=t.id and u.athlete=${me}
 where position(translate(lower(${search}::text),'áàâãäéèêëíìîïóòôõöúùûüçñ','aaaaaeeeeiiiiooooouuuucn') in translate(lower(t.name||' '||t.city||' '||t.institution||' '||t.kind||' '||coalesce((select array_to_string(tags,' ') from community_tags where team=t.id),'')),'áàâãäéèêëíìîïóòôõöúùûüçñ','aaaaaeeeeiiiiooooouuuucn'))>0
 order by invited desc,mine desc nulls last,u.approved desc nulls last,t.name,t.id limit 13 offset ${page * 12}`);
    return {
      create: !!me,
      more: rows.length > 12,
      items: rows
        .slice(0, 12)
        .map((t) => ({ ...t, photo: t.photo ? logoUrl(t.photo) : "", cover: image(t.cover) })),
    };
  }
  if(action==="teamSign"&&!b.id){
    check(me,"Entre na sua conta.");
    return sign("amb-"+me,true)
  }
  if (action === "teamSave") {
    check(me,"Entre na sua conta.");
    const { name, city, story } = z
      .object({
        name: place.max(60),
        city: place.max(60),
        story: z.string().trim().min(5).max(900),
      })
      .parse(b);
    decent(name, story);
    const old = b.id
      ? await one(
          sql`select t.* ${visible} where t.id=${uuid.parse(b.id)} and (t.owner_id=${me} or exists(
            select 1 from team_members where team=t.id and athlete=${me} and approved and manager))`,
        )
      : null;
    check(!b.id || old, "Equipe indisponível.");
    const access = b.access === undefined
      ? (old?.access_mode ?? "approval")
      : z.enum(["public","private"]).parse(b.access);
    if(old && access!==old.access_mode)check(old.owner_id===me,"Só o responsável altera a entrada.");
    const kind = z
      .enum(communityKinds)
      .parse(b.kind ?? old?.kind ?? communityKinds[0]);
    const institution = z
      .string()
      .trim()
      .max(100)
      .parse(b.institution ?? old?.institution ?? "");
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
    const repeated = (e: any) => {
      check((e.cause?.code || e.code) !== "23505", "Você já tem uma comunidade com esse nome.");
      throw e;
    };
    const saved = await (old
      ? one(
          sql`update teams set access_mode=${access},kind=${kind},institution=${institution},name=${name},city=${city},story=${story},photo=${photo},cover=${cover},gallery=${gallery}::jsonb where id=${old.id} and (owner_id=${me} or exists(select 1 from team_members where team=${old.id} and athlete=${me} and approved and manager)) returning id`,
        )
      : one(
          sql`insert into teams(access_mode,owner_id,ambassador_led,kind,institution,name,city,story,photo,cover,gallery) values(${access},${me},exists(select from ambassadors where athlete=${me} and active),${kind},${institution},${name},${city},${story},${photo},${cover},${gallery}::jsonb) returning id`,
        )).catch(repeated);
    check(saved, "Não foi possível salvar.");
    return saved;
  }
  const id = uuid.parse(b.id);
  const t = await one(
    sql`select t.*,left(md5(t.id::text||u.athlete::text),6) as tag,${directory},exists(select from ambassadors x where x.athlete=t.owner_id and x.active) as ambassador,u.approved,u.manager ${visible} join athletes a on a.id=t.owner_id left join team_members u on u.team=t.id and u.athlete=${me} where t.id=${id}`,
  );
  check(t, "Equipe indisponível.");
  const owner = t.owner_id === me;
  const mine = owner || !!(t.manager && t.approved);
  if (action === "teamDetail") {
    const delta = z.number().int().min(-520).max(12).default(0).parse(b.offset);
    const week = dateAdd(current, 7 * delta);
    const restricted=t.access==="private"&&!mine&&!t.approved;
    const runs = restricted ? [] : await q(sql`with days as (select r.id,r.campaign,r.purpose,${mine ? sql`r.outcome,` : sql.empty()}r.weekday,to_char(r.at_time,'HH24:MI') as time,r.place as usual,
 coalesce(d.starts,${week}::date+r.weekday+r.at_time) as start_at,coalesce(d.place,r.place) as place,d.cancelled,
 d.starts is not null and (d.starts<>${week}::date+r.weekday+r.at_time or d.place<>r.place) as changed,r.last_week is not null as ending
 from team_runs r left join team_dates d on d.run=r.id and d.week=${week}
 where r.team=${id} and r.first_week<=${week} and (r.last_week is null or r.last_week>=${week}))
 select days.id,campaign,purpose,${mine ? sql`outcome,` : sql.empty()}weekday,time,usual,place,cancelled,changed,ending,to_char(start_at,'YYYY-MM-DD"T"HH24:MI') as starts,
 start_at>${now}::timestamp as upcoming,
 (select count(*)::int from community_answers a where a.run=days.id and a.week=${week}) as confirmed,
 exists(select from community_answers a where a.run=days.id and a.week=${week} and a.athlete=${me}) as going,
 exists(select 1 from team_checkins k where k.run=days.id and k.week=${week} and k.athlete=${me}) as attended
 ${mine ? sql`,(select count(*)::int from team_checkins k where k.run=days.id and k.week=${week}) as total` : sql.empty()}
 from days order by start_at,id`);
    const stats = mine
      ? await one(
          sql`select count(*) filter(where approved)::int as members,count(*) filter(where not approved)::int as pending,count(*) filter(where not shared_with_managers)::int as hidden from team_members where team=${id}`,
        )
      : null;
    const { owner_id, access_mode, ...info } = t;
    return {
      ...info,
      owner,
      mine,
      logged: !!me,
      photo: t.photo ? logoUrl(t.photo) : "",
      cover: image(t.cover),
      gallery: restricted ? [] : t.gallery.map(image),
      week,
      runs,
      stats,
    };
  }
  check(me, "Entre na sua conta.");
  if(action==="teamReport")return reportTeam(id,me,b);
  if(action.startsWith("teamHub")){
    check(owner||t.approved,"Apenas membros aprovados.");
    return community(action,b,id,me,mine,current,now);
  }
  if(action.startsWith("teamRank")){
    check(owner||t.approved,"Apenas membros aprovados.");
    return ranking(action,b,id,me,owner)
  }
  if(action==="teamInvite"){
    check(mine && t.access==="private","Convite indisponível.");
    const username=z.string().trim().max(45).parse(b.username).replace(/^@/,"").toLowerCase();
    const invited=await one(sql`with locked as (select id,owner_id from teams where id=${id} and access_mode='private' for update)
      insert into team_invitations(team,athlete,expires)
      select l.id,a.id,now()+interval '7 days' from locked l join athletes a on a.username=${username}
      where a.id<>l.owner_id and not exists(select from team_members where team=l.id and athlete=a.id and approved)
      on conflict(team,athlete) do update set expires=excluded.expires returning team`);
    check(invited,"Confira o usuário ou se já participa.");
    return {ok:true};
  }
  if (action === "teamJoin" || action === "teamLeave") {
    check(
      !owner && (!mine || action === "teamLeave"),
      "Você já administra esta comunidade.",
    );
    if (action === "teamJoin") {
      const code=b.code ? uuid.parse(b.code) : null;
      const joined=await one(sql`with locked as (
        select id,access_mode from teams where id=${id} for update
      ), redeemed as (
        delete from community_links where team in (select id from locked where access_mode='private')
        and code=${code} and expires>now() and not exists(select from team_members where team=${id} and athlete=${me} and approved) returning team
      ), invitation as (
        delete from team_invitations where team in (select id from locked) and athlete=${me} and expires>now() returning team
      )
      insert into team_members(team,athlete,approved,shared_with_managers)
        select id,${me},access_mode<>'approval',${b.shareManagement===true} from locked
        where access_mode<>'private' or exists(select from invitation) or exists(select from redeemed)
        on conflict(team,athlete) do update set approved=team_members.approved or excluded.approved
        returning approved`);
      check(joined,"Entrada somente por convite.");
      return {ok:true,approved:joined.approved};
    }
    await q(sql`delete from team_members where team=${id} and athlete=${me}`);
    return {ok:true};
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
    insert into team_checkins(run,week,athlete,shared_with_managers)
    select run,week,${me},exists(select 1 from team_members where team=${id} and athlete=${me} and approved and shared_with_managers) from (select run,week from locked union all select run,week from eligible_run where frozen) valid
    on conflict do nothing returning run`);
    check(hit, "Check-in já feito, cancelado ou fora do horário.");
    return {};
  }
  check(mine, "Apenas administradores desta comunidade.");
  if (action === "teamSign") return sign("amb-" + me, true);
  if (action === "teamImpact") return impactReport(id, b, now);
  if (action === "teamRole") {
    check(owner, "Apenas o responsável pode alterar administradores.");
    const row =
      await one(sql`update team_members set manager=${z.boolean().parse(b.manager)}
      where team=${id} and athlete=${uuid.parse(b.athlete)} and approved returning team`);
    check(row, "Selecione um membro aprovado.");
    return {};
  }
  if (action === "teamCampaign") {
    const day = z.iso.date().parse(b.day),
      first = monday(day),
      hour = time.parse(b.time);
    check(
      day + "T" + hour >= now && first <= dateAdd(current, 84),
      "Escolha um horário futuro nas próximas 12 semanas.",
    );
    const weekday = (new Date(day).getUTCDay() + 6) % 7;
    await q(sql`insert into team_runs(team,weekday,at_time,place,first_week,last_week,campaign,purpose)
      values(${id},${weekday},${hour},${place.parse(b.place)},${first},${first},
        ${place.parse(b.campaign)},${z.string().trim().min(3).max(400).parse(b.purpose)})`);
    return { ok:true,first };
  }
  if (action === "teamOutcome") {
    const run = uuid.parse(b.run);
    const outcome = z.string().trim().min(3).max(500).parse(b.outcome);
    const saved = await one(sql`with actual as (
      insert into team_dates(run,week,starts,place)
      select r.id,r.first_week,coalesce(d.starts,r.first_week+r.weekday+r.at_time),coalesce(d.place,r.place)
      from team_runs r left join team_dates d on d.run=r.id and d.week=r.first_week
      where r.team=${id} and r.id=${run} and r.campaign is not null and not coalesce(d.cancelled,false)
        and coalesce(d.starts,r.first_week+r.weekday+r.at_time)<=${now}::timestamp
      on conflict(run,week) do update set place=team_dates.place where not team_dates.cancelled
        and team_dates.starts<=${now}::timestamp returning run)
      update team_runs set outcome=${outcome} where id in(select run from actual) returning id`);
    check(saved, "Ação indisponível, cancelada ou ainda não iniciada.");
    return {};
  }
  if (action === "teamPeople") {
    const kind = z.enum(["members", "pending", "attendance"]).parse(b.kind);
    const rows =
      kind === "attendance"
        ? await q(
            sql`select a.name,left(md5(r.team::text||a.id::text),6) as tag,to_char(k.arrived at time zone 'America/Sao_Paulo','HH24:MI') as arrival from team_checkins k join team_runs r on r.id=k.run join athletes a on a.id=k.athlete where r.team=${id} and (${owner} or k.shared_with_managers) and k.run=${uuid.parse(b.run)} and k.week=${z.iso.date().parse(b.week)} order by k.arrived,k.athlete limit 26 offset ${limit * page}`,
          )
        : await q(
            sql`select a.name,left(md5(u.team::text||a.id::text),6) as tag,u.manager,u.athlete from team_members u join athletes a on a.id=u.athlete where u.team=${id} and (${owner} or u.shared_with_managers) and u.approved=${kind === "members"} order by u.requested,u.athlete limit 26 offset ${limit * page}`,
          );
    return { items: rows.slice(0, limit), more: rows.length > limit };
  }
  if (action === "teamDecide") {
    const athlete = uuid.parse(b.athlete);
    const result = z.boolean().parse(b.accept)
      ? await one(
          sql`update team_members set approved=true where athlete=${athlete} and team=${id} and not approved and exists(select from teams where id=${id} and access_mode='approval') and (${owner} or shared_with_managers) returning team`,
        )
      : await one(
          sql`delete from team_members where athlete=${athlete} and team=${id} and approved=${z.boolean().parse(b.member)} and not manager and (${owner} or shared_with_managers) returning team`,
        );
    check(result, stale);
    return {};
  }
  if (action === "teamRun") {
    const day = z.number().int().min(0).max(6).parse(b.weekday),
      hour = time.parse(b.time),
      local = place.parse(b.place);
    const purpose=b.purpose===undefined?null:z.string().trim().max(120).parse(b.purpose);
    const first =
      dateAdd(current, day) + "T" + hour < now ? dateAdd(current, 7) : current;
    await q(
      sql`insert into team_runs(team,weekday,at_time,place,first_week,purpose) values(${id},${day},${hour},${local},${first},${purpose})`,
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
