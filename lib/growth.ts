import {launch,finish} from "./movvers";
import { sql } from "drizzle-orm";
import { one, q } from "./db";
import { sponsorSubject } from "./pricing";
import { today } from "./shared";

// Three closed windows in Rio time. Never export account identifiers or free text.
export async function growth(day = today()) {
  const [current, windows, activity, campaigns] = await Promise.all([
    one(sql`with uses as (select used from coupon_claims where used is not null union all select used from community_uses) select
      (select count(*)::int from athletes where email is not null) accounts,
      (select count(*)::int from ambassadors where active) ambassadors,
      (select count(*)::int from community_offers o join contact_requests r on r.id=o.request_id where o.active and o.until>=${day} and r.sponsor_id is null) community,
      (select count(*)::int from teams t join ambassadors a on a.athlete=t.owner_id where a.active) teams,
      (select count(*)::int from connect_members where active) connectors,
      (select count(*)::int from connect_referrals where not rejected) referrals,
      (select count(distinct referral)::int from connect_receipts where period>=date_trunc('month',${day}::date)::date) paying_connect,
      (select coalesce(sum(commission),0)::int from connect_receipts where settled_at is null) pending_cents,
      (select count(*)::int from uses where used>=${launch}::date::timestamp at time zone 'America/Sao_Paulo' and used<least(${day}::date,${finish}::date+1)::timestamp at time zone 'America/Sao_Paulo') cycle,
      (select count(*)::int from uses where used>=(${day}::date-30)::timestamp at time zone 'America/Sao_Paulo' and used<${day}::date::timestamp at time zone 'America/Sao_Paulo') last30,
      (select count(*)::int from challenge_slots t join coupons c on c.id=t.coupon join contact_requests r on r.sponsor_id=c.sponsor
        where t.status='approved' and t.trial and c.active and r.paid_from is null and t.ends_on between ${day}::date-7 and ${day}::date+5) pilots,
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
      (select count(*)::int from coupon_claims where used>=lo and used<hi)+(select count(*)::int from community_uses where used>=lo and used<hi) redemptions,
      (select jsonb_object_agg(metric,hits) from
        (select metric,sum(hits) hits from app_metrics where day>=first_day and day<last_day group by metric) totals) metrics
      from ranges order by first_day desc`),
    one(sql`with actions as (
        select athlete,joined as d from personal_challenges
        union all select athlete,unnest(days) from personal_challenges
        union all select athlete,(issued at time zone 'America/Sao_Paulo')::date from coupon_claims
        union all select athlete,(used at time zone 'America/Sao_Paulo')::date from coupon_claims
        union all select athlete,(used at time zone 'America/Sao_Paulo')::date from community_uses
        union all select athlete,(arrived at time zone 'America/Sao_Paulo')::date from team_checkins
        union all select athlete,(saved_at at time zone 'America/Sao_Paulo')::date from saved_events
      ), cohort as (
        select id,(created_at at time zone 'America/Sao_Paulo')::date joined from athletes
        where email is not null and (created_at at time zone 'America/Sao_Paulo')::date between ${day}::date-34 and ${day}::date-28
      ), flags as (
        select athlete,bool_or(d<${day}::date-7) prev,bool_or(d>=${day}::date-7) recent
        from actions join athletes a on a.id=athlete where a.email is not null
          and d>=${day}::date-14 and d<${day}::date group by athlete
      )
      select count(*) filter(where prev)::int previous,count(*) filter(where recent)::int recent,
        count(*) filter(where prev and recent)::int returning_accounts,
        (select count(*)::int from cohort) as eligible,
        (select count(distinct id)::int from cohort join actions on athlete=id and d between joined+21 and joined+27) as back
        from flags`),
    q(sql`select t.id,p.sponsor,t.trial,t.ends_on::text as deadline,
      (t.starts_on<=${day}::date-14 and not coalesce(bool_or(k.used>=(${day}::date-14)::timestamp at time zone 'America/Sao_Paulo'),false)) as quiet,
      count(k.issued)::int participations, count(k.code)::int coupons,count(k.used)::int redemptions
      from challenge_slots t join challenges c on c.id=t.challenge join coupons p on p.id=t.coupon
      left join coupon_claims k on k.challenge=t.challenge and k.coupon=t.coupon
      where t.status='approved' and p.active and coalesce(${day}::date between t.starts_on and t.ends_on,
        c.month=date_trunc('month',${day}::date)::date) group by t.id,p.sponsor order by t.id`),
  ]);
  const {eligible,back,...retention}=activity;
  current.partners = current.community + new Set(campaigns.map(c=>c.sponsor)).size;
  current.cold = campaigns.filter(c=>c.quiet).length;
  return { day, current, windows, retention, campaigns, cohort:{eligible,back} };
}
