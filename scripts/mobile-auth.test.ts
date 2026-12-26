import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { challenge, socialLogin } from "../lib/mobile-auth";
import { signedIn, authenticate } from "../lib/auth";
import { version } from "../lib/legal";
import { sql } from "drizzle-orm";
import { q } from "../lib/db";

test("Apple e Google no banco local, sem rede", async t => {
  assert.ok(!process.env.DATABASE_URL && process.env.NODE_ENV !== "production");
  const {publicKey, privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
  const jwk={...publicKey.export({format:"jwk"}),kid:"test",alg:"RS256"};
  t.mock.method(globalThis,"fetch",async()=>Response.json({keys:[jwk]}));
  const quota=async()=>{};
  const secret=()=>randomBytes(32).toString("hex");
  const b64=(o:unknown)=>Buffer.from(JSON.stringify(o)).toString("base64url");
  const now=Math.floor(Date.now()/1000);
  async function request(provider="apple",overrides={}){
    const {nonce}=await challenge(provider);
    const apple=provider==="apple";
    const claims={sub:"abc",nonce,email:"qa@example.test",email_verified:apple?"true":true,iat:now,exp:now+300,
      iss:apple?"https://appleid.apple.com":"https://accounts.google.com",
      aud:apple?"br.com.movva.lab":"592923529348-adm1pg6414d2qlvo07v28cavlgiu9g5h.apps.googleusercontent.com",...overrides};
    const data=b64({alg:"RS256",kid:"test"})+"."+b64(claims);
    return {provider,nonce,idToken:data+"."+sign("RSA-SHA256",Buffer.from(data),privateKey).toString("base64url")};
  }
  for(const bad of [{aud:"other"},{iss:"other"},{exp:now-10},{nonce:"other"},{email_verified:false}]){
    await assert.rejects(socialLogin(await request("apple",bad),secret(),quota));
  }
  // App Android: o servidor é o destinatário e o app do mesmo projeto é quem pede.
  const project="592923529348-",suffix=[".apps","googleusercontent","com"].join(".");
  const {readFileSync}=await import("node:fs");
  const server=readFileSync(new URL("../lib/mobile-auth.ts",import.meta.url),"utf8").match(/592923529348-oi0s[a-z0-9.]+/)![0];
  assert.deepEqual(await socialLogin(await request("google",{aud:server,azp:project+"abc123"+suffix}),secret(),quota),{needs:"register"});
  await assert.rejects(socialLogin(await request("google",{aud:server,azp:"111-abc"+suffix}),secret(),quota));
  await assert.rejects(socialLogin(await request("google",{aud:project+"outro"+suffix}),secret(),quota));
  const invalid=await request();
  await assert.rejects(socialLogin({...invalid,idToken:invalid.idToken.slice(0,-6)+"ABCDEF"},secret(),quota));
  const first=await request();
  assert.deepEqual(await socialLogin(first,secret(),quota),{needs:"register"});
  await assert.rejects(socialLogin(first,secret(),quota));
  const session=secret();
  await socialLogin({...await request(),termsVersion:"2026-12-20.1",prepAIv1:true,full_name:"Teste Local"},session,quota);
  const a=await signedIn(session);
  assert.equal(a.email,"qa@example.test");
  await q(sql`update athletes set mobile_onboarded_at=now() where id=${a.id}`);
  const other=secret();
  await socialLogin(await request("apple",{email:undefined,email_verified:undefined}),other,quota);
  assert.ok((await signedIn(other)).mobile_onboarded_at);
  assert.ok((await signedIn(other)).prep_ai_v1_at);
  const login=secret();
  const email="another@example.test";
  await authenticate("register",{full_name:"Teste Google",email,email_confirm:email,password:"teste123",termsVersion:version},login,quota);
  assert.equal((await signedIn(login)).prep_ai_v1_at,null);
  assert.deepEqual(await socialLogin(await request("google",{email}),secret(),quota),{needs:"link"});
  await assert.rejects(socialLogin({...await request("google",{email}),password:"wrong-password"},secret(),quota));
  const linked=secret();
  await socialLogin({...await request("google",{email}),password:"teste123"},linked,quota);
  assert.equal((await signedIn(linked)).id,(await signedIn(login)).id);
  assert.equal((await signedIn(linked)).mobile_onboarded_at,null);
});