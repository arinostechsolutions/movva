import Anthropic from "@anthropic-ai/sdk";
import {z} from "zod";
import {check} from "./shared";
import {catalogItem} from "./reviews";
import {clockRJ} from "./races";

const focus = z.enum(["base","ritmo","leve","regularidade"]);
const summary=z.object({
  consent:z.literal(true),sessions:z.number().int().min(1).max(1000),
  totalMinutes:z.number().int().min(1).max(50000),
  km:z.number().positive().max(5000).optional(),
  paceSeconds:z.number().int().min(90).max(3600).optional(),
  ascentMeters:z.number().int().min(0).max(200000).optional(),
  hard:z.number().int().min(0).max(1000),
}).strict();
const schema = z.object({
  event:z.uuid(), consent:z.literal(true), recent:summary.optional(), km:z.number().min(0.1).max(100),
  mode:z.enum(["walk","mix","run"]), minutes:z.number().int().min(5).max(40),
  level:z.enum(["start","returning","frequent","regular","experienced"]),
}).strict();
type Params = Omit<z.infer<typeof schema>,"event"|"consent"> & {days:number,weeks:number};
export async function suggestWeeks(params:Params){
  const client=new Anthropic({apiKey:process.env.ANTHROPIC_API_KEY,timeout:22000,maxRetries:0});
  const result=await client.messages.create({
    model:"claude-haiku-5-5",max_tokens:640,thinking:{type:"disabled"},
    system:"Escolha um foco para cada uma das semanas finais de preparação para uma prova a pé. Devolva exatamente weeks focos, em ordem. regularidade = sessão curta para criar hábito, base = sessão confortável, ritmo = manter esforço uniforme sem acelerar, leve = sessão reduzida. Considere distância em km, dias restantes, modalidade, nível e minutos disponíveis. Prefira regularidade para iniciantes, alterne com semanas leves e encerre com leve. Nunca peça esforço intenso. recent resume sessões da modalidade nos últimos 28 dias. Considere frequência, minutos totais, distância medida, segundos por km e ganho de elevação quando presentes. hard conta sessões percebidas como pesadas. Não deduza intensidade só pelo ritmo ou pela subida. Com poucos registros, favoreça regularidade.",
    messages:[{role:"user",content:JSON.stringify(params)}],
    output_config:{format:{type:"json_schema",schema:{
      type:"object",properties:{weeks:{type:"array",items:{type:"string",enum:focus.options}}},
      required:["weeks"],additionalProperties:false,
    }}},
  });
  const block=result.content.find(b=>b.type==="text");
  if(!block||result.stop_reason!=="end_turn")throw Error("Resposta incompleta");
  return JSON.parse(block.text).weeks;
}

export async function racePrep(body:unknown,load=catalogItem,generate=suggestWeeks){
  const {event,consent,...input}=schema.parse(body);
  const race=await load(event);
  check(race && race.kind==="Prova" && race.registration!=="Cancelado" && !race.info?.unconfirmed,"Prova indisponível.");
  const day=race.starts.slice(0,10);
  const days=(Date.parse(day)-Date.parse(clockRJ().slice(0,10)))/86400000;
  check(days>0,"Escolha uma prova futura.");
  const weeks=Math.min(12,Math.ceil(days/7));
  try{
    const plan=z.array(focus).length(weeks).parse(await generate({...input,days,weeks}));
    if(input.recent && input.recent.hard>=2 && input.recent.hard*2>=input.recent.sessions) plan[0]="leve";
    plan[weeks-1]="leve";
    return {day,weeks:plan};
  }catch{
    return {day,weeks:null};
  }
}
