import { sql } from "drizzle-orm";
import { z } from "zod";
import { check } from "./shared";
import { one, q } from "./db";
import { logoUrl } from "./media";

import { available, recommendationMinimum } from "./endorsement";

export const publicPicks = sql`(select coalesce(jsonb_agg(jsonb_build_object(
  'id',e.id,'title',e.title,'city',e.city,'day',e.starts::date::text,'sponsored',r.sponsored)
  order by e.starts desc),'[]'::jsonb)
  from ambassador_recommendations r join radar_events e on e.id=r.event_id
  where r.athlete=m.athlete and ${available}) as picks`;

export async function recommendations(
  input: Record<string, unknown>,
  athlete?: string,
) {
  const event = z.uuid().parse(input.event);
  const owner = athlete
    ? await one(
        sql`select published from ambassadors where athlete=${athlete} and active`,
      )
    : null;
  if (input.recommend !== undefined) {
    const add = z.boolean().parse(input.recommend);
    check(
      owner?.published && athlete,
      "Ative seu perfil público de embaixador para recomendar.",
    );
    if (add) {
      const result =
        await one(sql`insert into ambassador_recommendations(event_id,athlete,sponsored)
     select e.id,m.athlete,${z.boolean().parse(input.sponsored)}
     from radar_events e,ambassadors m where e.id=${event} and ${available} and m.athlete=${athlete} and m.active and m.published
     on conflict(event_id,athlete) do nothing returning event_id`);
      check(
        result,
        "Indicação já registrada ou evento indisponível. Reabra o evento.",
      );
    } else {
      await q(
        sql`delete from ambassador_recommendations where event_id=${event} and athlete=${athlete}`,
      );
    }
  }
  const people =
    await q(sql`select m.code,a.name,m.info->>'photo' as photo,r.sponsored,
  coalesce(m.athlete=${athlete ?? null},false) as mine
  from ambassador_recommendations r join radar_events e on e.id=r.event_id
  join ambassadors m on m.athlete=r.athlete join athletes a on a.id=m.athlete
  where e.id=${event} and m.active and m.published and ${available} order by r.created_at,m.code`);
  return {
    recommended:people.length>=recommendationMinimum,
    canRecommend: !!owner?.published,
    people: people.map((p) => ({
      ...p,
      photo: p.photo ? logoUrl(p.photo) : "",
    })),
  };
}
