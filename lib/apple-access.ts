import { createCipheriv, createDecipheriv, createHash, createPrivateKey, randomBytes, sign } from "node:crypto";
import { sql } from "drizzle-orm";
import { one, q } from "./db";

// A Apple exige cancelar o "Entrar com a Apple" quando a conta é excluída. Sem a chave configurada, nada é guardado.
const team = "4YZ2QK6UGP", client = "br.com.movva.lab";
type Send = typeof fetch;
const settings = () => {
  const key = process.env.APPLE_SIGNIN_KEY?.replaceAll("\\n", "\n"), id = process.env.APPLE_SIGNIN_KEY_ID;
  return key && id ? { key, id } : null;
};
function secret({ key, id }: { key: string; id: string }) {
  const part = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url"), now = Math.floor(Date.now() / 1000);
  const text = part({ alg: "ES256", kid: id }) + "." + part({ iss: team, iat: now, exp: now + 300, aud: "https://appleid.apple.com", sub: client });
  return text + "." + sign("sha256", Buffer.from(text), { key: createPrivateKey(key), dsaEncoding: "ieee-p1363" }).toString("base64url");
}
const lock = (key: string) => createHash("sha256").update("movva-apple:" + key).digest();
function seal(text: string, key: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", lock(key), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
function open(text: string, key: string) {
  const raw = Buffer.from(text, "base64"), d = createDecipheriv("aes-256-gcm", lock(key), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}
const post = (send: Send, path: string, fields: Record<string, string>) =>
  send("https://appleid.apple.com/auth/" + path, { method: "POST", redirect: "error", body: new URLSearchParams(fields), signal: AbortSignal.timeout(8000) });

// Depois do acesso: troca o código por uma autorização que poderá ser cancelada. Falha aqui não impede a entrada.
export async function keepAppleAccess(athlete: string, code: unknown, send: Send = fetch) {
  const s = settings();
  if (!s || typeof code !== "string" || !/^[\w.-]{10,1000}$/.test(code)) return;
  const res = await post(send, "token", { client_id: client, client_secret: secret(s), code, grant_type: "authorization_code" });
  if (!res.ok) throw Error("Apple token " + res.status);
  const token = (await res.json()).refresh_token;
  if (typeof token === "string") await q(sql`update mobile_identities set access=${seal(token, s.key)} where athlete=${athlete} and provider='apple'`);
}
// Lê antes de apagar a conta e devolve o cancelamento para rodar depois.
export async function appleRevocation(athlete: string, send: Send = fetch) {
  const s = settings(), row = s && (await one(sql`select access from mobile_identities where athlete=${athlete} and provider='apple' and access is not null`));
  if (!s || !row) return null;
  const token = open(row.access, s.key);
  return async () => {
    const res = await post(send, "revoke", { client_id: client, client_secret: secret(s), token, token_type_hint: "refresh_token" });
    if (!res.ok) throw Error("Apple revoke " + res.status);
  };
}
