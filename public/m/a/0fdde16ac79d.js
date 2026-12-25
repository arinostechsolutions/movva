// Jornada no app: telas, etapas, campos e erros. Nunca leva nome, contato ou o que a pessoa digitou.
// O aparelho usa um código aleatório próprio, sem ligação com a conta. A pessoa pode desligar no perfil.
(()=>{
 const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}},drop:k=>{try{localStorage.removeItem(k)}catch{}}}
 const refused=()=>store.get('movva-sem-metricas')==='1'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true||navigator.webdriver&&location.protocol==='https:'
 const ok=/^[\w.:@-]{0,60}$/
 let queue=[],sending=false,place=null,since=0,seen=0,crashes=0
 try{queue=JSON.parse(store.get('movva-jornada-fila')||'[]');if(!Array.isArray(queue))queue=[]}catch{}
 function device(){
  let id=store.get('movva-jornada')
  if(!id){id=crypto.randomUUID();store.set('movva-jornada',id)}
  return id
 }
 const keep=()=>queue.length?store.set('movva-jornada-fila',JSON.stringify(queue)):store.drop('movva-jornada-fila')
 function log(kind,detail='',ms){
  detail=String(detail)
  if(refused()||!ok.test(detail))return
  const n=(Number(store.get('movva-jornada-n'))||0)+1
  store.set('movva-jornada-n',n)
  queue.push({n,t:Date.now(),kind,detail,...(ms>=0?{ms:Math.min(Math.round(ms),1800000)}:{})})
  if(queue.length>200)queue=queue.slice(-200)
  keep()
 }
 async function flush(){
  if(sending||!queue.length||refused())return
  const handler=window.webkit?.messageHandlers?.movvaAccount
  if(!handler)return
  sending=true
  const batch=queue.slice(0,50),now=Date.now()
  try{
   const r=await handler.postMessage({op:'journey',device:device(),events:batch.map(({t,...e})=>({...e,ago:Math.max(0,now-t)}))})
   if(r?.ok){const last=batch.at(-1).n;queue=queue.filter(e=>e.n>last);keep()}
  }catch{}
  finally{sending=false}
 }
 const spent=()=>seen+(document.hidden||!since?0:Date.now()-since)
 window.movvaLog=log
 // Etapa do cadastro ou tela do app: registra a chegada e quanto tempo a anterior ficou à vista.
 window.movvaPlace=(kind,name)=>{
  if(place===name)return
  if(place)log('left',place,spent())
  place=name;seen=0;since=Date.now();log(kind,name)
 }
 window.movvaMetrics={on:()=>!refused(),set(on){
  if(on){store.drop('movva-sem-metricas');return}
  const id=store.get('movva-jornada')
  queue=[];for(const k of ['movva-jornada-fila','movva-jornada','movva-jornada-n'])store.drop(k)
  store.set('movva-sem-metricas','1')
  if(id)window.webkit?.messageHandlers?.movvaAccount?.postMessage({op:'journey',device:id,erase:true,events:[]}).catch(()=>{})
 }}
 const reasons=[[/^Confira os dados/,'dados'],[/já existe|já tem|já está/i,'conta-existe'],[/limite|tente mais tarde/i,'senha-ou-limite'],[/sess/i,'sessao'],[/senha/i,'senha'],[/e-mail/i,'email'],[/termos/i,'termos'],[/cidade/i,'cidade']]
 window.movvaReason=text=>(reasons.find(([r])=>r.test(text))||[,'recusado'])[1]
 // Ações que contam como uso. As demais só aparecem quando falham.
 const uses=new Set(['view','rate','saveEvent','teamDetail','teamJoin','teamLeave','teamCheck','teamSave','teamRun','joinGoal','markGoal','participate','use','coachAsk','shareFriend','shareTeam','shareAthlete','raceCalendar','organizer','raceFind','racePrep','friendClaim','athleteSave','athletePhoto','homeCity','battleCreate','battleJoin','logout'])
 window.movvaWatch=(op,reply)=>{
  if(op==='journey')return reply
  Promise.resolve(reply).then(r=>{
   if(r?.cancelled)return log('act',op+':cancelou')
   if(r?.retry)return log('fail',op+':conexao')
   if(r?.error)return log('fail',op+':'+window.movvaReason(String(r.error)))
   if(uses.has(op))log('act',op)
  },()=>log('fail',op+':conexao'))
  return reply
 }
 const crash=(name,where)=>{if(crashes++<5)log('crash',(String(name||'Erro').replace(/\W/g,'').slice(0,30)||'Erro')+'@'+(where||'0'))}
 addEventListener('error',e=>{if(e.lineno)crash(e.error?.name,e.lineno+':'+e.colno)})
 addEventListener('unhandledrejection',e=>{if(e.reason?.name!=='AbortError')crash(e.reason?.name||'Promessa',/:(\d+:\d+)/.exec(e.reason?.stack||'')?.[1])})
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(since)seen+=Date.now()-since;since=0;flush()}
  else{since=Date.now();log('open','voltou')}
 })
 log('open','abriu')
 setTimeout(flush,4000);setInterval(flush,10000)
})()
