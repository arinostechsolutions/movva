import { observe } from "./activity";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { one, q } from "./db";
import { growth } from "./growth";
import { creativeSummary, editions } from "./creative-store";
import { osOverview } from "./os";
import { check,today } from "./shared";

const policy = z.object({
  revision: z.number().int().positive(),
  paused: z.boolean(),
  focus: z.enum(["accounts", "activation", "partners"]),
});
export type Policy = z.infer<typeof policy>;
type Signals = {
  accounts: number;
  published: number;
  ambassadors: number;
  applications: number;
  leads: number;
  pilots: number;
  cold: number;
  radar_queue: number;
  week: number;
  previous: number;
  referred: number;
  visits: number;
  opens: number;
  done: number;
  complete: boolean;
  participations: number;
};
export function decide(focus: Policy["focus"], s: Signals) {
  const missing = Math.max(0, 1000 - s.accounts);
  const conversion = s.complete && s.opens >= 30 && s.done * 4 < s.opens;
  const source = s.published > 0 && (s.referred > 0 || s.previous <= s.week);
  const key =
    focus === "partners"
      ? s.cold || s.pilots
        ? "pilot"
        : "sale"
      : focus === "activation" || !missing
        ? "challenge"
        : conversion
          ? "form"
          : source
            ? "invite"
            : "race";
  const options = {
    invite: [
      "Mobilizar embaixadores",
      "Perfis públicos disponíveis. Preparar Stories com o convite individual.",
      "Qual vai ser sua próxima corrida? Eu uso a MOVVA para encontrar provas na Região dos Lagos. Crie sua conta grátis pelo meu link e escolha uma comigo!",
      "Adicionar o link individual do embaixador. Medir cadastros indicados.",
    ],
    race: [
      "Atrair pela agenda",
      "Usar a busca de provas como porta de entrada para novos cadastros.",
      "Quanto custa correr na Região dos Lagos? Compare as provas na MOVVA e crie sua conta grátis para salvar as favoritas.",
      "Mostrar a agenda com filtro de preço. Medir novos cadastros.",
    ],
    form: [
      "Simplificar a entrada",
      "Menos de uma conclusão para quatro aberturas registradas. Testar uma chamada direta.",
      "Quer salvar sua próxima corrida? Crie sua conta grátis na MOVVA e toque no coração da prova.",
      "Demonstrar o cadastro. Comparar aberturas e conclusões.",
    ],
    challenge: [
      "Ativar pelo desafio",
      missing
        ? "Prioridade definida na estratégia."
        : "Meta alcançada. Priorizar a primeira participação.",
      "Seu próximo desafio começa com um toque. Abra a MOVVA, escolha um desafio e toque em Participar.",
      "Mostrar Desafios. Medir participações.",
    ],
    pilot: [
      "Reativar campanhas",
      "Revisar as campanhas em teste ou sem resgate.",
      "Já conferiu seus benefícios na MOVVA? Abra o Clube e veja as ofertas disponíveis.",
      "Conferir validade dos benefícios e medir resgates.",
    ],
    sale: [
      "Preparar parcerias",
      s.leads
        ? "Priorizar pedidos abertos."
        : "Preparar apresentação do programa.",
      "Sua marca pode apoiar quem se movimenta na Região dos Lagos. Patrocine um desafio na MOVVA e acompanhe a participação.",
      "Demonstrar o painel. Medir pedidos de parceria.",
    ],
  };
  const [title, reason, draft, measure] = options[key];
  const owner = {
    invite: 3,
    race: 7,
    form: 6,
    challenge: 1,
    pilot: 5,
    sale: 2,
  }[key];
  const team = [
    [title, reason],
    [
      s.week + " novos",
      "Cadastros em 7 dias completos contra " +
        s.previous +
        " nos 7 anteriores. " +
        (s.week < s.previous ? "Rever alcance." : "Acompanhar ritmo."),
    ],
    [
      s.leads + " pedidos",
      s.leads
        ? "Separar propostas de patrocínio para análise."
        : "Manter apresentação comercial preparada.",
    ],
    [
      s.published + " públicos",
      s.published +
        " de " +
        s.ambassadors +
        " perfis ativos publicados. " +
        s.referred +
        " cadastros indicados em 7 dias. " +
        s.applications +
        " candidaturas pendentes.",
    ],
    ["Story pronto", measure],
    [
      s.cold + " sem resgate",
      s.pilots +
        " pilotos na janela de revisão. " +
        s.cold +
        " campanhas sem resgate em 14 dias.",
    ],
    [
      s.opens + " aberturas",
      s.visits +
        " visitas sem login, " +
        s.opens +
        " aberturas e " +
        s.done +
        " conclusões em 7 dias. Eventos agregados. " +
        (!s.complete || s.opens < 30
          ? "Base curta para mudar a estratégia."
          : ""),
    ],
    [
      s.radar_queue + " na fila",
      "Conferir os itens pendentes do Radar antes de divulgar provas específicas.",
    ],
  ];
  return { focus, key, title, reason, draft, measure, owner, team, s, missing };
}
export type Plan = ReturnType<typeof decide>;
const slot = sql`floor(extract(epoch from now())/3600)::bigint`;
export async function runOffice() {
  const p = await one(
    sql`select *,${slot} as hour from office_policy where not paused and not exists(select from office_rounds r where r.revision=office_policy.revision and slot=${slot})`,
  );
  if (!p) return;
  return observe("strategy", async () => {
    const {
      current: c,
      windows: [, w, b],
    } = await growth();
    const m = w.metrics || {};
    const {
      accounts,
      published,
      ambassadors,
      applications,
      leads,
      pilots,
      cold,
      radar_queue,
    } = c;
    const plan = decide(p.focus, {
      accounts,
      published,
      ambassadors,
      applications,
      leads,
      pilots,
      cold,
      radar_queue,
      week: w.accounts,
      previous: b.accounts,
      referred: w.referred,
      visits: m.funnelVisit || 0,
      opens: m.funnelOpen || 0,
      done: m.funnelDone || 0,
      complete: !!c.metrics_since && c.metrics_since <= w.start,
      participations: w.participations + w.personal,
    });
    if(process.env.MOVVA_OS==="1"){
      const control=await one(sql`select priorities from os_control where id=1 and last_read>now()-interval '1 hour'`);
      for(const [area,agent] of [["Técnico",6],["Marketing",4]] as const){
        const item=control?.priorities.find((p:{area:string})=>p.area===area);
        if(item)plan.team[agent]=[item.priority+" · "+area,item.title];
      }
    }
    return one(
      sql`insert into office_rounds(slot,revision,plan) select ${p.hour},revision,${JSON.stringify(plan)}::jsonb from office_policy where revision=${p.revision} and not paused and ${slot}=${p.hour} on conflict do nothing returning revision`,
    );
  });
}
export async function officeBrief() {
  const r = await one(
    sql`select plan from office_rounds join office_policy using(revision) where not paused and slot=${slot}`,
  );
  const market=await one(sql`select report from market_reports join office_policy using(revision) where ready and not paused and created>now()-interval '24 hours' order by created desc limit 1`)
  const a: Plan = r?.plan;
  return a
    ? a.title +
        " · " +
        a.reason +
        " Rascunho interno: " +
        a.draft +
        " " +
        a.measure + (market?" Discovery · "+market.report.action+" Materiais no Escritório.":"")+"\n"+await creativeSummary()
    : "";
}
export async function office(input?: unknown) {
  if (input) {
    const p = policy.parse(input);
    const updated = await one(
      sql`update office_policy set revision=revision+1,paused=${p.paused},focus=${p.focus} where revision=${p.revision} returning revision`,
    );
    check(updated, "Estratégia alterada em outra janela. Atualize o painel.");
    if (!p.paused) await runOffice();
  }
  const config = await one(sql`select * from office_policy`);
  const rounds = await q(
    sql`select revision,created_at,plan from office_rounds order by slot desc, revision desc limit 8`,
  );
  const reports=await q(sql`select report,created,day::text as day,ready,revision,image is not null as media from market_reports order by day desc,revision desc limit 7`)
  return { config, rounds,os:process.env.MOVVA_OS==="1"?await osOverview():null,creative:await editions(),day:today(),reports:reports.map(({report,...meta})=>({...report,...meta,delta:(rounds[0]?.plan?.s.accounts??report.baseline)-report.baseline})) };
}
