import { createPublicKey, randomBytes, verify } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { digest, emailSchema, founderEnrollmentOpen, person, publicName, verifyPassword } from "./auth";
import { one, q } from "./db";
import { acceptedVersions } from "./legal";
import { check, Notice } from "./shared";

const providers = {
  apple: {
    issuer: ["https://appleid.apple.com"],
    keys: "https://appleid.apple.com/auth/keys",
    audience: ["br.com.movva.lab"],
  },
  google: {
    issuer: ["https://accounts.google.com","accounts.google.com"],
    keys: "https://www.googleapis.com/oauth2/v3/certs",
    // O do iPhone e o do servidor, usado pelo app Android.
    audience: ["592923529348-adm1pg6414d2qlvo07v28cavlgiu9g5h.apps.googleusercontent.com", "592923529348-oi0sn6ncmnq09jmf0krekrd4k1e3qraq.apps.googleusercontent.com"],
  },
};
const provider = z.enum(["apple","google"]);
type Provider = z.infer<typeof provider>;
const jwks = z.object({keys:z.array(z.object({
  kid:z.string(), kty:z.literal("RSA"), e:z.string(), n:z.string(),
  alg:z.literal("RS256").optional(),use:z.literal("sig").optional()
}).passthrough()).max(50)});
const cache = new Map<Provider,{until:number, pending:Promise<z.infer<typeof jwks>>}>();
const failed = "Não foi possível validar o acesso. Tente novamente.";
async function identity(p:Provider, token:string, nonce:string) {
  const parts = token.split(".");
  check(parts.length===3 && parts.every(x=>/^[\w-]+$/.test(x)), failed);
  const [h,b,s] = parts;
  const parse = (part:string)=>JSON.parse(Buffer.from(part,"base64url").toString());
  const {kid} = z.object({alg:z.literal("RS256"),kid:z.string().min(1)}).parse(parse(h));
  const source = providers[p];
  let entry = cache.get(p);
  if (!entry || entry.until <= Date.now()) {
    const pending = fetch(source.keys,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5000)})
      .then(async r=>{check(r.ok,failed);return jwks.parse(await r.json())});
    entry = {until:Date.now()+300000,pending};
    cache.set(p,entry);
    pending.catch(()=>{if(cache.get(p)?.pending===pending)cache.delete(p)});
  }
  const key = (await entry.pending).keys.find(k=>k.kid===kid);
  check(key && verify("RSA-SHA256",Buffer.from(h+"."+b),
    createPublicKey({format:"jwk",key:{kty:key.kty,n:key.n,e:key.e}}),Buffer.from(s,"base64url")), failed);
  const now = Math.floor(Date.now()/1000);
  const claims = z.object({
    iss:z.string(),aud:z.enum(source.audience as [string,...string[]]),sub:z.string().min(1).max(255),
    nonce:z.literal(nonce),exp:z.number().gt(now),iat:z.number().min(now-660).max(now+60),
    // No Android, quem pede é o app e quem recebe é o servidor: os dois são do mesmo projeto.
    azp:z.string().refine(x=>source.audience.includes(x)||p==="google"&&/^592923529348-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(x)).optional(),email:z.string().optional(),
    email_verified:z.union([z.boolean(),z.string()]).optional()
  }).parse(parse(b));
  check(source.issuer.includes(claims.iss),failed);
  return claims;
}
export async function challenge(raw:unknown) {
  const p=provider.parse(raw);
  const nonce=randomBytes(32).toString("hex");
  await q(sql`with cleanup as (delete from mobile_challenges where expires<=now())
    insert into mobile_challenges(nonce_hash,provider) values(${digest(nonce)},${p})`);
  return {nonce};
}
export async function socialLogin(raw:unknown,session:string,quota:(k:string,n:number)=>Promise<void>){
  const {provider:p,nonce,idToken,full_name,termsVersion,password,prepAIv1}=z.object({
    provider,nonce:z.string().regex(/^[a-f0-9]{64}$/),idToken:z.string().min(50).max(12000),
    prepAIv1:z.boolean().optional(),full_name:z.string().optional(),termsVersion:z.string().optional(),password:z.string().max(128).optional()
  }).parse(raw);
  check(await one(sql`delete from mobile_challenges where provider=${p} and nonce_hash=${digest(nonce)} and expires>now() returning provider`),failed);
  const claims=await identity(p,idToken,nonce);
  const key=digest(session),subject=claims.sub;
  if(await one(sql`insert into athlete_sessions(token_hash,athlete)
    select ${key},athlete from mobile_identities where provider=${p} and subject=${subject} returning athlete`)) return {};
  check(claims.email_verified===true||claims.email_verified==="true",failed);
  const email=emailSchema.parse(claims.email);
  const user=await one(sql`select id,password_hash from athletes where email=${email}`);
  let account;
  if(user){
    if(!password)return {needs:"link"};
    await quota("signin:"+digest(email),50);
    await quota("signin-total",6000);
    await verifyPassword(password,user.password_hash);
    account=sql`select id from athletes where id=${user.id} and email=${email} and password_hash=${user.password_hash} for update`;
  }else{
    if(!acceptedVersions.includes(termsVersion) || !full_name || password)return {needs:"register"};
    const full=person.parse(full_name);
    await quota("register",5000);
    account=sql`insert into athletes(name,full_name,email,terms_version,accepted_at,prep_ai_v1_at,founding_member_at)
      values(${publicName(full)},${full},${email},${termsVersion},now(),case when ${prepAIv1===true} then now() end,case when ${founderEnrollmentOpen()} then now() end) returning id`;
  }
  try {
    check(await one(sql`with account as (${account}), onboarding as (
        insert into first_steps(athlete) select id from account where ${!user}
      ), linked as (
        insert into mobile_identities(provider,subject,athlete) select ${p},${subject},id from account returning athlete
      ) insert into athlete_sessions(token_hash,athlete) select ${key},athlete from linked returning athlete`),failed);
  } catch(e:any){
    if((e.cause?.code||e.code)==="23505")throw new Notice("Vínculo indisponível. Entre pelo método que já usa.");
    throw e;
  }
  return {};
}