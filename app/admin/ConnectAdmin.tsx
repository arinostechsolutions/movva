"use client";
import { useState } from "react";
import { Panel, Statement, rule } from "../connect/Panel";
export default function ConnectAdmin() {
  const [selected, select] = useState("");
  return (
    <Panel admin>
      {(data, save) => {
        const m = data.members.find((x) => x.athlete === selected);
        return (
          <>
            <p>
              Habilite uma conta existente pelo e-mail. Confira a identidade
              antes de liberar. Cada indicação mantém sua regra original. Pausar
              bloqueia novas indicações e preserva o extrato.
            </p>
            <label>
              Participante
              <select value={selected} onChange={(e) => select(e.target.value)}>
                <option value="">Todos · cadastrar participante</option>
                {data.members.map((x) => (
                  <option key={x.athlete} value={x.athlete}>
                    {x.name} · {x.email} · {rule(x)}
                    {!x.active && " · Pausado"}
                  </option>
                ))}
              </select>
            </label>
            <form
              key={selected}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form);
                const rate = Math.round(Number(f.get("rate")) * 100),
                  months = Number(f.get("months")),
                  active = f.has("active");
                if (
                  await save("connectMember", {
                    id: m?.athlete,
                    email: f.get("email"),
                    rate,
                    months,
                    active,
                  })
                )
                  if (!m) form.reset();
              }}
            >
              {!m && (
                <label>
                  E-mail da conta
                  <input type="email" name="email" required />
                </label>
              )}
              <label>
                Comissão (%)
                <input
                  type="number"
                  min="0.01"
                  max="100"
                  step="0.01"
                  name="rate"
                  required
                  placeholder="Ex. 20"
                  defaultValue={m && m.rate / 100}
                />
              </label>
              <label>
                Meses pagos
                <input
                  type="number"
                  name="months"
                  min="1"
                  max="120"
                  required
                  placeholder="Ex. 3"
                  defaultValue={m?.months}
                />
              </label>
              <label>
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={m?.active ?? true}
                />{" "}
                Ativo
              </label>
              <button className="mcPrimary">
                {m ? "Salvar condições" : "Cadastrar"}
              </button>
            </form>
            <p>
              Abra a indicação para vincular o parceiro, lançar mensalidades
              recebidas e confirmar repasses feitos por fora da MOVVA. O painel
              não transfere dinheiro.
            </p>
            <Statement data={data} save={save} member={m} />
          </>
        );
      }}
    </Panel>
  );
}
