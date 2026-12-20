import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup as render } from "react-dom/server";
import { DateField } from "../../app/Calendar";
import CancelledBadge from "../../app/CancelledBadge";
import { LegalLinks } from "../../app/LegalLinks";
import { Campus, rooms, transitions, type Seat } from "../../app/admin/Campus";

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
  assert.equal(html.match(/role="button"/g)?.length, 8);
  assert.equal(html.match(/class="mvAtDesk"/g)?.length, 2);
  for (const [, name] of rooms)
    assert.ok(html.includes('aria-label="' + name + " · "));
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
