create table if not exists athletes (
 id uuid primary key default gen_random_uuid(), name text not null, whatsapp text unique not null,
 session_hash text unique not null, created_at timestamptz default now()
);
alter table athletes
 alter column whatsapp drop not null,
 alter column session_hash drop not null,
 add column if not exists email text,
 add column if not exists password_hash text,
 add column if not exists mobile_onboarded_at timestamptz,
 add column if not exists prep_ai_v1_at timestamptz,
 add column if not exists full_name text,
 add column if not exists birth_date date,
 add column if not exists gender text,
 add column if not exists activities jsonb not null default '[]'::jsonb;
create unique index if not exists athlete_email on athletes(lower(email));
alter table athletes
 add column if not exists reset_hash text,
 add column if not exists reset_expires timestamptz,
 add column if not exists reset_tries int not null default 0;
create table if not exists athlete_sessions (
 token_hash text primary key,
 athlete uuid not null references athletes(id) on delete cascade,
 expires timestamptz not null default now()+interval '30 days'
);
create index if not exists session_owner on athlete_sessions(athlete);
create table if not exists challenges (
 id uuid primary key default gen_random_uuid(), month date unique not null, title text not null,
 goal int not null check(goal>0)
);
create table if not exists submissions (
 id uuid primary key default gen_random_uuid(), athlete uuid not null references athletes, challenge uuid not null references challenges,
 image text not null unique, hash text not null unique, day date, km numeric(7,3), seconds integer,
 ai jsonb, status text not null default 'processing' check(status in ('processing','pending','approved','rejected')),
 created_at timestamptz default now(),
 check(status <> 'approved' or (km is not null and km>0 and day is not null and seconds is not null and seconds>0))
);
create unique index if not exists one_activity on submissions(athlete,day,km,seconds) where status in ('approved','pending');
create table if not exists radar_events (
 id uuid primary key default gen_random_uuid(), title text not null, city text not null, sport text not null,
 place text not null, starts timestamp not null, kind text not null, details text not null default ''
);
create index if not exists event_time on radar_events(starts);
create table if not exists sponsors (
 id uuid primary key default gen_random_uuid(), name text not null, category text not null, logo text not null,
 master boolean not null default false
);
create unique index if not exists exclusive_category on sponsors(lower(trim(category)));
create unique index if not exists one_master on sponsors(master) where master;
create table if not exists coupons (
 id uuid primary key default gen_random_uuid(), sponsor uuid unique not null references sponsors, benefit text not null, active boolean not null default true
);
create table if not exists coupon_claims (
 id uuid primary key default gen_random_uuid(), coupon uuid not null references coupons, athlete uuid not null references athletes,
 challenge uuid not null references challenges, clicks int not null default 0, code text unique, issued timestamptz, used timestamptz,
 unique(coupon,athlete,challenge)
);
alter table radar_events add column if not exists organizer text not null default '';
create table if not exists event_feedback (
 id uuid primary key default gen_random_uuid(),
 organizer text not null, edition text not null, day date not null,
 url text unique not null, sample int not null check(sample between 3 and 20),
 counts jsonb not null, published_at timestamptz not null default now()
);
create index if not exists feedback_lookup on event_feedback(lower(organizer),day desc);
alter table radar_events
 add column if not exists price integer check(price>=0),
 add column if not exists website text not null default '',
 add column if not exists registration text not null default 'A confirmar',
 add column if not exists opens text,
 add column if not exists closes text,
 add column if not exists ends text,
 add column if not exists checked date,
 add column if not exists sample boolean not null default false;
create table if not exists event_reviews (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references radar_events,
 athlete uuid not null references athletes,
 stars smallint not null check(stars between 1 and 5),
 comment text not null check(char_length(comment) between 10 and 1000),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 unique(event_id,athlete)
);
create table if not exists radar_runs(day date primary key,completed boolean not null default false);
alter table radar_events add column if not exists info jsonb not null default '{}';
create table if not exists radar_imports (batch text primary key, imported_at timestamptz default now());
create table if not exists run_clubs (
 name text not null,city text not null,note text not null,url text not null,
 primary key (city,name)
);
create table if not exists radar_drafts (
 id uuid primary key default gen_random_uuid(), fingerprint text unique not null,
 category text not null, payload jsonb not null, created timestamptz default now(),
 dismissed boolean not null default false
);
create table if not exists radar_tasks (
 task text primary key, started timestamptz default now(), done boolean default false
);
create table if not exists radar_log (
 id bigserial primary key, day date not null, task text not null,
 status text not null, reason text not null default '', recorded timestamptz not null default now()
);
create index if not exists radar_log_daily on radar_log(day, task, id desc);
create table if not exists radar_sources (
 id uuid primary key default gen_random_uuid(),url text unique not null,
 title text not null,found date not null, dismissed boolean not null default false
);
create table if not exists quotas (bucket text primary key, hits int not null, expires timestamptz not null);
-- Transparência e atendimento
alter table athletes add column if not exists terms_version text, add column if not exists accepted_at timestamptz;
alter table event_feedback add column if not exists ai_assisted boolean;
create table if not exists contact_requests (
 id uuid primary key default gen_random_uuid(), email text not null, subject text not null,
 message text not null, created_at timestamptz not null default now(), resolved_at timestamptz
);

