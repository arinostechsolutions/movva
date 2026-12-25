import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { check } from "./shared";

// Segurança das comunidades: filtro de ofensas, denúncia e bloqueio.
export const reportSubject = "Denúncia na comunidade";
export const reasons = ["Ofensa ou assédio", "Conteúdo sexual", "Ódio ou discriminação", "Violência ou ameaça", "Golpe ou propaganda", "Outro motivo"] as const;
// Três pessoas diferentes denunciando já tiram a publicação do ar até a equipe olhar.
const hideAfter = 3;

const banned = "arrombad[oa]s?|babacas?|bucetas?|buceteir[oa]s?|cacetes?|caralhos?|cuza[o]|cuz(?:ao|oes)|desgracad[oa]s?|filh[oa]s? da puta|foda-?se|foder|macacos? (?:sujo|imundo)s?|merdas?|nazistas?|otari[oa]s?|piroca|porra|punheta|puta(?:s|ria)?|putinh[oa]s?|retardad[oa]s?|traveco|vadias?|vagabund[oa]s?|viad(?:o|os|inho)|xoxota|vai se matar|hitler";
const offense = new RegExp(`(?<![a-z0-9])(?:${banned})(?![a-z0-9])`);
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function decent(...texts: (string | null | undefined)[]) {
  for (const text of texts) check(!text || !offense.test(plain(text)), "Troque as palavras ofensivas para publicar.");
}

// Só aparece o que não foi escondido por denúncia nem escrito por alguém que a pessoa bloqueou (ou que a bloqueou).
export const visiblePost = (me: string) => sql`not exists(select from content_reports r where r.post=p.id and r.reporter=${me})
  and (p.athlete=${me} or (select count(*) from content_reports r where r.post=p.id)<${hideAfter})
  and not exists(select from athlete_blocks k where (k.athlete=${me} and k.blocked=p.athlete) or (k.athlete=p.athlete and k.blocked=${me}))`;
export const blockedBy = (me: string) =>
  q(sql`select a.id,split_part(a.name,' ',1) as name from athlete_blocks k join athletes a on a.id=k.blocked where k.athlete=${me} order by k.created desc limit 100`);

const reason = z.enum(reasons).catch("Outro motivo");
export async function reportPost(team: string, me: string, b: Record<string, unknown>) {
  const post = z.uuid().parse(b.post), why = reason.parse(b.type);
  const target = await one(sql`select p.message,a.name,a.username,t.name as team from community_posts p join athletes a on a.id=p.athlete join teams t on t.id=p.team
    where p.id=${post} and p.team=${team} and p.athlete<>${me}`);
  check(target, "Publicação indisponível.");
  const fresh = await one(sql`insert into content_reports(post,reporter,reason) values(${post},${me},${why}) on conflict do nothing returning post`);
  if (fresh)
    await q(sql`insert into contact_requests(email,subject,message,report_post) select email,${reportSubject},
      ${`Motivo: ${why}\nComunidade: ${target.team}\nAutor: ${target.name} (@${target.username})\nPublicação: ${target.message}`},${post} from athletes where id=${me} and email is not null`);
  return { ok: true };
}
export async function reportTeam(team: string, me: string, b: Record<string, unknown>) {
  const why = reason.parse(b.type);
  const target = await one(sql`select t.name,t.city,a.username from teams t left join athletes a on a.id=t.owner_id where t.id=${team} and t.owner_id is distinct from ${me}::uuid`);
  check(target, "Comunidade indisponível.");
  await q(sql`insert into contact_requests(email,subject,message) select email,${reportSubject},
    ${`Motivo: ${why}\nDenúncia da própria comunidade: ${target.name} · ${target.city}\nResponsável: @${target.username ?? "sem responsável"}\nCódigo: ${team}`} from athletes where id=${me} and email is not null
    and not exists(select from contact_requests c where c.email=athletes.email and c.subject=${reportSubject} and c.resolved_at is null and c.message like ${"%Código: " + team})`);
  return { ok: true };
}
export async function blockAuthor(team: string, me: string, b: Record<string, unknown>) {
  const done = await one(sql`insert into athlete_blocks(athlete,blocked) select ${me},athlete from community_posts
    where id=${z.uuid().parse(b.post)} and team=${team} and athlete<>${me} on conflict(athlete,blocked) do update set created=now() returning blocked`);
  check(done, "Publicação indisponível.");
  return { ok: true };
}
export async function unblock(me: string, b: Record<string, unknown>) {
  await q(sql`delete from athlete_blocks where athlete=${me} and blocked=${z.uuid().parse(b.athlete)}`);
  return { ok: true };
}
// Painel: retira a publicação denunciada e encerra os pedidos sobre ela.
export async function removeReported(raw: unknown) {
  const post = z.uuid().parse(raw);
  await q(sql`update contact_requests set resolved_at=now() where report_post=${post} and resolved_at is null`);
  await q(sql`delete from community_posts where id=${post}`);
  return {};
}
