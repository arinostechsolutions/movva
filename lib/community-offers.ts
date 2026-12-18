import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { today, check } from "./shared";
import { sponsorSubject } from "./pricing";

export function offers(admin: boolean, user?: string) {
  return q(sql`select o.id,o.store,o.city,o.benefit,o.until::text,
 ${admin ? sql`o.request_id,(select count(*)::int from community_uses u where u.offer=o.id) as uses` : sql`exists(select 1 from community_uses u where u.offer=o.id and u.athlete=${user ?? null}) as redeemed`}
 from community_offers o join contact_requests r on r.id=o.request_id where o.active and r.sponsor_id is null and (${admin} or o.until>=${today()}::date) order by o.until,o.store`);
}
export async function offerAction(
  action: string,
  b: Record<string, unknown>,
  admin: boolean,
  user?: string,
) {
  const id = z.uuid().parse(b.id);
  if (action === "offerUse") {
    check(user, "Entre na MOVVA.");
    const row = await one(sql`insert into community_uses(offer,athlete)
 select o.id,${user} from community_offers o join contact_requests r on r.id=o.request_id where o.id=${id} and o.active and o.until>=${today()} and r.sponsor_id is null
 on conflict do nothing returning offer`);
    check(row, "Benefício já utilizado ou indisponível.");
    return row;
  }
  check(admin, "Entre no painel.");
  if (action === "offerStop") {
    check(
      await one(
        sql`update community_offers set active=false where id=${id} and active returning id`,
      ),
      "Oferta encerrada.",
    );
    return {};
  }
  check(
    action === "offerPublish" && b.agreed === true,
    "Confirme a autorização do comércio.",
  );
  const until = z.iso.date().parse(b.until);
  check(until >= today(), "Confira a validade.");
  const benefit = z.string().trim().min(5).max(200).parse(b.benefit);
  const row =
    await one(sql`with lead as (select id,details from contact_requests where id=${id} and subject=${sponsorSubject} and sponsor_id is null and details is not null for update),
 offer as (insert into community_offers(request_id,store,city,benefit,until)
 select id,trim(details->>'store'),trim(details->>'city'),${benefit},${until} from lead on conflict do nothing returning request_id)
 update contact_requests r set resolved_at=coalesce(resolved_at,now()) from offer where r.id=offer.request_id returning r.id`);
  check(
    row,
    "Pedido indisponível ou benefício em aberto. Encerre o anterior antes de publicar.",
  );
  return row;
}
