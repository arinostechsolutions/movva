import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { q } from "../../../../lib/db";
import { enqueue } from "../../../../lib/os";
import { today } from "../../../../lib/shared";

type Context = { params: Promise<{ source: string }> };
const reply = (status: number) => new Response(null, { status });
function equal(a: string | null, b: string) {
  const x = Buffer.from(a || ""),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
const secrets: Record<string, string> = {
  github: "OS_GITHUB_SECRET",
  railway: "OS_RAILWAY_SECRET",
  notion: "OS_NOTION_SECRET",
  resend: "OS_RESEND_SECRET",
};
function authenticated(
  source: string,
  secret: string,
  h: Headers,
  raw: string,
) {
  if (source === "railway") return equal(h.get("x-movva-token"), secret);
  if (source === "resend") {
    const stamp = h.get("svix-timestamp"),
      id = h.get("svix-id");
    if (
      !stamp ||
      !/^\d+$/.test(stamp) ||
      !id ||
      Math.abs(Date.now() / 1000 - Number(stamp)) > 300 ||
      !/^whsec_[A-Za-z0-9+/=]+$/.test(secret)
    )
      return false;
    const sig = createHmac("sha256", Buffer.from(secret.slice(6), "base64"))
      .update(id + "." + stamp + "." + raw)
      .digest("base64");
    return h
      .get("svix-signature")
      ?.split(" ")
      .some((s) => equal(s, "v1," + sig));
  }
  return equal(
    h.get(source === "github" ? "x-hub-signature-256" : "x-notion-signature"),
    "sha256=" + createHmac("sha256", secret).update(raw).digest("hex"),
  );
}
async function body(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 524288) {
      await reader.cancel();
      throw Error();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
// Temporary pairing, one instance. Never log the verification token or persist it.
let pairing: { token: string; expires: number } | undefined;
function pairingEnabled() {
  return (
    process.env.MOVVA_OS === "1" &&
    !process.env.OS_NOTION_SECRET &&
    (process.env.OS_NOTION_SETUP?.length ?? 0) >= 32
  );
}
export async function GET(req: Request, { params }: Context) {
  if (
    (await params).source !== "notion" ||
    !pairingEnabled() ||
    !equal(
      req.headers.get("authorization"),
      "Bearer " + process.env.OS_NOTION_SETUP,
    )
  )
    return reply(404);
  if (!pairing || pairing.expires < Date.now()) return reply(404);
  const token = pairing.token;
  pairing = undefined;
  return Response.json(
    { verification_token: token },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request, { params }: Context) {
  const { source } = await params;
  if (process.env.MOVVA_OS !== "1" || !Object.hasOwn(secrets, source))
    return reply(404);
  const secret = process.env[secrets[source]];
  const setup = source === "notion" && pairingEnabled();
  if (!setup && (!secret || secret.length < 24)) return reply(503);
  let raw;
  try {
    raw = await body(req);
  } catch {
    return reply(413);
  }
  if (!setup && (!secret || !authenticated(source, secret, req.headers, raw)))
    return reply(401);
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return reply(400);
  }
  if (!data || typeof data !== "object") return reply(400);
  if (setup) {
    const token = data.verification_token;
    if (typeof token !== "string" || token.length < 24 || token.length > 256)
      return reply(400);
    if (pairing && pairing.expires > Date.now()) return reply(409);
    pairing = { token, expires: Date.now() + 300000 };
    return reply(204);
  }
  if (source === "notion") {
    if (
      data.type !== "page.properties_updated" ||
      !Array.isArray(data.authors) ||
      !data.authors.some((a: { type: string }) => a?.type === "person")
    )
      return reply(204);
    // Only trigger a fresh read of the two configured backlogs. Never execute supplied text.
    await q(sql`update os_control set refresh_at=now() where id=1`);
  } else if (source === "github") {
    if (req.headers.get("x-github-event") === "ping") return reply(204);
    if (data.repository?.full_name !== "arinostechsolutions/movva")
      return reply(403);
    const pr = data.pull_request,
      run = data.workflow_run;
    if (
      req.headers.get("x-github-event") === "pull_request" &&
      pr?.base?.ref === "main" &&
      ["opened", "reopened", "synchronize", "closed", "edited"].includes(
        data.action,
      )
    ) {
      if (
        !Number.isSafeInteger(pr.number) ||
        !/^\d{4}-\d\d-\d\dT/.test(pr.updated_at) ||
        !Number.isFinite(Date.parse(pr.updated_at)) ||
        !/^[a-f0-9]{40}$/.test(pr.head?.sha)
      )
        return reply(400);
      if (pr.merged === true && !Number.isFinite(Date.parse(pr.merged_at)))
        return reply(400);
      const merged =
        pr.merged === true ? new Date(pr.merged_at).toISOString() : undefined;
      // Only copy the dedicated paragraph from a branch in this repository.
      const summary =
        pr.head.repo?.full_name === data.repository.full_name &&
        typeof pr.body === "string"
          ? pr.body
              .split(/^##[ \t]+Descrição técnica[ \t]*\r?$/im)[1]
              ?.trim()
              .split(/^#|^<!--|\r?\n[ \t]*\r?\n/m)[0]
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 600)
          : undefined;
      await enqueue("pr:" + pr.number, {
        pr: pr.number,
        summary: summary || undefined,
        title:
          "PR #" +
          pr.number +
          " · " +
          String(pr.title)
            .replace(/[\r\n]/g, " ")
            .slice(0, 140),
        priority: "P2",
        sha: pr.head.sha,
        updated: new Date(pr.updated_at).toISOString(),
        merged,
        detail: merged
          ? "Integrado. Conferir implantação e evidências separadamente."
          : data.action === "closed"
            ? "Fechado sem merge. Revisar destino da mudança."
            : "Conferir QA no GitHub Actions para o SHA desta revisão.",
      });
    } else if (
      req.headers.get("x-github-event") === "workflow_run" &&
      run?.name === "MOVVA" &&
      data.action === "completed" &&
      Number.isSafeInteger(run.id) &&
      Number.isSafeInteger(run.run_attempt)
    ) {
      if (run.conclusion === "success") return reply(204);
      await enqueue("ci:" + run.id + ":" + run.run_attempt, {
        priority: "P2",
        title: "Investigar CI sem sucesso · " + run.id,
        detail:
          "Conferir etapas e relatório em https://github.com/arinostechsolutions/movva/actions/runs/" +
          run.id,
      });
    } else return reply(204);
  } else if (source === "railway") {
    const r = data.resource,
      service = r?.service?.name,
      id = r?.deployment?.id;
    if (
      !process.env.OS_RAILWAY_ENV ||
      r?.environment?.id !== process.env.OS_RAILWAY_ENV
    )
      return reply(403);
    if (
      !["movva", "agentes", "radar"].includes(service) ||
      !/^[a-f0-9-]{36}$/i.test(id) ||
      ![
        "Deployment.failed",
        "Deployment.crashed",
        "Deployment.oom_killed",
        "Deployment.deployed",
        "Deployment.redeployed",
        "Deployment.success",
      ].includes(data.type)
    )
      return reply(204);
    const success = [
      "Deployment.deployed",
      "Deployment.redeployed",
      "Deployment.success",
    ].includes(data.type);
    await enqueue("deploy:" + id + ":" + data.type, {
      title: service + " · " + data.type,
      priority: success
        ? "P3"
        : ["Deployment.crashed", "Deployment.oom_killed"].includes(data.type)
          ? "P0"
          : "P1",
      detail: success
        ? "O Railway confirmou a implantação de " +
          service +
          ". Conferir logs e saúde do serviço. ID " +
          id
        : "Investigar " +
          data.type +
          " em " +
          service +
          " antes de decidir pela reversão. Conferir logs da implantação " +
          id,
      health: success && service === "movva",
    });
  } else {
    if (
      !["email.failed", "email.bounced", "email.complained"].includes(data.type)
    )
      return reply(204);
    await enqueue("mail:" + data.type + ":" + today(), {
      priority: "P2",
      title: "Revisar entregas · " + data.type,
      detail:
        "Conferir Resend sem copiar endereços ou reenviar automaticamente.",
    });
  }
  return reply(202);
}
