import test from "node:test";
import assert from "node:assert/strict";
import {racePrep} from "../lib/race-prep";
import {clockRJ} from "../lib/races";
import {dateAdd} from "../lib/shared";
test("Preparação gratuita valida dados, prova e semanas sem carteira PRO",async()=>{
 const params={event:crypto.randomUUID(),consent:true,km:5,level:"start",mode:"mix",minutes:20};
 const race={kind:"Prova",starts:dateAdd(clockRJ().slice(0,10),17)+"T07:00"};
 const load=async()=>race;
 const plan=await racePrep(params,load,async p=>{
   assert.equal(p.weeks,3);
   assert.ok(!("event" in p));
   return ["regularidade","base","ritmo"];
 });
 assert.deepEqual(plan.weeks,["regularidade","base","leve"]);
 assert.equal((await racePrep(params,load,async()=>["invalid"])).weeks,null);
 await assert.rejects(racePrep({...params,consent:false},load));
 await assert.rejects(racePrep(params,async()=>({...race,registration:"Cancelado"})));
 await assert.rejects(racePrep(params,async()=>({...race,starts:"2025-01-01T10:00"})));
});
