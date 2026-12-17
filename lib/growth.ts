import { sql } from "drizzle-orm";
import { one, q } from "./db";
import { sponsorSubject } from "./pricing";
import { today } from "./shared";

// Three closed windows in Rio time. Never export account identifiers or free text.
export async function growth(day = today()) {
  const [current, windows, retention, campaigns] = await Promise.all([
    one(sql`select
      (select count(*)::int from athletes where email is not null) accounts,
      (select count(*)::int from ambassadors where active) ambassadors,
      (select count(*)::int from ambassadors where active and published) published,
      (select count(*)::int from ambassador_applications where reviewed_at is null) applications,
      (select count(*)::int from contact_requests where subject=${sponsorSubject} and resolved_at is null and sponsor_id is null) leads,
      (select count(*)::int from challenge_slots where status='pending') pending_campaigns,
      (select count(*)::int from radar_drafts where not dismissed) radar_queue,
      (select max(day)::text from radar_daily_mail where receipt is not null) radar_sent,
      (select min(day)::text from app_metrics) metrics_since,
      (select count(*)::int from saved_events where saved_at is null) undated_favorites`),
    q(sql`with periods as (
      select label, ${day}::date-a first_day,${day}::date-b last_day
      from (values ('ontem',1,0),('semana',7,0),('anterior',14,7)) v(label,a,b)
    ), ranges as (
      select *, first_day::timestamp at time zone 'America/Sao_Paulo' lo,
      last_day::timestamp at time zone 'America/Sao_Paulo' hi from periods
    )
    select label,first_day::text as start,(last_day-1)::text as finish,
      (select count(*)::int from athletes where email is not null and created_at>=lo and created_at<hi) accounts,
      (select count(*)::int from athletes where referred_by is not null and created_at>=lo and created_at<hi) referred,
      (select count(*)::int from contact_requests where subject=${sponsorSubject} and created_at>=lo and created_at<hi) proposals,
      (select count(*)::int from personal_challenges where joined>=first_day and joined<last_day) personal,
      (select count(*)::int from team_checkins where arrived>=lo and arrived<hi) checkins,
      (select count(*)::int from coupon_claims where issued>=lo and issued<hi) participations,
      (select count(code)::int from coupon_claims where issued>=lo and issued<hi) coupons,
      (select count(*)::int from coupon_claims where used>=lo and used<hi) redemptions,
      (select jsonb_object_agg(metric,hits) from
        (select metric,sum(hits) hits from app_metrics where day>=first_day and day<last_day group by metric) totals) metrics
      from ranges order by first_day desc`),
    one(sql`with actions as (
        select athlete,joined as d from personal_challenges
        union all select athlete,unnest(days) from personal_challenges
        union all select athlete,(issued at time zone 'America/Sao_Paulo')::date from coupon_claims
        union all select athlete,(used at time zone 'America/Sao_Paulo')::date from coupon_claims
        union all select athlete,(arrived at time zone 'America/Sao_Paulo')::date from team_checkins
        union all select athlete,(saved_at at time zone 'America/Sao_Paulo')::date from saved_events
      ), flags as (
        select athlete,bool_or(d<${day}::date-7) prev,bool_or(d>=${day}::date-7) recent
        from actions join athletes a on a.id=athlete where a.email is not null
          and d>=${day}::date-14 and d<${day}::date group by athlete
      )
      select count(*) filter(where prev)::int previous,count(*) filter(where recent)::int recent,
        count(*) filter(where prev and recent)::int returning_accounts from flags`),
    q(sql`select t.id, count(k.issued)::int participations, count(k.code)::int coupons,count(k.used)::int redemptions
      from challenge_slots t join challenges c on c.id=t.challenge join coupons p on p.id=t.coupon
      left join coupon_claims k on k.challenge=t.challenge and k.coupon=t.coupon
      where t.status='approved' and p.active and coalesce(${day}::date between t.starts_on and t.ends_on,
        c.month=date_trunc('month',${day}::date)::date) group by t.id order by t.id`),
  ]);
  return { day, current, windows, retention, campaigns };
}
