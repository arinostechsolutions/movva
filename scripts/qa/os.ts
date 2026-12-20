import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { GET, POST } from "../../app/api/os/[source]/route";
import { database } from "./fixture";
import { one, q } from "../../lib/db";
import { sql } from "drizzle-orm";
import { enqueue, osBrief, osOverview, signals, type Task } from "../../lib/os";
import { processOS, backlogs } from "../os-worker";

test("MOVVA OS • eventos assinados, isolamento, fila, incidentes e pausa", async (t) => {
  const pg = await database(t);
  const secret = "synthetic-only-not-a-production-key";
  const call = async (
    source: string,
    input: object,
    headers: Record<string, string> = {},
  ) =>
    (
      await POST(
        new Request("https://qa.invalid", {
          method: "POST",
          headers,
          body: JSON.stringify(input),
        }),
        { params: Promise.resolve({ source }) },
      )
    ).status;
  assert.equal(await call("github", {}), 404);
  process.env.MOVVA_OS = "1";
  process.env.OS_NOTION_SETUP = secret;
  const pair = (authorization: string) =>
    GET(new Request("https://qa.invalid", { headers: { authorization } }), {
      params: Promise.resolve({ source: "notion" }),
    });
  assert.equal(await call("notion", { verification_token: secret }), 204);
  assert.equal((await pair("")).status, 404);
  assert.equal((await pair("Bearer " + secret)).status, 200);
  assert.equal((await pair("Bearer " + secret)).status, 404);
  Object.assign(process.env, {
    MOVVA_OS: "1",
    OS_GITHUB_SECRET: secret,
    OS_NOTION_SECRET: secret,
    OS_RAILWAY_SECRET: secret,
    OS_RAILWAY_ENV: "test",
    OS_RESEND_SECRET: "whsec_" + Buffer.from(secret).toString("base64"),
  });
  const pr = {
    action: "opened",
    repository: { full_name: "arinostechsolutions/movva" },
    pull_request: {
      title: "Teste",
      number: 55,
      base: { ref: "main" },
      head: {
        sha: "a".repeat(40),
        repo: { full_name: "arinostechsolutions/movva" },
      },
      body: "## Descrição técnica\r\n\r\nUsar fila para evitar duplicatas.\r\n\r\n## Verificação\r\nOutro campo.",
      updated_at: "2026-12-20T08:00:00Z",
    },
  };
  const signed = (v: object) =>
    "sha256=" +
    createHmac("sha256", secret).update(JSON.stringify(v)).digest("hex");
  const github = (v: object) =>
    call("github", v, {
      "x-github-event": "pull_request",
      "x-hub-signature-256": signed(v),
    });
  assert.equal(await call("github", pr), 401);
  assert.equal(
    await github({ ...pr, repository: { full_name: "external" } }),
    403,
  );
  assert.equal(await github(pr), 202);
  await github(pr);
  const merged = {
    ...pr,
    action: "closed",
    pull_request: {
      ...pr.pull_request,
      updated_at: "2026-12-21T00:00:00Z",
      merged: true,
      merged_at: "2026-12-21T00:00:00Z",
    },
  };
  await github(merged);
  await github(pr);
  assert.equal((await osOverview()).pending, 1);
  assert.ok((await one(sql`select task from os_events`)).task.merged);
  assert.equal(
    (await one(sql`select task from os_events`)).task.summary,
    "Usar fila para evitar duplicatas.",
  );
  const n = { type: "page.properties_updated", authors: [{ type: "bot" }] };
  assert.equal(
    await call("notion", n, { "x-notion-signature": signed(n) }),
    204,
  );
  n.authors[0].type = "person";
  assert.equal(
    await call("notion", n, { "x-notion-signature": signed(n) }),
    202,
  );
  const stamp = String(Math.floor(Date.now() / 1000));
  const mail = {
    type: "email.bounced",
    data: { to: "private@example.invalid" },
  };
  const signature = createHmac("sha256", secret)
    .update("id." + stamp + "." + JSON.stringify(mail))
    .digest("base64");
  assert.equal(
    await call("resend", mail, {
      "svix-id": "id",
      "svix-timestamp": stamp,
      "svix-signature": "v1," + signature,
    }),
    202,
  );
  assert.ok(
    !JSON.stringify(await q(sql`select * from os_events`)).includes("private@"),
  );
  const d = {
    type: "Deployment.deployed",
    resource: {
      service: { name: "movva" },
      environment: { id: "test" },
      deployment: { id: "a".repeat(36) },
    },
  };
  assert.equal(await call("railway", d), 401);
  assert.equal(await call("railway", d, { "x-movva-token": secret }), 202);
  let alerts = 0,
    fail = true;
  const synced = new Set<string>();
  const api = {
    async sync(id: string) {
      if (fail) throw Error();
      synced.add(id);
      return "page";
    },
    async read() {
      return [
        { priority: "P1", id: "page", area: "Técnico", title: "Prioridade QA" },
      ];
    },
  };
  const tick = () =>
    processOS(
      api,
      async () => {
        alerts++;
        return "receipt";
      },
      async () => false,
      true,
    );
  await pg.exec("update office_policy set paused=true");
  await tick();
  assert.equal((await osOverview()).events[0].attempts, 0);
  await pg.exec("update office_policy set paused=false");
  await tick();
  await tick();
  assert.equal(alerts, 1);
  assert.ok((await osBrief()).includes("Prioridade QA"));
  await pg.exec("update os_events set retry_at=now()");
  fail = false;
  await tick();
  assert.equal(alerts, 1);
  assert.equal(synced.size, 4);
  assert.equal((await osOverview()).pending, 0);
  await pg.exec(
    "insert into creative_organic(n,campaign,brief,story) values(1,'marina01','{}','qa')",
  );
  await pg.exec(
    "insert into app_metrics values ('2031-03-01','funnelVisit',100),('2031-03-01','funnelDone',15),('2031-03-08','funnelVisit',100),('2031-03-08','funnelDone',3),('2031-03-15','funnelError',4)",
  );
  await signals("2031-03-15");
  await signals("2031-03-15");
  assert.equal((await osOverview()).pending, 4);
  assert.equal(
    (await q(sql`select id from os_events where task?'front'`)).length,
    2,
  );
  await enqueue("blocked", { title: "QA", priority: "P3", detail: "Teste" });
  await pg.exec("update os_events set attempts=5 where id='blocked'");
  fail = true;
  await tick();
  assert.equal((await osOverview()).blocked, 1);
  await pg.exec(
    "insert into radar_log(day,task,status) values('2032-04-01','fixture','failed'); insert into contact_requests(email,subject,message,created_at) values('qa@example.invalid','Quero patrocinar um desafio','Teste','2032-04-01 15:00Z')",
  );
  await signals("2032-04-01");
  assert.equal(
    (
      await q(
        sql`select id from os_events where id in ('radar:2032-04-01','partners:2032-04-01')`,
      )
    ).length,
    2,
  );
});
test("Notion • separa backlogs e preserva títulos existentes", async () => {
  let found = false;
  let notes = [{ plain_text: "Revisão manual" }];
  const calls: { path: string; method: string; body: any }[] = [];
  const api = backlogs(
    {
      ...process.env,
      NOTION_TOKEN: "fake",
      NOTION_ACTIONS_ID: "actions",
      NOTION_DIARY_ID: "diary",
      NOTION_TECH_ID: "tech",
      NOTION_MARKETING_ID: "marketing",
    },
    async (url, init) => {
      const path = String(url);
      calls.push({
        path,
        method: init!.method!,
        body: JSON.parse(String(init?.body)),
      });
      return Response.json(
        path.endsWith("/query")
          ? {
              results: found
                ? [
                    {
                      id: "row",
                      properties: {
                        "Descrição técnica": { rich_text: notes },
                        Descrição: { rich_text: notes },
                      },
                    },
                  ]
                : [],
            }
          : { id: "row" },
      );
    },
  )!;
  const task: Task = {
    title: "Teste",
    detail: "Teste",
    priority: "P2",
    front: "Pesquisa",
  };
  await api.sync("test", task);
  assert.equal(calls[1].body.parent.data_source_id, "marketing");
  assert.equal(
    calls[1].body.properties.Descrição.rich_text[0].text.content,
    task.detail,
  );
  assert.ok(!calls[1].body.properties["Descrição técnica"]);
  found = true;
  await api.sync("test", task);
  assert.equal(calls.length, 3);
  await api.sync("pr:5", {
    ...task,
    front: undefined,
    pr: 5,
    merged: "2026-12-21T00:00:00Z",
  });
  assert.ok(calls[3].path.includes("tech/query"));
  assert.equal(calls[4].method, "PATCH");
  assert.equal(calls[4].body.properties.Status.status.name, "Done");
  assert.ok(!calls[4].body.properties.Name);
  assert.ok(!calls[4].body.properties["Descrição técnica"]);
  notes = [];
  await api.sync("pr:5", {
    ...task,
    front: undefined,
    pr: 5,
    summary: "Manter fila durável.",
  });
  assert.equal(
    calls[6].body.properties["Descrição técnica"].rich_text[0].text.content,
    "Manter fila durável.",
  );
});
