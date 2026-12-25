import { useEffect, useState } from "react";
import { api } from "../../lib/shared";

type Count = { detail: string; devices: number; times: number };
type Step = { step: string; devices: number };
type Report = {
  devices: number; opens: number; begun: number; done: number; existing: number; stopped: number; going: number;
  funnel: Step[]; stops: Step[]; times: { step: string; ms: number }[];
  fills: Count[]; fields: Count[]; auth: Count[]; acts: Count[]; install: Count[];
  screens: { screen: string; times: number; devices: number }[];
  problems: (Count & { kind: string; build: string; last: string })[];
  platforms: { platform: string; devices: number }[];
  back: { d1of: number; d1: number; d7of: number; d7: number };
  since: string | null;
};
const n = (v: number) => v.toLocaleString("pt-BR");
const often = (v: number) => n(v) + (v === 1 ? " vez" : " vezes");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + "%" : "–");
const time = (ms?: number) => (ms == null ? "" : ms < 60000 ? Math.max(1, Math.round(ms / 1000)) + " s" : Math.floor(ms / 60000) + " min " + Math.round((ms % 60000) / 1000) + " s");
const steps: [string, string][] = [
  ["inicio", "Abertura"], ["saude", "Apple Saúde (só iPhone)"], ["nome", "Nome"], ["nascimento", "Nascimento"], ["genero", "Gênero"],
  ["cidade", "Estado e cidade"], ["objetivo", "Objetivo"], ["nivel", "Nível"], ["medidas", "Altura e peso"], ["local", "Local de treino"],
  ["equipamentos", "Equipamentos"], ["rotina", "Tempo por treino"], ["resumo", "Resumo do plano"], ["cadastro", "Criar conta"],
];
const names: Record<string, string> = {
  ...Object.fromEntries(steps), entrar: "Entrar na conta",
  hub: "Início", home: "Treino", week: "Plano da semana", events: "Radar", community: "Comunidades", goals: "Desafios", club: "Meu clube", profile: "Perfil", chat: "Coach", checkin: "Check-in", health: "Saúde", log: "Histórico", record: "Registro de treino", run: "Corrida ou caminhada", settings: "Ajustes", setup: "Ajustar plano", watch: "Relógio", pro: "Área do profissional",
  "app-ios": "App do iPhone", "app-android": "App do Android", "web-android": "Android no navegador", "pwa-android": "Android instalado", "web-ios": "iPhone no Safari", "pwa-ios": "iPhone na tela inicial", "web-outro": "Outro navegador", "pwa-outro": "Outro instalado",
  "treino-iniciou": "Iniciou treino", "treino-salvou": "Salvou treino", view: "Abriu prova", rate: "Avaliou prova", saveEvent: "Salvou prova", teamDetail: "Abriu comunidade", teamJoin: "Entrou em comunidade", teamLeave: "Saiu de comunidade", teamSave: "Criou ou editou comunidade", teamRun: "Criou encontro", teamCheck: "Confirmou presença",
  joinGoal: "Entrou em desafio", markGoal: "Marcou dia do desafio", participate: "Participou de campanha", use: "Usou cupom", coachAsk: "Perguntou ao coach", shareFriend: "Convidou amigo", shareTeam: "Compartilhou comunidade", shareAthlete: "Compartilhou perfil",
  raceCalendar: "Pôs prova na agenda", organizer: "Abriu site da prova", raceFind: "Buscou prova com IA", racePrep: "Preparação de prova", friendClaim: "Informou quem convidou", athleteSave: "Editou perfil", athletePhoto: "Trocou foto", homeCity: "Salvou cidade", logout: "Saiu da conta", battleCreate: "Criou batalha", battleJoin: "Entrou em batalha",
  resume: "Abrir a conta", register: "Criar conta", signIn: "Entrar", apple: "Apple", google: "Google", social: "Apple ou Google", ecosystem: "Atualizar dados", weather: "Clima", past: "Provas passadas", teams: "Lista de comunidades", onboarded: "Concluir cadastro",
  full_name: "Nome completo", email: "E-mail", email_confirm: "Confirmação do e-mail", password: "Senha", terms: "Termos",
};
const reasons: Record<string, string> = {
  ok: "deu certo", pulou: "pulou", cancelou: "cancelou", conexao: "sem conexão", campo: "campo com problema", dados: "dados recusados", "conta-existe": "conta já existe", "senha-ou-limite": "e-mail ou senha errados", senha: "senha", email: "e-mail", termos: "termos", cidade: "cidade", sessao: "sessão expirada", recusado: "recusado pelo servidor", "falta-dado": "pediu mais dados",
  vazio: "deixou vazio", diferente: "e-mails diferentes", "sem-arroba": "faltou o @", curta: "senha curta", "nao-aceitou": "não aceitou", invalido: "formato inválido",
};
const label = (k: string) => names[k] ?? k;
const pair = (d: string) => {
  const [k, r] = d.split(":");
  return label(k) + (r ? " · " + (reasons[r] ?? r) : "");
};
function Box({ title, note, empty, children }: { title: string; note?: string; empty?: string | false; children?: React.ReactNode }) {
  return <div className="deskBox"><h3>{title}</h3>{note && <p>{note}</p>}{empty ? <p>{empty}</p> : children}</div>;
}
const Bar = ({ name, value, part, of }: { name: string; value: string; part: number; of: number }) => (
  <div className="deskRow"><span>{name}</span><b>{value}</b><i><u style={{ width: Math.min(100, (part / Math.max(of, 1)) * 100) + "%" }} /></i></div>
);