-- Desafios patrocinados
alter table challenges alter column goal drop not null;
alter table sponsors add column if not exists bio text not null default '',
 add column if not exists address text not null default '';
create table if not exists partner_access (
 sponsor uuid primary key references sponsors, key_hash text not null unique,
 session_hash text unique, expires timestamptz
);
create table if not exists challenge_slots (
 id uuid primary key default gen_random_uuid(),
 coupon uuid not null references coupons, challenge uuid not null references challenges,
 title text not null, proposal text not null, benefit text not null, banner text not null default '',
 status text not null default 'pending' check(status in ('pending','approved','rejected','paused')),
 unique(coupon,challenge)
);

-- Valores de patrocínio
alter table sponsors add column if not exists fee integer check(fee>=0);
alter table challenge_slots add column if not exists fee integer check(fee>=0);
insert into challenge_slots(coupon,challenge,title,proposal,benefit,status)
select distinct k.coupon,k.challenge,c.title,'Benefício liberado anteriormente.',p.benefit,'paused'
from coupon_claims k join coupons p on p.id=k.coupon join challenges c on c.id=k.challenge
where k.code is not null and c.goal is not null on conflict do nothing;

-- Sorteios de campanhas
alter table challenge_slots add column if not exists giveaway jsonb,
 add column if not exists outcome jsonb;
alter table coupon_claims add column if not exists ticket integer check(ticket between 0 and 99999),
 add column if not exists participant text;
create unique index if not exists unique_campaign_ticket on coupon_claims(coupon,challenge,ticket) where ticket is not null;
create table if not exists weather_cache (
  city text primary key,
  slot bigint not null,
  attempts integer not null,
  period text not null,
  fetched_at timestamptz,
  forecast jsonb
);


create table if not exists personal_challenges (
 athlete uuid not null references athletes(id) on delete cascade,
 slug text not null,
 joined date not null,
 days date[] not null default '{}',
 primary key(athlete,slug)
);

-- Visualizações de provas (tag "Em alta") e WhatsApp nos pedidos de contato
create table if not exists event_views (
 event_id uuid not null references radar_events on delete cascade,
 day date not null,
 views int not null default 0,
 primary key(event_id,day)
);
alter table contact_requests add column if not exists whatsapp text;
-- Pedidos de patrocínio: dados do negócio e preço sugerido pela IA
alter table contact_requests add column if not exists details jsonb,
 add column if not exists quote jsonb;

-- Contadores diários sem identificadores de visitante.
create table if not exists app_metrics (
 day date not null, metric text not null, hits bigint not null default 0,
 primary key(day,metric)
);

-- Jornada no app. O código do aparelho é aleatório e não se liga à conta. Apagado após 90 dias.
create table if not exists journey_events (
 device uuid not null, n int not null, at timestamptz not null, platform text not null, build text not null default '',
 kind text not null, detail text not null default '', ms int,
 primary key(device,n)
);
create index if not exists journey_events_at on journey_events(at);

create table if not exists creative_organic (
 n smallint primary key check(n between 1 and 30),
 campaign text unique not null,
 brief jsonb not null,
 story text not null,
 published boolean not null default false,
 reach integer check(reach>=0),
 visits integer not null default 0,
 signups integer not null default 0,
 returns integer not null default 0
);

-- Partner onboarding stays in the private inbox, never in the public sponsor record.
alter table contact_requests add column if not exists sponsor_id uuid references sponsors,
 add column if not exists invited_at timestamptz,
 add column if not exists paid_from date;
create unique index if not exists partner_origin on contact_requests(sponsor_id);
alter table challenge_slots add column if not exists starts_on date,
 add column if not exists ends_on date,
 add column if not exists trial boolean not null default false;
create unique index if not exists one_founder_trial on challenge_slots(coupon) where trial;

alter table athletes add column if not exists founding_member_at timestamptz;

