import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { check, today } from "./shared";
import { publicPicks } from "./recommendations";
import { sign, verify, logoUrl } from "./media";

const stats = sql`m.visits,
 (select count(*)::int from athletes r where r.referred_by=m.code) as registrations,
 (select count(*)::int from athletes r join coupon_claims k on k.athlete=r.id where r.referred_by=m.code and k.issued is not null) as entries,
 (select count(*)::int from athletes r join coupon_claims k on k.athlete=r.id where r.referred_by=m.code and k.used is not null) as redemptions`;
const fields = sql`m.code,m.info,m.badge,a.name,${publicPicks}`;
function present(row: any) {
  const { photo, cover, ...info } = row.info;
  const { info: _, ...rest } = row;
  return {
    ...rest,
    ...info,
    photo: photo ? logoUrl(photo, true) : "",
    cover: cover ? logoUrl(cover, true) : "",
  };
}
const short = z.string().trim().max(70).default("");
const form = z.object({
  city: short,
  sport: short,
  team: short,
  bio: z.string().trim().max(360).default(""),
  training: z.string().trim().max(160).default(""),
  instagram: z
    .string()
    .trim()
    .regex(/^@?[a-zA-Z0-9._]{0,30}$/)
    .transform((v) => v.replace(/^@/, ""))
    .default(""),
  phone: z
    .string()
    .trim()
    .regex(/^(?:[1-9]\d{9,10})?$/)
    .default(""),
});
export async function community(
  action: string,
  b: any,
  a: any,
  admin: boolean,
  quota: (key: string, n: number) => Promise<void>,
) {
  if (action === "ambAdmin" || action === "ambActivate") {
    check(admin, "Entre no painel.");
    if (action === "ambActivate") {
      const active = z.boolean().parse(b.active);
      const email = z.email().parse(String(b.email).trim().toLowerCase());
      const row = active
        ? await one(sql`insert into ambassadors(athlete) select id from athletes where email=${email}
    on conflict(athlete) do update set active=true returning code`)
        : await one(
            sql`with revoked as (update ambassador_applications set invite_hash=null,invite_expires=null,invite_version=gen_random_uuid() where email=${email} and reviewed_at is null)
            update ambassadors set active=false,published=false where athlete=(select id from athletes where email=${email}) returning code`,
          );
      check(row, "Confira o e-mail de uma conta cadastrada.");
    }
    return {
      members: await q(
        sql`select a.name,a.email,m.code,m.active,m.published,${stats} from ambassadors m join athletes a on a.id=m.athlete order by m.created_at desc`,
      ),
      ideas: await q(
        sql`select a.name,i.message,i.created_at from ambassador_ideas i join athletes a on a.id=i.athlete order by i.created_at desc limit 100`,
      ),
    };
  }
  if (action === "ambDirectory") {
    const people = await q(
      sql`select ${fields} from ambassadors m join athletes a on a.id=m.athlete where m.active and m.published order by a.name`,
    );
    const mine =
      a?.email &&
      (await one(
        sql`select ${fields},m.published,a.founding_member_at is not null as founder,${stats} from ambassadors m join athletes a on a.id=m.athlete where m.active and m.athlete=${a.id}`,
      ));
    if (mine)
      mine.offers =
        await q(sql`select t.id,t.title,s.name as brand,t.extras->>'ambassador' as extra
     from challenge_slots t join coupons p on p.id=t.coupon join sponsors s on s.id=p.sponsor join challenges c on c.id=t.challenge
     where p.active and t.status='approved' and t.extras ? 'ambassador' and coalesce(${today()}::date between t.starts_on and t.ends_on,c.month=date_trunc('month',${today()}::date)::date) order by s.name`);
    return { people: people.map(present), mine: mine ? present(mine) : null };
  }
  if (action === "ambVisit") {
    const code = z.uuid().parse(b.code);
    await quota("ambVisits", 10000);
    return {
      valid: !!(await one(
        sql`update ambassadors set visits=visits+1 where code=${code} and active and published and athlete is distinct from ${a?.id ?? null}::uuid returning code`,
      )),
    };
  }
  check(a?.email, "Entre na sua conta.");
  const m = await one(
    sql`select info from ambassadors where active and athlete=${a.id}`,
  );
  check(m, "Acesso exclusivo para embaixadores ativos.");
  if (action === "ambSign") {
    await quota("ambUpload:" + a.id, 24);
    return sign("amb-" + a.id, true);
  }
  if (action === "ambIdea") {
    await quota("ambIdea:" + a.id, 6);
    await q(
      sql`insert into ambassador_ideas(athlete,message) values(${a.id},${z.string().trim().min(8).max(600).parse(b.message)})`,
    );
    return {};
  }
  check(action === "ambSave", "Operação inválida.");
  const badge = z.enum(["ambassador", "founder"]).parse(b.badge);
  check(
    badge !== "founder" || a.founding_member_at,
    "Selo de fundador indisponível.",
  );
  const published = z.boolean().parse(b.published);
  const info: Record<string, string> = form.parse(b);
  if (published)
    check(
      info.city && info.sport,
      "Informe cidade e modalidade para publicar.",
    );
  for (const key of ["photo", "cover"]) {
    if (b[key])
      info[key] = await verify(z.string().parse(b[key]), "amb-" + a.id, true);
    else if (!b["remove" + key] && m.info[key]) info[key] = m.info[key];
  }
  check(
    await one(
      sql`update ambassadors set info=${JSON.stringify(info)}::jsonb,published=${published},badge=${badge} where athlete=${a.id} and active returning code`,
    ),
    "Acesso encerrado.",
  );
  return {};
}