// Por onde as pessoas passam no app, onde param e o que dá errado. Aparelhos, nunca nomes.
export default function Journey() {
  const [days, period] = useState(7), [from, pick] = useState(""), [data, set] = useState<Report>(), [fail, failed] = useState(false), [rev, again] = useState(0);
  useEffect(() => {
    let live = true;
    set(undefined); failed(false);
    api("journeyReport", { days, from }).then((r) => live && set(r), () => live && failed(true));
    return () => { live = false; };
  }, [days, from, rev]);
  const controls = (
    <div className="deskFilters">
      <select aria-label="Período" value={days} onChange={(e) => period(+e.target.value)}><option value={1}>Últimas 24 horas</option><option value={7}>7 dias</option><option value={30}>30 dias</option></select>
      <select aria-label="Onde" value={from} onChange={(e) => pick(e.target.value)}><option value="">Todos os aparelhos</option><option value="app">App do iPhone</option><option value="app-android">App do Android</option><option value="web-android">Android no navegador</option><option value="web-ios">iPhone no navegador</option></select>
      <button onClick={() => again(rev + 1)}>Atualizar</button>
    </div>
  );
  if (fail) return <>{controls}<p role="alert">Não foi possível abrir a jornada.</p></>;
  if (!data) return <>{controls}<p role="status">Consultando a jornada…</p></>;
  const at = (rows: Step[], k: string) => rows.find((r) => r.step === k)?.devices ?? 0;
  const spent = (k: string) => data.times.find((t) => t.step === k)?.ms;
  const worst = [...data.stops].sort((a, b) => b.devices - a.devices)[0];
  const filled = ["saude", "nome", "nascimento", "genero", "cidade", "medidas"].map((k) => ({ k, ok: data.fills.find((f) => f.detail === k + ":ok")?.devices ?? 0, skip: data.fills.find((f) => f.detail === k + ":pulou")?.devices ?? 0 })).filter((f) => f.ok + f.skip);
  const wrong = data.fields.filter((f) => !f.detail.endsWith(":ok")).sort((a, b) => b.devices - a.devices);
  const inst = (k: string) => data.install.find((i) => i.detail === k)?.devices ?? 0;
  return (
    <>
      {controls}
      <Box title="Resumo do cadastro" note={data.since ? `Medindo desde ${new Date(data.since).toLocaleDateString("pt-BR")}. Conta aparelhos, sem identificar pessoas.` : undefined} empty={!data.devices && "Nenhum registro neste período."}>
        <Bar name="Começaram o cadastro" value={n(data.begun)} part={data.begun} of={data.begun} />
        <Bar name="Terminaram" value={`${n(data.done)} · ${pct(data.done, data.begun)}`} part={data.done} of={data.begun} />
        <Bar name="Entraram em conta que já existia" value={n(data.existing)} part={data.existing} of={data.begun} />
        <Bar name="Pararam no meio" value={`${n(data.stopped)} · ${pct(data.stopped, data.begun)}`} part={data.stopped} of={data.begun} />
        {!!data.going && <Bar name="Ainda preenchendo" value={n(data.going)} part={data.going} of={data.begun} />}
        {worst && <p>Onde mais param: <b>{label(worst.step)}</b>, {n(worst.devices)} {worst.devices === 1 ? "aparelho" : "aparelhos"}.</p>}
      </Box>
      <div className="deskGrid equal">
        <Box title="Etapa por etapa" note="Quantos chegaram, quantos pararam ali e o tempo mais comum na tela." empty={!data.begun && "Ninguém começou o cadastro neste período."}>
          {steps.filter(([k]) => at(data.funnel, k)).map(([k, name]) => (
            <Bar key={k} name={name + (spent(k) != null ? ` · ${time(spent(k))}` : "")} value={`${n(at(data.funnel, k))}${at(data.stops, k) ? ` · ${n(at(data.stops, k))} pararam` : ""}`} part={at(data.funnel, k)} of={data.begun} />
          ))}
        </Box>
        <Box title="Campos opcionais" note="Preencheram ou pularam." empty={!filled.length && "Sem dados neste período."}>
          {filled.map((f) => <Bar key={f.k} name={label(f.k)} value={`${pct(f.ok, f.ok + f.skip)} preencheram`} part={f.ok} of={f.ok + f.skip} />)}
        </Box>
        <Box title="Problemas nos campos" note="Aparelhos que viram cada aviso ao criar conta ou entrar." empty={!wrong.length && "Nenhum aviso neste período."}>
          {wrong.map((f) => { const [form, rest] = f.detail.split("."); return <Bar key={f.detail} name={pair(rest ?? form) + (form === "entrar" ? " (ao entrar)" : "")} value={n(f.devices)} part={f.devices} of={wrong[0].devices} />; })}
        </Box>
        <Box title="Tentativas de criar conta ou entrar" empty={!data.auth.length && "Nenhuma tentativa neste período."}>
          {data.auth.map((f) => <Bar key={f.detail} name={pair(f.detail)} value={n(f.times)} part={f.times} of={data.auth[0].times} />)}
        </Box>
        <Box title="Telas mais usadas" note="Aparelhos, aberturas e tempo mais comum." empty={!data.screens.length && "Nenhuma tela aberta neste período."}>
          {data.screens.map((s) => <Bar key={s.screen} name={label(s.screen) + (spent(s.screen) != null ? ` · ${time(spent(s.screen))}` : "")} value={`${n(s.devices)} · ${often(s.times)}`} part={s.devices} of={data.screens[0].devices} />)}
        </Box>
        <Box title="O que fazem no app" empty={!data.acts.length && "Nenhuma ação neste período."}>
          {data.acts.map((a) => <Bar key={a.detail} name={pair(a.detail)} value={`${n(a.devices)} · ${often(a.times)}`} part={a.devices} of={data.acts[0].devices} />)}
        </Box>
        <Box title="Erros" note="Falhas de conexão, recusas do servidor e defeitos do app." empty={!data.problems.length && "Nenhum erro neste período."}>
          {data.problems.map((p) => <Bar key={p.kind + p.detail} name={p.kind === "crash" ? `Defeito ${p.detail} (versão ${p.build})` : pair(p.detail)} value={`${n(p.devices)} · ${often(p.times)}`} part={p.devices} of={data.problems[0].devices} />)}
        </Box>
        <Box title="Voltam ao app" note="Últimos 37 dias.">
          <Bar name="No dia seguinte" value={`${n(data.back.d1)} de ${n(data.back.d1of)} · ${pct(data.back.d1, data.back.d1of)}`} part={data.back.d1} of={data.back.d1of} />
          <Bar name="Na primeira semana" value={`${n(data.back.d7)} de ${n(data.back.d7of)} · ${pct(data.back.d7, data.back.d7of)}`} part={data.back.d7} of={data.back.d7of} />
        </Box>
        <Box title="Onde usam" empty={!data.platforms.length && "Sem dados neste período."}>
          {data.platforms.map((p) => <Bar key={p.platform} name={label(p.platform)} value={n(p.devices)} part={p.devices} of={data.devices} />)}
        </Box>
        <Box title="Convite para instalar" note="Só na versão do navegador." empty={!data.install.length && "Ninguém viu o convite neste período."}>
          {[["viu", "Viram"], ["tocou", "Tocaram em Instalar"], ["instalou", "Instalaram (Android)"], ["agora-nao", "Agora não"]].map(([k, name]) => <Bar key={k} name={name} value={n(inst(k))} part={inst(k)} of={inst("viu")} />)}
        </Box>
      </div>
    </>
  );
}
