import { community } from "../lib/community";
import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { applications } from "../lib/applications";
import { useInvite } from "../lib/amb-invites";
import { authenticate, signedIn } from "../lib/auth";
import { version } from "../lib/legal";

test("Convite • cadastro, renovação, expiração, recusa e vínculo por e-mail", async (t) => {
  const pg = new PGlite();
  const env = process.env;
  t.after(async () => {
    process.env = env;
    await pg.close();
  });
  process.env = {
    ...env,
    RESEND_API_KEY: "mock",
    RESEND_FROM_EMAIL: "teste@example.org",
  };
  const schema = readFileSync("schema.sql", "utf8");
  await pg.exec(schema);
  await pg.exec(schema);
  const db = drizzle(pg);
  (globalThis as any).movvaDb = Promise.resolve(
    async (s: import("drizzle-orm").SQL) => (await db.execute(s)).rows,
  );
  const quota = async () => {};
  let sent = "",
    recipient = "",
    ok = true;
  t.mock.method(globalThis, "fetch", async (_: unknown, o: RequestInit) => {
    const mail = JSON.parse(String(o.body));
    recipient = mail.to[0];
    if (!ok) return new Response(null, { status: 500 });
    sent = mail.text.split("#").pop();
    return Response.json({ id: "accepted" });
  });
  const app = (op: string, b: Record<string, unknown>, admin = true) =>
    applications("application" + op, b, admin, quota, () => {});
  const list = async (archived = false) =>
    ((await app("List", { archived, page: 0 })) as any).items[0];
  const email = "ana@example.org";
  const data = {
    name: "Ana Luz",
    email,
    instagram: "@ana",
    city: "Araruama",
    whatsapp: "22999999999",
    consent: true,
    motivation: "Quero organizar uma equipe na orla.",
  };
  await app("Submit", data, false);
  await assert.rejects(app("Invite", await list(), false));
  await app("Decline", await list());
  assert.equal((await list(true)).status, "declined");
  await app("Review", { ...(await list(true)), archived: false });
  await app("Invite", await list());
  assert.equal(recipient, email);
  const first = sent;
  const info = (token: string) => useInvite("inviteInfo", { token });
  assert.equal((await info(first)).registered, false);
  assert.equal((await list()).status, "sent");
  ok = false;
  await assert.rejects(app("Invite", await list()));
  assert.equal((await info(first)).email, email);
  ok = true;
  await app("Invite", await list());
  await assert.rejects(info(first));
  await app("Cancel", await list());
  await assert.rejects(info(sent));
  await app("Invite", await list());
  await pg.exec(
    "update ambassador_applications set invite_expires=now()-interval '1 minute'",
  );
  assert.equal((await list()).status, "expired");
  await assert.rejects(info(sent));
  await app("Invite", await list());
  const password = "test-password";
  await authenticate(
    "register",
    {
      full_name: data.name,
      email,
      email_confirm: email,
      password,
      termsVersion: version,
    },
    "new",
    quota,
  );
  assert.equal((await info(sent)).registered, true);
  const account = await signedIn("new");
  const accept = (user?: typeof account) =>
    useInvite("inviteAccept", { token: sent, accept: true }, user);
  await assert.rejects(accept());
  await assert.rejects(accept({ ...account, email: "outra@example.org" }));
  assert.equal((await signedIn("new")).ambassador, null);
  await authenticate("signIn", { email, password }, "existing", quota);
  await accept(await signedIn("existing"));
  await assert.rejects(accept(account));
  await assert.rejects(info(sent));
  assert.equal((await signedIn("existing")).ambassador.badge, "ambassador");
  assert.equal((await list(true)).status, "accepted");
  assert.equal(
    (
      await pg.query<{ published: boolean }>(
        "select published from ambassadors",
      )
    ).rows[0].published,
    false,
  );

  const member = await signedIn("existing");
  assert.equal(member.ambassador.published, false);
  const call = (op:string,b={},admin=false) => community(op,b,member,admin,quota);
  const { mine } = await call("ambDirectory") as any;
  assert.equal(mine.city,data.city);
  assert.equal(mine.instagram,"ana");
  assert.ok(!mine.phone);
  const target={code:mine.code};
  await assert.rejects(call("ambRemind",target));
  await call("ambRemind",target,true);
  assert.equal(recipient,email);
  assert.match(sent,/embaixadores\?configurar=1/);
  const draft={setup:true,badge:"ambassador",published:false,city:"Saquarema",instagram:""};
  await call("ambSave",draft);
  await assert.rejects(call("ambSave",{...draft,published:true}));
  const saved=(await call("ambDirectory") as any).mine;
  assert.equal(saved.city,draft.city);
  assert.equal(saved.instagram,"");
  assert.equal((await call("ambDirectory",target) as any).people.length,0);
  await call("ambSave",{...draft,sport:"Corrida",published:true});
  assert.equal((await signedIn("existing")).ambassador.published,true);
  assert.equal((await call("ambDirectory",target) as any).people.length,1);
  await assert.rejects(call("ambSave",draft));
  await assert.rejects(call("ambRemind",target,true));
});