-- Embaixadores e indicações
create table if not exists ambassadors (
 athlete uuid primary key references athletes on delete cascade,
 code uuid unique not null default gen_random_uuid(),
 active boolean not null default true, published boolean not null default false,
 badge text not null default 'ambassador' check(badge in ('ambassador','founder')),
 info jsonb not null default '{}', visits int not null default 0,
 created_at timestamptz not null default now()
);
alter table athletes add column if not exists referred_by uuid references ambassadors(code) on delete set null;
create index if not exists referral_source on athletes(referred_by) where referred_by is not null;
alter table challenge_slots add column if not exists extras jsonb not null default '{}';
alter table coupon_claims add column if not exists extras jsonb not null default '{}';
create table if not exists ambassador_ideas (
 id uuid primary key default gen_random_uuid(), athlete uuid references ambassadors on delete cascade,
 message text not null, created_at timestamptz not null default now()
);

-- Indicações públicas, independentes das notas de participantes.
create table if not exists ambassador_recommendations (
 event_id uuid not null references radar_events on delete cascade,
 athlete uuid not null references ambassadors on delete cascade,
 sponsored boolean not null default false,
 created_at timestamptz not null default now(),
 primary key(event_id,athlete)
);
create index if not exists ambassador_picks on ambassador_recommendations(athlete,created_at desc);

-- A segunda-feira identifica a semana de origem mesmo quando o corre muda de dia.
create table if not exists teams (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references athletes(id) on delete cascade,
 name text not null, city text not null, story text not null,
 photo text, cover text, gallery jsonb not null default '[]',
 unique(owner_id,name)
);
create index if not exists teams_directory on teams(name,id);
create table if not exists team_members (
 team uuid references teams on delete cascade, athlete uuid references athletes on delete cascade,
 approved boolean not null default false, requested timestamptz not null default now(),
 primary key(team,athlete)
);
create index if not exists team_queue on team_members(team,approved,requested,athlete);
create index if not exists my_teams on team_members(athlete,team);
create table if not exists team_runs (
 id uuid primary key default gen_random_uuid(), team uuid not null references teams on delete cascade,
 weekday int not null check(weekday between 0 and 6), at_time time not null, place text not null,
 first_week date not null, last_week date
);
create index if not exists team_schedule on team_runs(team,last_week);
create table if not exists team_dates (
 run uuid references team_runs on delete cascade, week date not null, starts timestamp not null,
 place text not null, cancelled boolean not null default false, frozen boolean not null default false,
 primary key(run,week)
);
create table if not exists team_checkins (
 run uuid, week date, athlete uuid references athletes on delete cascade,
 arrived timestamptz not null default now(), primary key(run,week,athlete),
 foreign key(run,week) references team_dates on delete cascade
);
create index if not exists team_arrivals on team_checkins(run,week,arrived,athlete);

create table if not exists ambassador_applications (
 id uuid primary key default gen_random_uuid(),
 name text not null, city text not null, instagram text not null, whatsapp text not null,
 email text not null, motivation text not null, created_at timestamptz not null default now(),
 reviewed_at timestamptz, receipt text, attempted_at timestamptz
);
create unique index if not exists ambassador_pending_email on ambassador_applications(email) where reviewed_at is null;
create index if not exists ambassador_inbox on ambassador_applications((reviewed_at is null),created_at desc,id);

alter table ambassador_applications
 add column if not exists invite_hash text,
 add column if not exists invite_expires timestamptz,
 add column if not exists invite_version uuid not null default gen_random_uuid(),
 add column if not exists accepted_at timestamptz,
 add column if not exists declined_at timestamptz;
create unique index if not exists ambassador_invitation on ambassador_applications(invite_hash) where invite_hash is not null;

-- Athlete agenda. A saved event never constitutes registration.
create table if not exists saved_events (
 athlete uuid not null references athletes on delete cascade,
 event_id uuid not null references radar_events on delete cascade,
 baseline jsonb not null,
 primary key(athlete,event_id)
);
create index if not exists saved_event_lookup on saved_events(event_id);
alter table athletes add column if not exists friend_code uuid,
 add column if not exists invited_by uuid references athletes(id) on delete set null;
create unique index if not exists friend_link on athletes(friend_code) where friend_code is not null;
create index if not exists friend_conversions on athletes(invited_by) where invited_by is not null;

