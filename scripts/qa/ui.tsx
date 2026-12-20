import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup as render } from "react-dom/server";
import { RaceDetails } from "../../app/Events";
import type { EventItem } from "../../lib/shared";
import { DateField } from "../../app/Calendar";
import CancelledBadge from "../../app/CancelledBadge";
import { LegalLinks } from "../../app/LegalLinks";
import { Campus, rooms, transitions, type Seat } from "../../app/admin/Campus";
import { actor, advance, places } from "../../app/admin/loftMotion";

test("Sede • reproduz tarefa breve sem atribuir atividade ao histórico", () => {
  const rows: Seat[] = [
    {
      seat: "studio",
      started: "2032-01-01T12:00:00Z",
      ended: "2032-01-01T12:00:01Z",
      state: "finished",
    },
  ];
  assert.equal(transitions(rows)[0].motion, undefined);
  const brief = transitions(rows, []);
  assert.equal(brief[0].motion, "mvBrief");
  assert.deepEqual(transitions(rows, brief), brief);
  assert.equal(
    transitions(rows, [{ ...rows[0], ended: null, state: "running" }])[0]
      .motion,
    "mvReturn",
  );
});

test("Sede • oito salas, atividades simultâneas e controles acessíveis", () => {
  const html = render(
    <Campus
      seats={["studio", "growth"].map((seat) => ({
        seat,
        started: "2032-01-01T12:00:00Z",
        ended: null,
        state: "running",
      }))}
      selected={0}
      pick={() => {}}
    />,
  );
  assert.equal(html.match(/<button/g)?.length, 8);
  assert.equal(html.match(/data-state="running"/g)?.length, 2);
  for (const [, name] of rooms)
    assert.ok(html.includes('aria-label="' + name + " · "));
});

test("Loft • oito trajetos, poses de trabalho, retorno e movimento reduzido", () => {
  for (const [i, [x, y]] of places.entries()) {
    const a = actor(i);
    for (let tick = 0; tick < 240; tick++) {
      advance(a, tick / 24, 1 / 24, tick < 96, "", false);
      assert.ok(a.frame >= 0 && a.frame < 32);
      if (tick === 95) {
        assert.deepEqual([a.x, a.y], [x, y]);
        assert.ok(a.frame >= 20);
      }
    }
    assert.notEqual(a.x, x);
    advance(a, 11, 0, true, "", true);
    assert.deepEqual([a.x, a.y], [x, y]);
    const b = actor(i);
    advance(b, 1, 1 / 24, false, "end", false);
    advance(b, 4, 1 / 24, false, "end", false);
    assert.ok(b.brief < 4);
  }
});

test("Calendário: rótulo associado, diálogo fechado e horário local", () => {
  const html = render(
    <DateField
      name="starts"
      label="Largada"
      time
      defaultValue="2032-02-29T06:30"
    />,
  );
  const id = html.match(/<label for="([^"]+)">Largada/)?.[1];
  assert.ok(id && html.includes('id="' + id + '"'));
  for (const part of [
    'aria-label="Abrir calendário de Largada"',
    'aria-expanded="false"',
    'aria-haspopup="dialog"',
    'value="29/02/2032"',
    'value="06:30"',
    'value="2032-02-29T06:30"',
  ])
    assert.ok(html.includes(part), part);
});
test("Cancelamento é textual para prova e treino", () => {
  for (const [kind, text] of [
    ["Prova", "Cancelada"],
    ["Treino", "Cancelado"],
  ]) {
    const html = render(<CancelledBadge kind={kind} />);
    assert.ok(html.includes(text) && html.includes('aria-hidden="true"'));
  }
});
test("Rodapé com links legais, contato e parceiros", () => {
  const html = render(<LegalLinks />);
  for (const path of ["termos", "privacidade", "contato", "parceiros"])
    assert.ok(html.includes('href="/' + path + '"'), path);
});

test("Avaliação da prova vem antes dos dados e só aparece após o término confirmado", () => {
  const renderRace = (patch: Partial<EventItem> = {}, name = "") => {
    const event: EventItem = {
      id: "teste", title: "Etapa local", kind: "Prova", starts: "2020-01-01T07:00",
      ends: "2020-01-01T09:00", city: "Araruama", place: "Centro", sport: "Corrida",
      details: "", organizer: "", feedback: [], sample: false, price: null,
      website: "https://example.org", registration: "A confirmar", opens: null,
      closes: null, checked: "2020-01-01", ...patch,
    };
    return render(
      <RaceDetails event={event} name={name} join={() => {}}>
        <p>Dados da prova</p>
      </RaceDetails>,
    );
  };
  assert.match(renderRace(), /Entrar para avaliar.*Dados da prova.*Página da prova/s);
  assert.match(renderRace({}, "Atleta"), /Buscando avaliação.*Dados da prova/s);
  for (const patch of [
    { kind: "Treino" }, { registration: "Cancelado" as const },
    { info: { unconfirmed: true } }, { ends: "2099-01-01T10:00" },
    { starts: "2099-01-01T07:00", ends: null },
  ]) {
    const page = renderRace(patch);
    assert.doesNotMatch(page, /Avaliações da prova|Entrar para avaliar/);
    assert.match(page, /Dados da prova/);
  }
});
