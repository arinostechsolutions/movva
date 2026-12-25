import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Limites por hora e por conexão. Os limites gerais continuam como freio de emergência.
export const perAddress: Record<string, number> = {
  // Um evento inteiro pode estar no mesmo Wi-Fi ou na mesma operadora. Os limites por e-mail seguem apertados.
  register: 300,
  signIn: 600,
  mobileChallenge: 600,
  mobileSocial: 600,
  forgotPassword: 60,
  resetPassword: 120,
  login: 10,
  journey: 3000,
};
// O sal nasce com o processo: o banco nunca guarda um IP que possa ser lido depois.
const salt = randomBytes(32);
export function addressKey(headers: Headers) {
  // O Railway preenche x-real-ip na borda. Sem ele, vale apenas o limite geral.
  const ip = headers.get("x-real-ip")?.trim();
  return ip ? createHmac("sha256", salt).update(ip).digest("hex").slice(0, 32) : null;
}

// Código de seis dígitos (TOTP, RFC 6238) para o painel. Ligado por ADMIN_TOTP_SECRET.
function base32(text: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of text.toUpperCase().replace(/[\s=]/g, "")) {
    const at = alphabet.indexOf(c);
    if (at < 0) throw Error("ADMIN_TOTP_SECRET inválido");
    bits += at.toString(2).padStart(5, "0");
  }
  return Buffer.from((bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)));
}
export function totp(secret: string, at = Date.now()) {
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const mac = createHmac("sha1", base32(secret)).update(step).digest();
  const offset = mac[19] & 15;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}
export function validTotp(secret: string, code: unknown, at = Date.now()) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return false;
  return [-30000, 0, 30000].some((d) => timingSafeEqual(Buffer.from(totp(secret, at + d)), Buffer.from(code)));
}
