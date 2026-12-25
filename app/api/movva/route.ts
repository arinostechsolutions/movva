import { findRace, findStatus, pastRaces } from "../../../lib/race-find";
import { liveStatus, startLive } from "../../../lib/race-live";
import {askCoach,balance,coachAdmin} from "../../../lib/coach";
import {battle} from "../../../lib/battles";
import { challenge, socialLogin } from "../../../lib/mobile-auth";
import {radarHealth,mergeDrafts} from "../../../lib/radar-health";
import {myPlan,regionalFeed,saveEvent} from "../../../lib/agenda";
import { applications } from "../../../lib/applications";
import { useInvite } from "../../../lib/amb-invites";
import {racePrep} from "../../../lib/race-prep";
import {claimFriend, inviteReport, readInvite} from "../../../lib/friends";
import {teams} from "../../../lib/teams";
import {athlete} from "../../../lib/athlete";
import {batch,runReport,recordMetrics,readMetrics,firstStep} from "../../../lib/metric-store";
import {territory} from "../../../lib/territory";
import { office } from "../../../lib/office";
import { activity } from "../../../lib/activity";
import {recordOrganic,updateEdition} from "../../../lib/creative-store";
import { growth } from "../../../lib/growth";
import { cityReport, givenPlace, homePlace, saveHome } from "../../../lib/home-city";
import { classifyComments, publishFeedback } from "../../../lib/comments";
import {
  moderation,
  opinions,
  eventInput,
  countView,
  raceSchema,
  datesOk,
  datesMessage,
  rate,
} from "../../../lib/reviews";
import {
  founderEnrollmentOpen,
  signedIn,
  renewSession, endSession,
  authenticate,
  changePassword,
  editProfile,
  completeDetails,
  lifetime,
} from "../../../lib/auth";
import { subjects, promoteSubject } from "../../../lib/legal";
import { cookies } from "next/headers";
import { addressKey, perAddress, validTotp } from "../../../lib/guard";
import { deleteAccount, deleteOptions } from "../../../lib/account-delete";
import { keepAppleAccess } from "../../../lib/apple-access";
import { removeReported } from "../../../lib/safety";
import { dropMedia } from "../../../lib/media";
import { after } from "next/server";
import { requestCode, resetPassword } from "../../../lib/recovery";
import { personal } from "../../../lib/personal";
import { autoGoal, training } from "../../../lib/training";
import {connectAction,contactWithReferral} from "../../../lib/connect";
import {registrationLink} from "../../../lib/whatsapp";
import {offers,offerAction} from "../../../lib/community-offers";
import {phase} from "../../../lib/movvers";
import { sql } from "drizzle-orm";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { one, q, current, summary } from "../../../lib/db";
import { check, Notice, today } from "../../../lib/shared";
import { editorial, enrichRaces } from "../../../lib/insights";
import { readEvent, priceSponsor } from "../../../lib/ai";
import { sponsorDetails, sponsorSubject } from "../../../lib/pricing";
import { verify, sign } from "../../../lib/media";
import { recommendations } from "../../../lib/recommendations";
import { community } from "../../../lib/community";
import { journeyReport, recordJourney } from "../../../lib/journey";
import { founderAction } from "../../../lib/founders";
import { media, merchantAction, participate } from "../../../lib/slots";
const secret = () => randomBytes(32).toString("hex");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const value = z.string().trim().min(1).max(100);
const id = z.uuid();
const cookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
async function quota(key: string, max: number) {
  check(
    await one(
      sql`insert into quotas values(${key},1,now()+interval '1 hour') on conflict(bucket) do update set hits=case when quotas.expires<=now() then 1 else quotas.hits+1 end, expires=case when quotas.expires<=now() then now()+interval '1 hour' else quotas.expires end where quotas.hits<${max} or quotas.expires<=now() returning hits`,
    ),
    "Limite por hora atingido. Tente mais tarde.",
  );
}
async function quoteRequest(id: string) {
  const r = await one(
    sql`select message,details from contact_requests where id=${id} and details is not null`,
  );
  check(r, "Pedido sem dados de patrocínio.");
  const quote = await priceSponsor(sponsorDetails.parse(r.details), r.message);
  await q(
    sql`update contact_requests set quote=${JSON.stringify(quote)}::jsonb where id=${id}`,
  );
  return quote;
}
async function handle(b: any, headers: Headers) {
  const jar = await cookies();
  const pass = process.env.ADMIN_PASSWORD;
  const [expires, mac] = jar.get("admin")?.value.split(".") || [];
  const admin =
    !!pass &&
    Number(expires) > Date.now() &&
    mac === hash("movva-admin:" + expires + ":" + pass);
  const action = z.string().parse(b.action);
  if (Object.hasOwn(perAddress, action)) {
    const address = addressKey(headers);
    if (address) await quota("ip:" + action + ":" + address, perAddress[action]);
  }
  if (action.startsWith("application"))
    return applications(action, b, admin, quota, after);
  if(action==="organicMetric"){
    await quota("metrics-total",30000)
    return recordOrganic(b)
  }
  if(action==="creativeStory"||action==="creativeUpdate"){
    check(admin,"Entre no painel.");
    await quota("office-media",60);
    if(action==="creativeUpdate")return updateEdition(b);
    const file=await one(sql`select story as content from creative_organic where n=${z.number().int().min(1).max(30).parse(b.n)}`);
    check(file,"Story indisponível.");
    return file;
  }
  if(action==="runReport"){
    const {pace,hill}=runReport.parse(b.request);
    await quota("metrics-total",30000);
    await recordMetrics(hill?[pace,hill]:[pace]);
    return {};
  }
  if (action === "journey") {
    await quota("journey", 100000);
    return recordJourney(b);
  }
  if (action === "journeyReport") {
    check(admin, "Entre no painel.");
    return journeyReport(b);
  }
  if (action === "track") {
    const events = batch.parse(b.events)
    await quota("metrics-total", 30000)
    await recordMetrics(events)
    return {}
  }
  if(action==="territory" || action==="territoryEdit"){
    check(admin,"Entre no painel.")
    if(action==="territoryEdit") await quota("territory-edit",180)
    return territory(action==="territoryEdit"?b:undefined)
  }
  if(action==="officeMedia"){
    check(admin,"Entre no painel.")
    await quota("office-media",60)
    const column=b.kind==="video"?sql`video`:sql`image`
    const file=await one(sql`select ${column} as content from market_reports where day=${z.iso.date().parse(b.day)} and revision=${z.number().int().parse(b.revision)}`)
    check(file?.content,"Arquivo indisponível.")
    return file
  }
  if (action === "officeActivity") {
    check(admin, "Entre no painel.");
    return { seats: await activity() };
  }
  if (action === "office" || action === "officePolicy") {
    check(admin, "Entre no painel.");
    if (action === "officePolicy") await quota("office-policy", 60);
    return office(action === "officePolicy" ? b : undefined);
  }
  if (action === "growth") {
    check(admin, "Entre no painel.");
    return growth();
  }
  if(action==="coachReport"||action==="coachAccess"){
    check(admin,"Entre no painel.");
    await quota("coach-admin",300);
    return coachAdmin(action,b);
  }
  if (action === "metrics") {
    check(admin, "Entre no painel.")
    return readMetrics(z.union([z.literal(1),z.literal(7),z.literal(30)]).parse(b.days))
  }
  if (action === "forgotPassword") {
    await requestCode(b.email, quota, after);
    return {};
  }
  if (action === "resetPassword") {
    await resetPassword(b, quota);
    return {};
  }
  if (action === "login") {
    await quota("login", 100);
    check(
      pass &&
        timingSafeEqual(
          Buffer.from(hash(pass)),
          Buffer.from(hash(z.string().parse(b.password))),
        ),
      "Senha inválida ou ADMIN_PASSWORD ausente.",
    );
    if (process.env.ADMIN_TOTP_SECRET)
      check(validTotp(process.env.ADMIN_TOTP_SECRET, b.code), "Confira o código do autenticador.");
    const end = Date.now() + 28800000;
    jar.set("admin", end + "." + hash("movva-admin:" + end + ":" + pass), {
      ...cookie,
      maxAge: 28800,
    });
    return {};
  }
  if (action === "logout") {
    jar.delete("admin");
    return {};
  }
  if (action === "contact") {
    const form = z
      .object({
        email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
        subject: z.enum(subjects),
        message: z.string().trim().min(10).max(1500),
        whatsapp: z.string().max(22).optional(),
      })
      .parse(b);
    const phone =
      form.whatsapp?.replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "") || null;
    check(
      phone
        ? /^[1-9]\d9\d{8}$/.test(phone)
        : form.subject !== promoteSubject && form.subject !== sponsorSubject,
      "Informe um WhatsApp com DDD para receber a proposta.",
    );
    const details =
      form.subject === sponsorSubject ? sponsorDetails.parse(b) : null;
    await quota("contact:" + hash(form.email), 8);
    await quota("contact-total", 300);
    const ticket = await one(
      contactWithReferral(sql`insert into contact_requests(email,subject,message,whatsapp,details) values(${form.email},${form.subject},${form.message},${phone},${details ? JSON.stringify(details) : null}::jsonb) returning id`, b.indicacao, details, form.email),
    );
    // The AI price is usually ready when the team opens the request; it can be redone from the panel.
    if (details)
      quota("pricing-total", 60)
        .then(() => quoteRequest(ticket.id))
        .catch(() => {});
    return { id: ticket.id };
  }
  if (action === "view") {
    await quota("views-total", 20000);
    await countView(id.parse(b.event));
    return {};
  }
  if (action.startsWith("merchant"))
    return merchantAction(action, b, admin, quota);
  const session = jar.get("athlete")?.value;
  if (action === "signOut") {
    if (session) await endSession(session);
    jar.delete("athlete");
    return {};
  }
  const a = await signedIn(session);
  if (action === "homeCity") {
    check(a?.email, "Entre na sua conta.");
    await quota("homeCity:" + a.id, 20);
    return saveHome(a.id, homePlace.parse({ uf: b.uf, homeCity: b.homeCity }));
  }
  // Abre um link de convite no app do navegador ou lembra o último aberto. Vale o mais recente.
  if (action === "invited") {
    if (a) return { invite: null };
    const week = { ...cookie, maxAge: 7 * 86400 };
    if (b.convite != null) {
      const invite = await readInvite("ambassador", b.convite);
      if (invite) {
        if (jar.get("movva_ref")?.value !== invite.code) await community("ambVisit", { code: invite.code }, a, admin, quota);
        jar.set("movva_ref", invite.code, week);
        jar.delete("movva_friend");
      }
      return { invite: invite && { kind: invite.kind, name: invite.name } };
    }
    if (b.amigo != null) {
      await quota("friendVisits", 10000);
      const invite = await readInvite("friend", b.amigo);
      if (invite) {
        jar.set("movva_friend", invite.code, week);
        jar.delete("movva_ref");
      }
      return { invite: invite && { kind: invite.kind, name: invite.name } };
    }
    const saved = (await readInvite("friend", jar.get("movva_friend")?.value)) ?? (await readInvite("ambassador", jar.get("movva_ref")?.value));
    return { invite: saved && { kind: saved.kind, name: saved.name } };
  }
  if (action === "inviteReport") {
    check(admin, "Entre no painel.");
    return inviteReport();
  }
  if (action === "cityReport") {
    check(admin, "Entre no painel.");
    return cityReport();
  }
  if(action==="prepPermission"){
    check(a?.email,"Entre na sua conta.");
    await quota("prepPermission:"+a.id,30);
    const enabled=z.boolean().parse(b.prepAIv1);
    await q(sql`update athletes set prep_ai_v1_at=case when ${enabled} then now() else null end where id=${a.id}`);
    return {prepAIv1:enabled};
  }
  if(action==="racePrep"||action==="accountPrep"){
    check(a?.email,"Entre na sua conta.");
    // O aviso fica ao lado do botão, e o app só manda consent depois dele. A opção antiga do perfil deixa de ser necessária.
    if(action==="accountPrep"&&!a.prep_ai_v1_at){
      if((b.request as {consent?:unknown}|undefined)?.consent!==true)return {localOnly:true};
      await q(sql`update athletes set prep_ai_v1_at=now() where id=${a.id}`);
    }
    await quota("racePrep:"+a.id,20);
    return racePrep(b.request);
  }
  if(action==="coachAsk"||action==="coachBalance"){
    check(a?.email,"Entre na sua conta.");
    await quota(action+":"+a.id,action==="coachAsk"?30:180);
    return action==="coachAsk"?askCoach(a.id,b.request):balance(a.id);
  }
  if(action.startsWith("battle")){
    check(a?.email,"Entre na sua conta.");
    await quota("battles:"+a.id,300);
    if(action==="battleCreate") await quota("battle-create:"+a.id,10);
    return battle(action,b,a.id);
  }
  if (action === "deleteOptions" || action === "deleteAccount") {
    check(a?.email, "Entre novamente.");
    await quota(action + ":" + a.id, action === "deleteAccount" ? 8 : 60);
    if (action === "deleteOptions") return deleteOptions(a.id);
    const { password, confirm } = b;
    const result = await deleteAccount(a.id, { password, confirm }, async (media) => after(() => dropMedia(media)), (work) => after(() => work().catch((e) => console.error("apple-revoke", e.message))));
    jar.delete("athlete");
    return result;
  }
  if (action === "mobileOnboarded") {
    check(a?.email, "Entre novamente.");
    await q(sql`update athletes set mobile_onboarded_at=now() where id=${a.id} and mobile_onboarded_at is null`);
    return { ok: true };
  }
  if (action === "mobileChallenge" || action === "mobileSocial") {
    check(!a,"Você já está conectado.");
    await quota(action,6000);
    if (action === "mobileChallenge") return challenge(b.provider);
    const token = secret();
    const place = givenPlace(b);
    const result = await socialLogin(b,token,quota);
    if ("needs" in result) return result;
    const owner = (await signedIn(token)).id;
    if (place) await saveHome(owner, place);
    if (b.provider === "apple") after(() => keepAppleAccess(owner, b.code).catch((e) => console.error("apple-access", e.message)));
    jar.set("athlete", token, { ...cookie, maxAge: lifetime });
    return {};
  }
  if (action.startsWith("offer")) return offerAction(action,b,admin,a?.email?a.id:undefined);
  if (action.startsWith("connect")) return connectAction(action,b,a?.email?a.id:undefined,admin,quota);
  if(action==="firstStep"){
    check(a?.email,"Entre na sua conta.");
    await quota("firstStep:"+a.id,12);
    return firstStep(a.id,b.choice);
  }
  if (action === "regionalFeed") return {items:await regionalFeed()};
  if (action === "raceLiveStatus") return liveStatus(b.event);
  if (action === "raceLive") {
    check(a?.email, "Entre na sua conta.");
    await quota("raceLive:"+a.id, 20);
    return startLive(a.id, b.event);
  }
  if (action === "racePast") return pastRaces(b.search);
  if (action === "raceFind" || action === "raceFindStatus") {
    check(a?.email, "Entre na sua conta.");
    await quota(action+":"+a.id, action === "raceFind" ? 20 : 900);
    return action === "raceFind" ? findRace(a.id, b.request) : findStatus(a.id, b.id);
  }
  if (action === "friendClaim") {
    check(a?.email, "Entre na sua conta.");
    await quota("friendClaim:"+a.id,10);
    return claimFriend(a.id,b.username);
  }
  if (action === "saveEvent" || action === "friendCode") {
    check(a?.email, "Entre na sua conta.");
    await quota("planner:"+a.id,120);
    if(action==="saveEvent") return saveEvent(a.id,b);
    return one(sql`update athletes set friend_code=coalesce(friend_code,gen_random_uuid()) where id=${a.id} returning friend_code as code,username`);
  }
  if (action === "inviteInfo" || action === "inviteAccept")
    return useInvite(action, b, a);
  if (action.startsWith("team")) {
    const user = a?.email ? a.id : undefined;
    if (user && !["teamList","teamDetail","teamPeople"].includes(action))
      await quota("team:"+user, 180);
    return teams(action,b,user);
  }
  if (["athleteMine","athleteSave","athletePhoto","athleteDays"].includes(action)) {
    check(a?.email, "Entre na sua conta.");
    if (action !== "athleteMine")
      await quota(action+":"+a.id, action==="athletePhoto" ? 12 : 60);
    return athlete(action,b,a.id);
  }
  if (["trainingSync", "trainingOff", "autoGoal"].includes(action)) {
    check(a?.email, "Entre na sua conta.");
    await quota(action + ":" + a.id, action === "trainingSync" ? 400 : 60);
    return action === "autoGoal" ? autoGoal(b.days, a.id, today()) : training(action, b, a.id);
  }
  if(action==="ambRecommendations"){
    if (b.recommend!==undefined && a) await quota("recommend:"+a.id,120);
    return recommendations(b,a?.id)
  }
  if(action.startsWith("amb")){
    if(action==="ambVisit" && jar.get("movva_ref")?.value===b.code) return {};
    const result=await community(action,b,a,admin,quota);
    if(action==="ambVisit" && "valid" in result && result.valid)
      jar.set("movva_ref",b.code,{...cookie,maxAge:7*86400});
    return result;
  }
  if (action === "register" || action === "signIn" || action === "password") {
    const token = secret();
    if (action === "password") {
      check(a?.email, "Entre novamente.");
      await quota("password:" + a.id, 8);
      await changePassword(a.id, b.current, b.password, token);
    } else {
      check(
        !a || (action === "register" && !a.email),
        "Você já está conectado.",
      );
      const place = action === "register" ? givenPlace(b) : null;
      const ref = jar.get("movva_ref")?.value;
      if (action === "register" && b.referral != null) {
        check(b.referral === ref, "O convite mudou ou expirou. Reabra o link para confirmar a indicação.");
      }
      // O convite de amigo aberto há até 7 dias neste navegador ainda vale.
      await authenticate(action, { ...b, friend: b.friend ?? jar.get("movva_friend")?.value }, token, quota, a ? session : undefined, b.referral === null ? undefined : ref);
      if (place) await saveHome((await signedIn(token)).id, place);
      jar.delete("movva_ref");
      jar.delete("movva_friend");
    }
    jar.set("athlete", token, { ...cookie, maxAge: lifetime });
    return {};
  }
  if (action === "profile") {
    check(a?.email, "Entre novamente.");
    await editProfile(a.id, b);
    return {};
  }
  if (action === "completeProfile") {
    check(a?.email, "Entre novamente.");
    await completeDetails(a.id, b);
    return {};
  }
  const day = today(),
    c = await current(day);
  if (action === "opinions") return opinions(id.parse(b.event), a?.id ?? null);
  if (action === "rate") {
    check(a, "Entre na MOVVA para avaliar.");
    await quota("rate:" + a.id, 15);
    return rate(b, a.id);
  }
  if (action === "load") {
    if (a && session && !b.panel && (await renewSession(session)))
      jar.set("athlete", session, { ...cookie, maxAge: lifetime });
    const panel = !!b.panel && admin;
    if (b.panel && !panel) return { admin: false };
    const reportMonth =
      panel && b.month
        ? z.iso.date().parse(b.month + "-01")
        : day.slice(0, 7) + "-01";
    async function inviter() {
      if (panel || a) return;
      const previous = jar.get("movva_ref")?.value;
      const direct = b.invite != null && b.invite !== "1";
      const code = id.safeParse(direct ? b.invite : previous).data;
      if (!code) return direct ? null : undefined;
      if (direct && code !== previous) {
        const visit = await community("ambVisit", { code }, a, admin, quota);
        if (!("valid" in visit && visit.valid)) return null;
        jar.set("movva_ref", code, { ...cookie, maxAge: 7 * 86400 });
        jar.delete("movva_friend");
      }
      const person = await one(sql`select m.code,a.name from ambassadors m join athletes a on a.id=m.athlete
        where m.code=${code} and m.active and m.published`);
      return person ?? (direct ? null : undefined);
    }
    const campaign=phase(day)
    const [data,plan,invitation,benefits,counter]=await Promise.all([
      summary(day,c,a,panel,reportMonth),
      a?.email&&!panel ? myPlan(a.id) : undefined,
      inviter(),
      offers(panel,a?.id),
      !panel && campaign && campaign.n<=90 ? one(sql`select count(*)::int as members from athletes where email is not null`) : undefined,
    ]);
    return {
      ...data,
      offers:benefits,
      movvers:counter?.members,
      inviter: invitation,
      plan,
      personal:
        a && !panel
          ? await q(
              sql`select slug,cardinality(days)::int as count,${day}::date=any(days) as marked from personal_challenges where athlete=${a.id}`,
            )
          : [],
      radarHealth:panel?await radarHealth(day):undefined,
      radarCosts:panel?await q(sql`select day::text as day,sum(searches)::int searches,sum(input_tokens+output_tokens)::int tokens,sum(micro_usd)::int micro,count(*)::int calls from radar_usage where day between ${day}::date-6 and ${day}::date group by day order by day desc`):undefined,
      drafts: panel
        ? await q(
            sql`select id,category,payload from radar_drafts where not dismissed order by (category='Alerta de prova') desc,created desc limit 200`,
          )
        : undefined,
      founderEnrollment: !panel && !a && founderEnrollmentOpen(),
      profile:
        !panel && a
          ? {
              onboarded: Boolean(a.mobile_onboarded_at),
              prepAIv1:Boolean(a.prep_ai_v1_at),
              name: a.name,
              email: a.email,
              ambassadorBadge: a.ambassador?.badge,
              ambassadorPublished: a.ambassador?.published,
              photo: a.ambassador?.photo && media(a.ambassador.photo,true),
              cover: a.ambassador?.cover && media(a.ambassador.cover,true),
              foundingMember: !!a.founding_member_at,
              full_name: a.full_name,
              birth_date: a.birth_date,
              gender: a.gender,
              activities: a.activities,
              whatsapp: a.whatsapp,
              uf: a.uf,
              home_city: a.home_city,
            }
          : undefined,
      founders: panel ? await q(sql`select id,sponsor_id as sponsor,email,to_char(invited_at at time zone 'America/Sao_Paulo','DD/MM/YYYY HH24:MI') as invited,paid_from::text as paid,message,details from contact_requests where sponsor_id is not null order by created_at desc`):undefined,
      attended: panel ? await q(sql`select id,sponsor_id as sponsor,email,subject,message,whatsapp,details,quote,
        to_char(created_at at time zone 'America/Sao_Paulo','DD/MM/YYYY HH24:MI') received
        from contact_requests where resolved_at is not null and details is not null and subject=${sponsorSubject} order by resolved_at desc`) : undefined,
      requests: panel
        ? await q(
            sql`select id,sponsor_id as sponsor,email,subject,message,whatsapp,details,quote,report_post,to_char(created_at at time zone 'America/Sao_Paulo','DD/MM/YYYY HH24:MI') received from contact_requests where resolved_at is null order by created_at limit 100`,
          )
        : undefined,
      sources: panel
        ? await q(
            sql`select id,url,title from radar_sources s where not dismissed and not exists(select 1 from radar_events e where e.website=s.url) order by found desc limit 50`,
          )
        : undefined,
      moderation: panel ? await moderation() : undefined,
      partners: data.partners.map((p) => ({
        ...p,
        logo: media(p.logo),
        ...(!panel ? { fee: undefined, clicks: 0, issued: 0, used: 0 } : {}),
      })),
      slots: data.slots.map((s) => ({ ...s, banner: media(s.banner, true) })),
    };
  }
  if (action === "sign") {
    check(admin && b.logo === true, "Envio indisponível.");
    await quota("logos", 30);
    return sign("logos", true);
  }
  if (["joinGoal", "markGoal", "undoGoal"].includes(action)) {
    check(a, "Entre na MOVVA para participar.");
    return personal(action, b.id, a.id, day);
  }
  if (["participate", "use"].includes(action)) {
    check(a, "Entre na MOVVA para participar.");
    return participate(action, b.id, a.id, c.id);
  }
  check(admin, "Entre no painel.");
  if(action==="mergeRadar") return mergeDrafts(id.parse(b.keep),id.parse(b.archive));
  if(action==="retryRadar"){
    const task=z.string().max(180).parse(b.task);
    check((await radarHealth(day)).issues.some(r=>r.retry && r.task===task),"Consulta indisponível ou já concluída.");
    await quota("retryRadar",8);
    const {run}=await import("../../../scripts/radar-run");
    return run(task);
  }
  if(action.startsWith("founder")) return founderAction(action,b,quota);
  if (action === "saveClubSource") {
    const note = z.string().trim().min(6).max(320).parse(b.note);
    const name = z.string().trim().min(2).max(100).parse(b.name);
    const saved = await one(sql`with picked as (
      update radar_drafts set dismissed=true where id=${id.parse(b.id)} and not dismissed and category='Grupo de corrida' and payload->>'url' like 'https://%' and payload->>'city' is not null returning payload
    ) insert into run_clubs(name,city,note,url) select ${name},payload->>'city',${note},payload->>'url' from picked returning name`);
    check(saved, "Grupo indisponível.");
    return {};
  }
  if (action === "draft") {
    const draft = id.parse(b.id);
    if (b.publish === true) {
      const note = z.string().trim().min(8).max(460).parse(b.note);
      const published = await one(sql`with picked as (
        update radar_drafts set dismissed=true where id=${draft} and not dismissed and category='Síntese' returning payload
      ) update radar_events e set info=jsonb_set(e.info,'{summary}',to_jsonb(${note}::text))
        from picked where e.id=(picked.payload->>'target')::uuid returning e.id`);
      check(published, "Resumo indisponível.");
    } else
      await q(sql`update radar_drafts set dismissed=true where id=${draft}`);
    return {};
  }
  if (action === "reopenRequest") {
    await q(sql`update contact_requests set resolved_at=null where id=${id.parse(b.id)} and subject=${sponsorSubject} and details is not null`);
    return {};
  }
  if (action === "removeReported") return removeReported(b.id);
  if (action === "resolveRequest") {
    await q(
      sql`update contact_requests set resolved_at=now() where id=${id.parse(b.id)} and resolved_at is null`,
    );
    return {};
  }
  if (action === "dismissSource") {
    await q(
      sql`update radar_sources set dismissed=true where id=${id.parse(b.id)}`,
    );
    return {};
  }
  if (action === "moderateOpinion") {
    const status = z.enum(["approved", "rejected"]).parse(b.status);
    check(
      await one(
        sql`update event_reviews set status=${status} where id=${id.parse(b.id)} and (status='pending' or (status='approved' and ${status}::text='rejected')) returning id`,
      ),
      "Avaliação indisponível.",
    );
    return {};
  }
  if (action === "analyzeFeedback") {
    await quota("feedback", 30);
    return classifyComments(b.raw);
  }
  if (action === "publishFeedback") return publishFeedback(b, day);
  if (action === "withdrawFeedback") {
    await q(sql`delete from event_feedback where id=${id.parse(b.id)}`);
    return {};
  }
  if (action === "parse")
    return readEvent(z.string().min(10).max(4000).parse(b.text), day);
  if (action === "event") {
    const e = eventInput.parse(b);
    const wa=registrationLink(b.registrationWhatsapp);
    if(b.registrationWhatsapp){
      check(wa,"Use o link oficial de inscrição do WhatsApp, com DDI e DDD ou convite válido.");
      check(b.verifiedWhatsapp==="on","Confirme o link na divulgação oficial.");
    }
    const cancellation = e.registration === "Cancelado" && typeof b.cancelNotice === "string"
      ? { notice: z.string().trim().max(450).parse(b.cancelNotice), url: raceSchema.website.parse(b.cancelUrl) }
      : null;
    const draft = b.draft ? id.parse(b.draft) : null;
    if (draft)
      check(
        await one(
          sql`select id from radar_drafts where id=${draft} and not dismissed`,
        ),
        "Sugestão já processada.",
      );
    const duplicate = await one(
      sql`select id from radar_events where id is distinct from ${b.id ? id.parse(b.id) : null}::uuid and (lower(title)=lower(${e.title}) and starts::date=${e.starts}::timestamp::date or (${e.website}<>'' and website=${e.website} and starts::date=${e.starts}::timestamp::date))`,
    );
    check(!duplicate, "Esta prova já está na agenda.");
    check(datesOk(e), datesMessage);
    const saved = await one(
      sql`insert into radar_events(id,title,city,sport,place,starts,kind,details,organizer,price,registration,website,opens,closes,ends,checked) values(coalesce(${id.optional().parse(b.id) ?? null}::uuid,gen_random_uuid()),${e.title},${e.city},${e.sport},${e.place},${e.starts},${e.kind},${e.details},${e.organizer},${e.price},${e.registration},${e.website},${e.opens},${e.closes},${e.ends},${day}) on conflict(id) do update set title=excluded.title,city=excluded.city,sport=excluded.sport,place=excluded.place,starts=excluded.starts,kind=excluded.kind,details=excluded.details,organizer=excluded.organizer,price=excluded.price,registration=excluded.registration,website=excluded.website,opens=excluded.opens,closes=excluded.closes,ends=excluded.ends,checked=excluded.checked returning id`,
    );
    if(typeof b.registrationWhatsapp==="string"){
      await q(sql`update radar_events set info=case when ${wa}::text='' then info-'whatsapp' else info||jsonb_build_object('whatsapp',${wa}::text) end where id=${saved.id}`)
    }
    if (cancellation?.notice || cancellation?.url) {
      await q(sql`update radar_events set info=info||jsonb_build_object('cancellation',${JSON.stringify(cancellation)}::jsonb) where id=${saved.id}`);
    } else if (b.id && (e.registration !== "Cancelado" || cancellation)) {
      await q(sql`update radar_events set info=info-'cancellation' where id=${saved.id} and info ? 'cancellation'`);
    }
    if (typeof b.sponsoredUntil === "string") {
      const until = b.sponsoredUntil
        ? z.iso.date().parse(b.sponsoredUntil)
        : null;
      await q(
        sql`update radar_events set info=case when ${until}::date is null then info-'sponsoredUntil' else info||jsonb_build_object('sponsoredUntil',${until}::text) end where id=${saved.id}`,
      );
    }
    if (typeof b.highlight === "string") {
      // Edited in the panel: no longer marked as AI; cleared means "do not suggest again".
      const h = z
        .string()
        .max(160)
        .parse(b.highlight)
        .replace(/\s+/g, " ")
        .trim();
      await q(
        sql`update radar_events set info=case when ${h}='' and info ? 'highlight' then (info-'highlight'-'highlightAi'-'highlightType')||'{"noHighlight":true}'::jsonb when ${h}='' then info when info->>'highlight' is distinct from ${h} then (info-'noHighlight'-'highlightType')||jsonb_build_object('highlight',${h}::text,'highlightAi',false) else info end where id=${saved.id}`,
      );
    }
    if (draft)
      await q(sql`update radar_drafts set dismissed=true where id=${draft}`);
    if (b.id && !e.starts.endsWith("T00:00"))
      await q(
        sql`update radar_events set info=info-'unknown' where id=${id.parse(b.id)}`,
      );
  } else if (action === "quoteRequest") {
    return quoteRequest(id.parse(b.id));
  } else if (action === "highlights") {
    await quota("highlights", 12);
    return enrichRaces(q,day,z.array(editorial).max(12).parse(b.notes ?? []));
  } else if (action === "partner") {
    const pid = b.id ? id.parse(b.id) : null;
    const logo = b.image
      ? await verify(b.image, "logos", true)
      : (await one(sql`select logo from sponsors where id=${pid}`))?.logo;
    const fee = b.fee ? raceSchema.price.parse(b.fee) : null;
    await q(
      sql`with p as(insert into sponsors(id,name,category,logo,master,fee) values(coalesce(${pid}::uuid,gen_random_uuid()),${value.parse(b.name)},${value.parse(b.category)},${logo || ""},${!!b.master},${fee}) on conflict(id) do update set fee=excluded.fee,name=excluded.name,category=excluded.category,logo=excluded.logo,master=excluded.master returning id) insert into coupons(sponsor,benefit,active) select id,${b.benefit ? value.parse(b.benefit) : ""},${!!b.active} from p on conflict(sponsor) do update set benefit=excluded.benefit,active=excluded.active`,
    );
  } else throw new Notice("Operação inválida.");
  return {};
}
export async function POST(req: Request) {
  try {
    // Main domain plus EXTRA_ORIGINS (comma-separated), e.g. the old Railway address,
    // so PWAs installed from it keep working.
    const allowed = [
      process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin,
      ...(process.env.EXTRA_ORIGINS || "").split(","),
    ]
      .filter((v): v is string => !!v)
      .map((v) => new URL(v.trim()).origin);
    check(
      (allowed.includes(req.headers.get("origin") || "") ||
        (process.env.NODE_ENV !== "production" &&
          /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(
            req.headers.get("origin") || "",
          ))) &&
        req.headers.get("content-type") === "application/json",
      "Origem inválida.",
    );
    check(
      Number(req.headers.get("content-length")) < 24000,
      "Dados muito grandes.",
    );
    return Response.json(await handle(await req.json(), req.headers), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e: any) {
    const duplicate = (e.cause?.code || e.code) === "23505";
    const error =
      e instanceof Notice
        ? e.message
        : e instanceof z.ZodError
          ? "Confira os campos informados."
          : duplicate
            ? "Treino, categoria ou patrocinador master já cadastrado."
            : "Falha no serviço. Confira a configuração ou tente novamente.";
    return Response.json({ error }, { status: 400 });
  }
}
