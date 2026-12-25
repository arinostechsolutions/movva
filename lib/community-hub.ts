import { sql } from "drizzle-orm";
import { z } from "zod";
import { q, one } from "./db";
import { check, dateAdd } from "./shared";
import { blockAuthor, blockedBy, decent, reportPost, unblock, visiblePost } from "./safety";

const U = z.uuid();
const tags = z.enum(["Iniciantes","Caminhada","Caminhada e corrida","Corrida de rua","Maratona","Grupo espera por todos","Virtual","Presencial"]);
const localDay = sql`(started at time zone 'America/Sao_Paulo')::date`;

export async function community(action:string,b:Record<string,unknown>,id:string,me:string,admin:boolean,week:string,now:string) {
 const today = now.slice(0,10);
 const ok = {ok:true};
 if(action==="teamHub"){
   const stats = await one(sql`with days as (
    select athlete,${localDay} d, sum(meters) meters from rank_sessions
    where team=${id} group by 1,2
   ), members as (
    select athlete,goal,count(d) filter(where d>=${week})::int n,
    min(d) first_day from rank_members left join days using(athlete) where team=${id} group by 1,2
   ), scores as (
    select athlete,row_number() over(order by least(1,n::numeric/goal) desc,athlete)::int pos from members where n>0
   )
   select (select goal from members where athlete=${me}) goal,
    (select n from members where athlete=${me}) days,
    (select pos from scores where athlete=${me}) position,
    count(*) filter(where n>0)::int active,
    count(*) filter(where first_day>=${week})::int newcomers,
    count(*) filter(where n>=goal)::int achieved,coalesce(sum(least(n,goal)),0)::int "groupDays",coalesce(sum(goal),0)::int "groupGoal",count(*)::int participants,
    (select count(distinct athlete)::int from days where d>=${week}::date-7 and d<${week}) previous,
    (select count(distinct athlete)::int from days where d=${today}) today,
    (select coalesce(sum(meters),0)::float8 from days where d>=${week}) meters,
    (select count(*)::int from team_checkins c join team_runs r on r.id=c.run where r.team=${id} and c.week=${week}) checkins
    from members`);
   const plan=await one(sql`select metric,target,to_char(ends-1,'DD/MM') until,
    (select case p.metric when 'km' then coalesce(sum(meters),0)/1000.0
      when 'days' then count(distinct (athlete,${localDay}))
      when 'people' then count(distinct athlete)
      else count(distinct date_trunc('week',${localDay}::timestamp)) end
     from rank_sessions where team=p.team and ${localDay}>=p.starts and ${localDay}<p.ends)::float8 progress
    from community_plans p where team=${id} and ends>${today}`);
   const posts=await q(sql`select p.id,split_part(a.name,' ',1) author,p.athlete=${me} mine,p.message,p.started is null announcement,
    to_char(p.created at time zone 'America/Sao_Paulo','DD/MM') stamp,count(c.athlete)::int cheers,
    coalesce(bool_or(c.athlete=${me}),false) liked
    from community_posts p join athletes a on a.id=p.athlete left join community_cheers c on c.post=p.id
    where p.team=${id} and ${visiblePost(me)} group by p.id,a.name order by p.created desc limit 25`);
   const recent=await q(sql`select (extract(epoch from s.started)*1000)::bigint::text as stamp,
    to_char(s.started at time zone 'America/Sao_Paulo','DD/MM HH24:MI') label,s.walk,s.meters,s.seconds,p.id as post
    from rank_sessions s left join community_posts p using(team,athlete,started)
    where s.team=${id} and s.athlete=${me} order by s.started desc limit 5`);
   const prefs=await one(sql`select meetings,reactions,ranking from community_settings where team=${id} and athlete=${me}`);
   return {stats:admin?stats:{goal:stats.goal,days:stats.days,active:stats.active,today:stats.today,position:stats.position,groupDays:stats.groupDays,groupGoal:stats.groupGoal,participants:stats.participants},plan,posts,recent,prefs,week,blocked:await blockedBy(me)};
 }
 if(action==="teamHubPrefs"){
   const x=z.object({meetings:z.boolean(),reactions:z.boolean(),ranking:z.boolean()}).parse(b.prefs);
   await q(sql`insert into community_settings(team,athlete,meetings,reactions,ranking) values(${id},${me},${x.meetings},${x.reactions},${x.ranking})
     on conflict(team,athlete) do update set meetings=excluded.meetings,reactions=excluded.reactions,ranking=excluded.ranking`);
   return ok;
 }
 if(action==="teamHubPost"){
   const start=z.number().int().positive().max(4102444800000).parse(b.start);
   const post=await one(sql`insert into community_posts(team,athlete,started,message)
     select team,athlete,started,case when not exists(select from rank_sessions older where older.team=s.team and older.athlete=s.athlete and older.started<s.started) then 'Primeiro treino no ranking · ' when not walk and meters>=5000 and not exists(select from rank_sessions older where older.team=s.team and older.athlete=s.athlete and older.started<s.started and not older.walk and older.meters>=5000) then 'Primeiros 5 km no grupo · ' else '' end || case when walk then 'Caminhou ' else 'Correu ' end ||
       (seconds/60)::text || ' min' || case when meters>0 then ' · ' || replace(round(meters/1000.0,2)::text,'.',',') || ' km' else '' end
     from rank_sessions s where team=${id} and athlete=${me} and started=to_timestamp(${start}::double precision/1000)
     on conflict(team,athlete,started) do update set message=excluded.message returning id`);
   check(post,"Treino não encontrado.");
   return ok;
 }
 if(action==="teamHubReport")return reportPost(id,me,b);
 if(action==="teamHubBlock")return blockAuthor(id,me,b);
 if(action==="teamHubUnblock")return unblock(me,b);
 if(action==="teamHubRemove"){
   const post=U.parse(b.post);
   await q(sql`delete from community_posts where team=${id} and id=${post} and (athlete=${me} or ${admin})`);
   return ok;
 }
 if(action==="teamHubCheer"){
   const post=U.parse(b.post);
   if(z.boolean().parse(b.accept)){
     await q(sql`insert into community_cheers(post,athlete) select id,${me} from community_posts
       where team=${id} and id=${post} and athlete<>${me} on conflict do nothing`);
   }else await q(sql`delete from community_cheers where athlete=${me} and post=${post} and exists(select from community_posts where team=${id} and id=${post})`);
   return ok;
 }
 if(action==="teamHubAttend"){
   const run=U.parse(b.run),w=z.iso.date().parse(b.week),accept=z.boolean().parse(b.accept);
   const valid=await one(sql`select r.id from team_runs r left join team_dates d on d.run=r.id and d.week=${w}
     where r.team=${id} and r.id=${run} and extract(isodow from ${w}::date)=1 and ${w}::date between ${week}::date and ${week}::date+84
     and r.first_week<=${w} and (r.last_week is null or r.last_week>=${w}) and not coalesce(d.cancelled,false)
     and coalesce(d.starts,${w}::date+r.weekday+r.at_time)>${now}::timestamp`);
   check(valid,"Encontro indisponível.");
   if(accept)await q(sql`insert into community_answers(run,week,athlete) values(${run},${w},${me}) on conflict do nothing`);
   else await q(sql`delete from community_answers where run=${run} and week=${w} and athlete=${me}`);
   return ok;
 }
 check(admin,"Apenas administradores.");
 if(action==="teamHubLink"){
   if(b.revoke===true){await q(sql`delete from community_links where team=${id}`);return ok}
   const link=await one(sql`insert into community_links(team,expires)
     select id,now()+interval '7 days' from teams where id=${id} and access_mode='private'
     on conflict(team) do update set code=excluded.code, expires=excluded.expires returning code`);
   check(link,"Comunidade não é privada.");
   return {code:link.code};
 }
 if(action==="teamHubTags"){
   const list=[...new Set(z.array(tags).max(8).parse(b.tags))];
   await q(sql`insert into community_tags(team,tags) values(${id},array[${sql.join(list.map(t=>sql`${t}`),sql`,`)}]::text[])
     on conflict(team) do update set tags=excluded.tags`);
   return ok;
 }
 if(action==="teamHubNotice"){
   const message=z.string().trim().min(2).max(300).parse(b.message);
   decent(message);
   await q(sql`insert into community_posts(team,athlete,message) values(${id},${me},${message})`);
   return ok;
 }
 if(action==="teamHubPlan"){
   if(b.cancelled===true){await q(sql`delete from community_plans where team=${id}`);return ok}
   const metric=z.enum(["km","people","days","weeks"]).parse(b.metric);
   const duration=z.union([z.literal(7),z.literal(28)]).parse(b.days);
   const target=z.number().int().min(1).max(metric==="weeks"?4:100000).parse(b.target);
   const start=metric==="weeks"?week:today;
   const plan=await one(sql`insert into community_plans(team,metric,target,starts,ends)
    values(${id},${metric},${target},${start},${dateAdd(start,metric==="weeks"?28:duration)})
    on conflict(team) do update set metric=excluded.metric,target=excluded.target,starts=excluded.starts,ends=excluded.ends
    where community_plans.ends<=${today} returning team`);
   check(plan,"Encerre o desafio atual primeiro.");
   return ok;
 }
 throw Error("Ação desconhecida");
}