-- Buscas de provas pedidas por atletas. A IA só cadastra o que a página confirma.
create table if not exists race_searches (
 id uuid primary key default gen_random_uuid(),
 athlete uuid not null references athletes on delete cascade,
 name text not null, place text not null default '',
 status text not null default 'running' check(status in ('running','found','known','maybe','none','error')),
 step smallint not null default 1,
 event uuid references radar_events on delete set null,
 note jsonb, usd numeric not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists race_searches_day on race_searches(created_at);
create unique index if not exists race_searches_running on race_searches(athlete) where status='running';
-- Atualização de uma prova pela IA. Só uma por vez, e todos na página veem a mesma.
create table if not exists race_lookups (
 id uuid primary key default gen_random_uuid(),
 event uuid not null references radar_events on delete cascade,
 athlete uuid references athletes on delete set null,
 status text not null default 'running' check(status in ('running','done','none','error')),
 step smallint not null default 1, filled jsonb not null default '[]', usd numeric not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists race_lookups_event on race_lookups(event,created_at desc);
create index if not exists race_lookups_day on race_lookups(created_at);
create unique index if not exists race_lookups_running on race_lookups(event) where status='running';

-- One milestone per inviter. Concurrent registrations serialize on this row.
create table if not exists friend_progress (
 athlete uuid primary key references athletes on delete cascade,
 registrations integer not null check(registrations>0),
 earned_at timestamptz,
 spent integer not null default 0 check(spent between 0 and 100),
 check((registrations>=30)=(earned_at is not null))
);
create or replace function register_friend() returns trigger language plpgsql as $$
begin
 insert into friend_progress as f(athlete,registrations) values(new.invited_by,1)
 on conflict(athlete) do update set registrations=f.registrations+1,
 earned_at=case when f.registrations=29 then now() else f.earned_at end;
 return new;
end
$$;
create or replace trigger count_friend after insert on athletes
 for each row when (new.invited_by is not null and new.invited_by<>new.id and new.email is not null)
 execute function register_friend();
-- Quem cria a conta no app informa o convite depois do cadastro.
create or replace trigger count_claimed_friend after update of invited_by on athletes
 for each row when (old.invited_by is null and new.invited_by is not null and new.invited_by<>new.id and new.email is not null)
 execute function register_friend();
insert into friend_progress(athlete,registrations,earned_at)
 select invited_by,count(*)::int,case when count(*)>=30 then now() end
 from athletes where invited_by is not null and invited_by<>id and email is not null
 group by invited_by on conflict(athlete) do nothing;
create or replace view friend_rewards as
 select athlete,registrations,earned_at,expires_at,
 case when expires_at>now() then 100-spent else 0 end as remaining
 from friend_progress cross join lateral (select
 ((earned_at at time zone 'America/Sao_Paulo')+interval '1 month') at time zone 'America/Sao_Paulo' as expires_at) expiry;
create index if not exists attendance_by_member on team_checkins(athlete);
create index if not exists recent_recommendations on ambassador_recommendations(created_at desc);

-- A data de favoritos anteriores é desconhecida.
alter table saved_events add column if not exists saved_at timestamptz;
alter table saved_events alter column saved_at set default now();
create table if not exists radar_daily_mail(day date primary key, snapshot jsonb not null, subject text not null, body text not null, receipt text, sent_at timestamptz);

-- One durable job and delivery record per local day and routine.
create table if not exists growth_jobs (
  day date not null,
  kind text not null check (kind in ('Pesquisa','Resultados','Revisão semanal')),
  attempts integer not null default 0,
  retry_at timestamptz not null default now(),
  payload jsonb,
  sent_at timestamptz,
  synced_at timestamptz,
  primary key(day,kind)
);

-- MOVVA Connect. Monetary values in cents, rates in basis points.
create table if not exists connect_members (
 athlete uuid primary key references athletes(id), code uuid unique not null default gen_random_uuid(),
 active boolean not null default true, rate int not null check(rate between 1 and 10000),
 months int not null check(months between 1 and 120)
);
create table if not exists connect_referrals (
 id uuid primary key default gen_random_uuid(), athlete uuid not null references connect_members,
 company text not null, city text not null, manual boolean not null default false, request_id uuid unique references contact_requests,
 sponsor_id uuid unique references sponsors, rejected boolean not null default false,
 rate int not null check(rate between 1 and 10000), months int not null check(months between 1 and 120),
 created_at timestamptz not null default now(), check(not rejected or sponsor_id is null)
);
create unique index if not exists connect_business on connect_referrals(athlete,lower(company),lower(city)) where not rejected;
create table if not exists connect_receipts (
 id uuid primary key default gen_random_uuid(), referral uuid not null references connect_referrals,
 period date not null check(extract(day from period)=1), installment int not null check(installment>0),
 amount int not null check(amount>0), commission int not null check(commission>0 and commission<=amount),
 recorded_at timestamptz not null default now(), settled_at timestamptz,
 unique(referral,period), unique(referral,installment)
);

-- Nonexclusive community offers remain independent of paid category slots.
create table if not exists community_offers (
 id uuid primary key default gen_random_uuid(), request_id uuid not null references contact_requests,
 store text not null, city text not null, benefit text not null, until date not null,
 active boolean not null default true
);
create unique index if not exists one_community_offer on community_offers(request_id) where active;
create unique index if not exists community_store on community_offers(lower(store),lower(city)) where active;
create table if not exists community_uses (
 offer uuid references community_offers, athlete uuid references athletes, used timestamptz not null default now(),
 primary key(offer,athlete)
);
create index if not exists community_use_time on community_uses(used);

-- Anthropic usage per Radar response. No prompt, content or contact data.
create table if not exists radar_usage (
 response_id text primary key, day date not null, task text not null,
 input_tokens int not null, output_tokens int not null, searches int not null,
 cache_write int not null, cache_read int not null, micro_usd bigint not null
);
create index if not exists radar_usage_day on radar_usage(day);

-- MOVVA Comunidades: a mesma equipe mantém histórico, links e membros.
alter table teams
 add column if not exists kind text not null default 'Equipe de corrida',
 add column if not exists institution text not null default '',
 add column if not exists founding boolean not null default false;
alter table team_members add column if not exists manager boolean not null default false check(not manager or approved);
alter table team_runs
 add column if not exists campaign text,
 add column if not exists purpose text,
 add column if not exists outcome text;
create index if not exists community_dates on team_dates(run,starts) where not cancelled;
-- Prior memberships and check-ins remain visible by name only to the owner.
alter table team_members add column if not exists shared_with_managers boolean not null default false;
alter table team_checkins add column if not exists shared_with_managers boolean not null default false;

-- One decision per new account. No event, prize or team details are copied.
create table if not exists first_steps (
 athlete uuid primary key references athletes on delete cascade,
 registered_at timestamptz not null default now(),
 shown_at timestamptz,
 choice text check(choice in ('race','challenge','community','skip')),
 chosen_at timestamptz,
 requested_at timestamptz,
 completed_at timestamptz
);
create index if not exists first_steps_period on first_steps(registered_at);

create or replace function movva_first_step() returns trigger language plpgsql as $$
begin
 if tg_table_name='saved_events' then
   if not exists(select 1 from radar_events where id=new.event_id and kind='Prova' and sport='Corrida') then
     return new;
   end if;
 end if;
 if tg_table_name='team_members' then
   -- A request within the window can be approved later. Ignore older requests.
   update first_steps set requested_at=coalesce(requested_at,new.requested),
     completed_at=case when new.approved then now() end
   where athlete=new.athlete and choice='community' and completed_at is null
     and new.requested>=chosen_at and new.requested<chosen_at+interval '7 days';
 else
   update first_steps set completed_at=now()
   where athlete=new.athlete and choice=tg_argv[0] and completed_at is null
     and now()>=chosen_at and now()<chosen_at+interval '7 days';
 end if;
 return new;
end $$;
create or replace trigger first_saved after insert on saved_events
 for each row execute function movva_first_step('race');
alter table personal_challenges add column if not exists undone date[] not null default '{}';
create or replace trigger first_personal after insert on personal_challenges
 for each row execute function movva_first_step('challenge');
create or replace trigger first_sponsored after insert on coupon_claims
 for each row when (new.issued is not null) execute function movva_first_step('challenge');
create or replace trigger first_membership after insert or update of approved on team_members
 for each row execute function movva_first_step('community');

create table if not exists office_policy(
 id int primary key check(id=1), revision int not null default 1,
 focus text not null default 'accounts' check(focus in ('accounts','activation','partners')),
 paused boolean not null default false
);
insert into office_policy(id) values(1) on conflict do nothing;
create table if not exists office_rounds(
 slot bigint not null, revision int not null, created_at timestamptz not null default now(),
 plan jsonb not null, primary key(slot,revision)
);

create table if not exists market_reports(
 day date not null,revision int not null,report jsonb not null,
 created timestamptz not null default now(),ready boolean not null,
 attempts int not null default 1,image text,video text,
 primary key(day,revision)
);

alter table office_policy add column if not exists headquarters jsonb not null default '{"lat":-22.87,"lng":-42.34}';
create table if not exists territory_points(
 id text primary key, point jsonb unique,stage text not null default 'Identificado'
);

alter table office_policy add column if not exists atlas_check timestamptz;
create table if not exists territory_tiles(cell text primary key,points jsonb not null,checked timestamptz not null default now());

alter table office_policy add column if not exists visit_check timestamptz;
create table if not exists territory_visits(
 id text primary key, report jsonb not null, visited timestamptz not null default now(),
 attempted timestamptz not null default now()
);

-- MOVVA OS: projected internal work only. Never store raw webhook bodies.
create table if not exists os_events (
  id text primary key, task jsonb not null, created timestamptz not null default now(),
  attempts int not null default 0, retry_at timestamptz not null default now(),
  synced_at timestamptz, alerted_at timestamptz, page_id text, failure text
);
create index if not exists os_pending on os_events(retry_at) where synced_at is null;
create table if not exists os_control (
  id int primary key check(id=1), refresh_at timestamptz not null default now(),
  priorities jsonb not null default '[]', last_read timestamptz
);
insert into os_control(id) values(1) on conflict do nothing;

create table if not exists office_activity (
  seat text primary key, run uuid not null default gen_random_uuid(),
  started timestamptz not null default now(), pulse timestamptz not null default now(),
  ended timestamptz, failed boolean not null default false
);

create table if not exists mobile_challenges (
 nonce_hash text primary key, provider text not null,
 expires timestamptz not null default now()+interval '10 minutes'
);
create table if not exists mobile_identities (
 provider text not null, subject text not null, athlete uuid not null references athletes(id) on delete cascade,
 primary key(provider,subject), unique(provider,athlete)
);

-- Batalhas. Convites privados e autorização de patrocínio são independentes.
create table if not exists battles (
 id uuid primary key default gen_random_uuid(),
 creator uuid not null references athletes on delete cascade,
 home uuid references teams on delete cascade, away uuid references teams on delete cascade,
 title text not null, days int not null check(days in (3,7,14)),
 invite text unique default replace(gen_random_uuid()::text,'-',''),
 support text unique, slot uuid references challenge_slots on delete set null,
 created timestamptz not null default now(), starts timestamptz, ends timestamptz,
 cancelled boolean not null default false,
 check((home is null and away is null) or (home is not null and away is not null and home<>away))
);
create index if not exists battles_away on battles(away);
create index if not exists battles_home on battles(home);
create table if not exists battle_members (
 battle uuid references battles on delete cascade, athlete uuid references athletes on delete cascade,
 side int not null check(side in (1,2)), runs jsonb not null default '[]',
 primary key(battle,athlete)
);
alter table battles add column if not exists metric text not null default 'distance' check(metric in ('distance','days'));
alter table battle_members add column if not exists active_days date[] not null default '{}';
alter table challenge_slots add column if not exists walk_goal boolean not null default false;
create table if not exists walk_entries (
 slot uuid references challenge_slots on delete cascade, athlete uuid references athletes on delete cascade,
 joined timestamptz not null default now(), days date[] not null default '{}', primary key(athlete,slot)
);
create index if not exists battles_athlete on battle_members(athlete,battle);

-- Acesso mensal do coach. Os recibos não contêm conversa nem dados de saúde.
create table if not exists coach_months (
 athlete uuid references athletes on delete cascade,
 period date not null,
 enabled boolean not null default true,
 credits integer not null default 100 check(credits between 0 and 500),
 used integer not null default 0 check(used>=0),
 input_tokens bigint not null default 0,
 output_tokens bigint not null default 0,
 usd numeric(16,9) not null default 0,
 brl numeric(16,9) not null default 0,
 receipts jsonb not null default '{}',
 updated_at timestamptz not null default now(),
 primary key(athlete,period)
);
create index if not exists coach_months_spend on coach_months(period,brl desc,athlete);
alter table coach_months add column if not exists gift_used int not null default 0 check(gift_used between 0 and used);
-- Serialize bonus debits across month boundaries. Refund even after expiry.
create or replace function debit_friend_reward() returns trigger language plpgsql as $$
declare delta int := new.gift_used-old.gift_used;
begin
 update friend_progress set spent=spent+delta
 where athlete=new.athlete and spent+delta between 0 and 100 and
 (delta<0 or ((earned_at at time zone 'America/Sao_Paulo')+interval '1 month') at time zone 'America/Sao_Paulo'>now());
 if not found then return null; end if;
 return new;
end
$$;
create or replace trigger coach_gift before update of gift_used on coach_months
 for each row when (new.gift_used<>old.gift_used) execute function debit_friend_reward();

-- A comunidade pertence à conta. Não promove o criador a embaixador.
do $$
begin
 if exists(select from pg_constraint where conrelid='teams'::regclass and conname='teams_owner_id_fkey' and confrelid='ambassadors'::regclass) then
  alter table teams drop constraint teams_owner_id_fkey,
    add constraint teams_owner_id_fkey foreign key(owner_id) references athletes(id) on delete cascade;
 end if;
end $$;
alter table teams add column if not exists ranking text not null default 'commitment';
alter table teams add column if not exists ambassador_led boolean not null default true;
alter table teams alter column ambassador_led set default false;
alter table athletes add column if not exists username text;
create unique index if not exists athletes_username on athletes(username);
create or replace function movva_username() returns trigger language plpgsql as $$
declare
 base text;
 digits int := 3;
begin
 if tg_op='UPDATE' and old.username is not null then
  new.username := old.username;
  return new;
 end if;
 base := trim(both '_' from left(regexp_replace(translate(lower(coalesce(nullif(trim(new.full_name),''),new.name)),
  'áàâãäéèêëíìîïóòôõöúùûüçñ','aaaaaeeeeiiiiooooouuuucn'),'[^a-z0-9]+','_','g'),32));
 if base='' then base := 'atleta'; end if;
 perform pg_advisory_xact_lock(hashtext(base));
 loop
  new.username := base||'_'||lpad(floor(random()*power(10,digits))::bigint::text,digits,'0');
  exit when not exists(select from athletes where username=new.username);
  digits := least(10,digits+1);
 end loop;
 return new;
end $$;
create or replace trigger assign_username before insert or update of username on athletes
 for each row execute function movva_username();
update athletes set username=null where username is null;
alter table athletes alter column username set not null;
alter table athletes add column if not exists uf text, add column if not exists home_city text check(char_length(home_city)<=60);
create index if not exists athletes_city on athletes(uf,home_city) where home_city is not null;
-- Buscas de provas por IA liberadas por dia. Nulo segue o limite comum. A conta é indicada pelo resumo do usuário.
alter table athletes add column if not exists race_searches_daily integer check(race_searches_daily between 1 and 40);
update athletes set race_searches_daily=40 where race_searches_daily is null
 and encode(sha256(convert_to(username,'UTF8')),'hex')='541c1cd10e72338d6384cb185745741fa0872423f6dcfa6b7b38d4efe282c7eb';

alter table teams add column if not exists access_mode text not null default 'approval'
 check(access_mode in ('approval','public','private'));
create table if not exists team_invitations(
 team uuid references teams on delete cascade,
 athlete uuid references athletes on delete cascade,
 expires timestamptz not null,
 primary key(team,athlete)
);
create or replace function reset_team_invites() returns trigger language plpgsql as $$
begin
 if old.access_mode<>new.access_mode then
  delete from team_invitations where team=new.id;
  if new.access_mode='private' then delete from team_members where team=new.id and not approved; end if;
 end if;
 return new;
end $$;
create or replace trigger team_access_change after update of access_mode on teams
 for each row execute function reset_team_invites();

create or replace view visible_teams as select t.* from teams t
 where not t.ambassador_led or exists(select from ambassadors a where a.athlete=t.owner_id and a.active);
create table if not exists rank_members (
 team uuid references teams on delete cascade, athlete uuid references athletes on delete cascade,
 occupied tstzmultirange not null default '{}',
 since_at timestamptz not null default now(), goal smallint not null check(goal between 1 and 7),
 primary key(team,athlete)
);
create index if not exists rank_owner on rank_members(athlete,team);
create table if not exists rank_sessions (
 team uuid not null, athlete uuid not null, started timestamptz not null, ended timestamptz not null,
 meters integer not null, walk boolean not null, seconds int not null,
 primary key(team,athlete,started),
 foreign key(team,athlete) references rank_members on delete cascade
);
create or replace function exit_ranking() returns trigger language plpgsql as $$
begin
 -- Quem herda a comunidade deixa a lista de membros, mas continua nela.
 if exists(select from teams where id=old.team and owner_id=old.athlete) then return old; end if;
 delete from rank_members where team=old.team and athlete=old.athlete;
 return old;
end $$;
drop trigger if exists leave_ranking on team_members;
create trigger leave_ranking after delete on team_members for each row execute function exit_ranking();

-- Perfil do atleta. Começa privado. Dias ativos só com opção ligada: apenas a data.
-- Plano e treinos registrados na MOVVA, para trocar de aparelho sem perder. Sem dados do Apple Saude, rota ou medidas.
create table if not exists athlete_training (
 athlete uuid primary key references athletes on delete cascade,
 off boolean not null default false, agreed timestamptz, rev integer not null default 1,
 profile jsonb, profile_at bigint not null default 0,
 earned jsonb not null default '{}', runs jsonb not null default '[]', gone text[] not null default '{}',
 updated timestamptz not null default now()
);
create table if not exists athlete_profiles (
 athlete uuid primary key references athletes on delete cascade,
 code uuid unique not null default gen_random_uuid(),
 public boolean not null default false,
 show_days boolean not null default false,
 blocked boolean not null default false,
 bio text not null default '', city text not null default '',
 links jsonb not null default '{}', photo text,
 days date[] not null default '{}',
 updated_at timestamptz not null default now()
);

-- Member-only community activity. Public team profiles never contain invitation codes.
create table if not exists community_links (
 team uuid primary key references teams on delete cascade,
 code uuid not null default gen_random_uuid(), expires timestamptz not null
);
create table if not exists community_plans (
 team uuid primary key references teams on delete cascade,
 metric text not null check(metric in ('km','days','people','weeks')),
 target int not null check(target between 1 and 100000),
 starts date not null, ends date not null, check(ends>starts)
);
create table if not exists community_answers (
 run uuid references team_runs on delete cascade, week date not null,
 athlete uuid references athletes on delete cascade, primary key(run,week,athlete)
);
create index if not exists community_answers_member on community_answers(athlete);
create table if not exists community_posts (
 id uuid primary key default gen_random_uuid(), team uuid not null references teams on delete cascade,
 athlete uuid not null references athletes on delete cascade, created timestamptz default now() not null,
 message text not null, started timestamptz,
 unique(team,athlete,started),
 foreign key(team,athlete,started) references rank_sessions on delete cascade
);
create index if not exists community_timeline on community_posts(team,created desc);
create table if not exists community_cheers (
 post uuid references community_posts on delete cascade, athlete uuid references athletes on delete cascade,
 created timestamptz not null default now(), primary key(post,athlete)
);
create table if not exists community_settings (
 team uuid references teams on delete cascade, athlete uuid references athletes on delete cascade,
 meetings boolean not null, reactions boolean not null, ranking boolean not null,
 primary key(team,athlete)
);
create table if not exists community_tags (
 team uuid primary key references teams on delete cascade, tags text[] not null
);
create or replace function clear_community_member() returns trigger language plpgsql as $$
begin
 if exists(select from teams where id=old.team and owner_id=old.athlete) then return old; end if;
 delete from community_settings where team=old.team and athlete=old.athlete;
 delete from community_answers a using team_runs r where a.run=r.id and r.team=old.team and a.athlete=old.athlete;
 delete from community_cheers c using community_posts p where c.post=p.id and p.team=old.team and c.athlete=old.athlete;
 delete from community_posts where team=old.team and athlete=old.athlete;
 delete from community_links where team=old.team and old.manager;
 return old;
end $$;
create or replace trigger clear_community_member after delete on team_members for each row execute function clear_community_member();
create or replace function clear_community_link() returns trigger language plpgsql as $$
begin
 delete from community_links where team=new.id;
 return new;
end $$;
create or replace trigger clear_community_link after update of access_mode on teams
 for each row when (old.access_mode is distinct from new.access_mode) execute function clear_community_link();

-- Exclusão de conta. Uma transação só. Devolve as imagens que devem sair do Cloudinary.
-- Segurança das comunidades: denúncias e bloqueios entre pessoas.
create table if not exists content_reports (
 post uuid not null references community_posts on delete cascade, reporter uuid not null references athletes on delete cascade,
 reason text not null, created timestamptz not null default now(), primary key(post,reporter)
);
create table if not exists athlete_blocks (
 athlete uuid not null references athletes on delete cascade, blocked uuid not null references athletes on delete cascade,
 created timestamptz not null default now(), primary key(athlete,blocked), check(athlete<>blocked)
);
alter table contact_requests add column if not exists report_post uuid;
alter table mobile_identities add column if not exists access text;

create or replace function delete_athlete(me uuid) returns jsonb language plpgsql as $$
declare
 media jsonb;
 item record;
 heir uuid;
begin
 perform 1 from athletes where id=me for update;
 -- A comunidade continua com um administrador ou com o membro aprovado mais antigo.
 for item in select id,name from teams where owner_id=me for update loop
  select m.athlete into heir from team_members m
   where m.team=item.id and m.approved and m.athlete<>me
   and not exists(select from teams t where t.owner_id=m.athlete and t.name=item.name)
   order by m.manager desc,m.requested,m.athlete limit 1;
  if heir is not null then
   update teams set owner_id=heir,
    ambassador_led=ambassador_led and exists(select from ambassadors where athlete=heir and active) where id=item.id;
   delete from team_members where team=item.id and athlete=heir;
  end if;
 end loop;
 update battles b set creator=(select athlete from battle_members where battle=b.id and athlete<>me order by side,athlete limit 1)
  where creator=me and exists(select from battle_members where battle=b.id and athlete<>me);
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'private',x.private)),'[]'::jsonb) into media from (
  select image as id,true as private from submissions where athlete=me
  union select photo,true from athlete_profiles where athlete=me
  union select info->>'photo',false from ambassadors where athlete=me
  union select info->>'cover',false from ambassadors where athlete=me
  union select photo,false from teams where owner_id=me
  union select cover,false from teams where owner_id=me
  union select jsonb_array_elements_text(gallery),false from teams where owner_id=me
 ) x where x.id like 'movva/%';
 delete from ambassador_applications where lower(email)=(select lower(email) from athletes where id=me);
 delete from submissions where athlete=me;
 delete from coupon_claims where athlete=me;
 delete from event_reviews where athlete=me;
 delete from community_uses where athlete=me;
 delete from connect_referrals where athlete=me;
 delete from connect_members where athlete=me;
 delete from athletes where id=me;
 return media;
end $$;
