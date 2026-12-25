;(function(){
 let start
 function backAction(web){
  const modal=document.querySelector('dialog[open]')
  if(modal){
   if(modal.dispatchEvent(new Event('cancel',{cancelable:true}))&&modal.open)modal.close()
   return
  }
  if(window.movvaBack)return window.movvaBack(web)
  const prev=step===7?0:step===6?5:steps()[steps().indexOf(step)-1]
  if(prev==null)return 'root'
  go(prev)
 }
 window.movvaGoBack=backAction
 document.addEventListener('keydown',e=>{
  if(!document.querySelector('dialog[open]')&&(e.key==='Escape'||e.altKey&&e.key==='ArrowLeft')){
   e.preventDefault();backAction()
  }
 })
 document.addEventListener('touchstart',e=>{
  start=null
  const t=e.touches[0],drawer=document.querySelector('.sidePanel[open]')
  if(e.touches.length!==1||!drawer&&t.clientX>36||e.target.closest('input,textarea,select,video,canvas,[contenteditable=true],[role=slider]'))return
  for(let n=e.target;n&&n!==document.body;n=n.parentElement)
   if(n.scrollWidth>n.clientWidth+1&&/scroll|auto/.test(getComputedStyle(n).overflowX))return
  start={x:t.clientX,y:t.clientY,time:performance.now(),dir:drawer?-1:1,modal:document.querySelector('dialog[open]')}
 },{capture:true,passive:true})
 document.addEventListener('touchcancel',()=>start=null,true)
 function move(e){
  if(!start)return
  const t=e.changedTouches[0],dx=(t.clientX-start.x)*start.dir,dy=Math.abs(t.clientY-start.y)
  if(e.touches.length>1||dx< -9||dy>10&&dy>dx*.72){start=null;return}
  if(dx>12&&e.cancelable)e.preventDefault()
  if(e.type==='touchend'){
   const s=start;start=null
   if(dx>=56&&dx>dy*1.6&&performance.now()-s.time<1300&&s.modal===document.querySelector('dialog[open]'))backAction()
  }
 }
 for(const event of ['touchmove','touchend'])document.addEventListener(event,move,{capture:true,passive:false})
})()

const sessionName='movva-local-session'
const bridgeAccount = msg => movvaWatch(msg.op,window.webkit.messageHandlers.movvaAccount.postMessage(msg))
let member=null, signing=false
function gate(text, retry=false){
 const main=document.querySelector('main')
 main.innerHTML='<section class="account"><header>'+logo+'</header><div class="body"><p role="status"></p></div></section>'
 main.querySelector('p').textContent=text
 if(retry){
  const b=document.createElement('button')
  b.className='primary';b.textContent='Tentar novamente';b.onclick=startLocal
  main.querySelector('.body').append(b)
  const exit=document.createElement('button')
  exit.className='newAthlete';exit.textContent='Sair neste aparelho';exit.onclick=window.leaveAccount
  b.after(exit)
 }
}
window.leaveAccount=async()=>{
 if(signing)return
 signing=true
 try{
  const reply=await bridgeAccount({op:'logout'})
  if(!reply.ok)throw Error()
  localStorage.removeItem(offlineName)
  location.reload()
 }catch{alert(window.movvaWeb?'Não foi possível sair. Confira a conexão e tente de novo.':'Não foi possível sair. Confira a conexão e tente novamente.')}
 finally{signing=false}
}
// Última conta aberta neste aparelho: serve só para entrar sem internet e ver ou salvar treinos.
const offlineName='movva-offline-v1'
const keepFlag=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
function openOffline(){
 try{return connectMember({...JSON.parse(localStorage.getItem(offlineName)),offline:true},true)}catch{return false}
}
async function startLocal(){
 try{sessionStorage.removeItem(sessionName)}catch{}
 window.ghostStart()
 try{
  const r=await bridgeAccount({op:'resume'})
  if(r.guest){
   keepFlag('movva-inside','0');try{localStorage.removeItem(offlineName)}catch{}
   if(r.error||localStorage.getItem('movva-returning-v2')){go(7);document.querySelector('[role=alert]').textContent=r.error||''}
   else go(0)
   return
  }
  if(r.retry&&openOffline())return
  await restoreTraining(r)
  if(!connectMember(r,true))gate('Não foi possível validar sua conta. Confira a conexão.',true)
 }catch{if(!window.movvaMember&&openOffline())return
  gate('Não foi possível abrir sua conta. Confira a conexão.',true)}
}
// Aparelho novo: traz plano e treinos da conta antes de abrir o app.
async function restoreTraining(r){
 try{
  if(!/^[a-f0-9]{64}$/.test(r.key||''))return
  sessionStorage.setItem(sessionName,'server-v2-'+r.key);window.movvaMember=r
  const key=window.profileKey(),old=JSON.parse(localStorage.getItem(key)||'{}')
  if(old.profile?.ready)return
  const t=await Promise.race([bridgeAccount({op:'trainingSync'}),new Promise(ok=>setTimeout(ok,8000))])
  if(!t?.profile?.ready)return
  localStorage.setItem(key,JSON.stringify({marks:{},...old,earned:{...old.earned,...t.earned},history:old.history?.length?old.history:t.runs||[],
   profile:{...t.profile,birthDate:r.birthDate||null,gender:r.gender||null,uf:r.uf||'',homeCity:r.homeCity||''}}))
 }catch{}
}
function connectMember(r,returning){
 if(!/^[a-f0-9]{64}$/.test(r.key||'')||!r.email||!r.name)return false
 sessionStorage.setItem(sessionName,'server-v2-'+r.key)
 keepFlag('movva-returning-v2','1')
 if(!r.offline)keepFlag(offlineName,JSON.stringify(r))
 member=window.movvaMember=r
 // Quem entrou numa conta antiga depois de escolher a cidade leva a escolha para a conta.
 if(!r.homeCity&&bio.homeCity)bridgeAccount({op:'homeCity',uf:bio.uf,homeCity:bio.homeCity}).then(x=>{if(x?.ok){Object.assign(r,{uf:bio.uf||x.uf,homeCity:x.homeCity});window.dispatchEvent(new Event('movva-home'))}}).catch(()=>{})
 let old
 try{old=JSON.parse(localStorage.getItem(window.profileKey()))?.profile}catch{}
 member.savedPlan=!!old?.ready
 keepFlag('movva-inside',old?.ready||r.onboarded?'1':'0')
 // Acabou de montar o plano e entrou numa conta que já existia: fica com o plano novo.
 if(!returning&&!old?.ready){finishWeek();return true}
 if(old?.ready||r.onboarded){
  signals=null;runList=[];launch()
 }else if(returning){
  nickname=r.name;bio={birthDate:r.birthDate||null,gender:r.gender||null,uf:r.uf||'',homeCity:r.homeCity||''};go(0)
 }else finishWeek()
 return true
}
// Convite aberto pelo link, na versão do navegador.
function inviteNote(){
 const who=window.movvaInvite
 if(!who?.name)return ''
 const name=String(who.name).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 return '<p class="inviteNote"><b>'+name+'</b> convidou você'+(who.kind==='friend'?'.<br>Vocês dois ganham 20 perguntas a mais por mês no coach.':' para a MOVVA.')+'</p>'
}
function accountScreen(returning){
 return `<section class="account"><header>${logo}</header>
 <div class="body"><h1 class="show">${returning?'Bom te ver<br>'+ink('de volta!'):'Seu plano está<br>'+ink('pronto!')}</h1>
 ${returning?'':inviteNote()}
 <p>Use a mesma conta do site MOVVA.</p>
 <form novalidate>
 <button type="button" class="identity apple" data-id="apple">Continuar com Apple</button>
 <button type="button" class="identity" data-id="google">Continuar com Google</button>
 <p class="accountInfo" data-help>ou use seu e-mail</p>
 ${returning?'':'<div class="accountTabs"><button type="button">Entrar</button><button type="button">Criar conta</button></div>'}
 <div data-register hidden><label>Nome completo<input name="full_name" autocomplete="name" required minlength="2" maxlength="90"></label></div>
 <label>E-mail<input type="email" name="email" autocomplete="username" required autocapitalize="none" maxlength="254"></label>
 <div data-register hidden><label>Confirme seu e-mail<input type="email" name="email_confirm" required autocapitalize="none" maxlength="254"></label></div>
 <label>Senha<input name="password" type="password" required maxlength="128"></label>
 <div data-register hidden><label><input style="display:inline;width:18px;height:18px" type="checkbox" required name="terms"> Li e aceito os <a href="/termos">Termos de Uso</a> e a <a href="/privacidade">Política de Privacidade</a>, com o envio dos dados do coach e dos meus treinos à IA da Anthropic.</label></div>
 <div class="accountInfo">${returning?'':'Plano e treinos feitos na MOVVA ficam guardados na sua conta. '}Usamos seu código de convite como identificador e o geramos se necessário. Nenhum convite é enviado.</div>
 <div role="alert"></div><button class="primary" type="submit">Entrar</button></form>
 <button class="newAthlete" data-forgot>Esqueci ou não tenho senha</button>
 ${returning?'<button class="newAthlete" onclick="go(0)">Começar um novo perfil</button>':''}</div></section>`
}
// Troca de senha sem sair do app: e-mail, código e senha nova.
let codeSentAt=0
function recoverAccess(page,returning,typed=''){
 const body=page.querySelector('.body'),valid=v=>/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)
 let email=valid(typed)?typed.toLowerCase():typed,timer
 movvaLog('form','recuperar')
 const leave=()=>{clearInterval(timer);go(returning?7:6)}
 function draw(step){
  clearInterval(timer)
  body.innerHTML=step==='email'?`<h1 class="show">Vamos criar<br>${ink('outra senha')}</h1>
 <p>Informe o e-mail da sua conta. Enviaremos um código.</p>
 <form novalidate><label>E-mail<input type="email" name="email" autocomplete="username" autocapitalize="none" maxlength="254"></label>
 <div role="alert"></div><button class="primary" type="submit">Enviar código</button></form>
 <button class="newAthlete" data-have>Já tenho um código</button><button class="newAthlete" data-back>Voltar para entrar</button>`
 :`<h1 class="show">Confira seu<br>${ink('e-mail')}</h1>
 <p>Se houver uma conta com <b data-to></b>, o código chega em instantes. Olhe também o spam.</p>
 <form novalidate><input type="email" name="username" autocomplete="username" hidden>
 <label>Código de 6 números<input name="code" class="codeInput" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"></label>
 <label>Senha nova<input name="password" type="password" autocomplete="new-password" maxlength="128" placeholder="Pelo menos 6 caracteres"></label>
 <div role="alert"></div><button class="primary" type="submit">Salvar e entrar</button></form>
 <button class="newAthlete" data-again></button><button class="newAthlete" data-other>Usar outro e-mail</button>`
  const form=body.querySelector('form'),f=form.elements,alertBox=form.querySelector('[role=alert]'),submit=form.querySelector('[type=submit]')
  const fail=(text,el)=>{alertBox.textContent=text;el?.focus()}
  for(const el of form.querySelectorAll('input'))el.oninput=()=>{alertBox.textContent='';if(el.name==='code')el.value=el.value.replace(/\D/g,'')}
  async function run(work,label){
   if(signing)return
   signing=true
   const controls=[...body.querySelectorAll('button')].filter(b=>!b.disabled),before=submit.textContent
   controls.forEach(b=>b.disabled=true);alertBox.textContent='';submit.textContent=label
   try{await work()}
   catch{fail('Não foi possível conectar. Tente novamente.')}
   finally{signing=false;controls.forEach(b=>b.disabled=false);submit.textContent=before;if(submit.isConnected)count()}
  }
  const ask=async()=>{
   const r=await bridgeAccount({op:'forgotPassword',email})
   movvaLog('auth','forgotPassword:'+(r.retry?'conexao':r.error?movvaReason(r.error):'ok'))
   if(r.retry)throw Error()
   if(r.error)return fail(r.error)
   codeSentAt=Date.now();draw('code')
  }
  const again=body.querySelector('[data-again]')
  function count(){
   if(!again)return
   const left=Math.ceil((codeSentAt+61000-Date.now())/1000)
   again.disabled=left>0||signing
   again.textContent=left>0?'Enviar outro código em '+left+' s':'Enviar outro código'
  }
  if(step==='email'){
   f.email.value=email
   const read=()=>{email=f.email.value.trim().toLowerCase();if(valid(email))return true;fail('Confira o e-mail. Exemplo: nome@dominio.com.',f.email)}
   form.onsubmit=e=>{e.preventDefault();if(read())run(ask,'Enviando…')}
   body.querySelector('[data-have]').onclick=()=>read()&&draw('code')
   body.querySelector('[data-back]').onclick=leave
  }else{
   body.querySelector('[data-to]').textContent=email;f.username.value=email
   again.onclick=()=>run(ask,'Enviando…')
   body.querySelector('[data-other]').onclick=()=>draw('email')
   count();timer=setInterval(()=>again.isConnected?count():clearInterval(timer),1000)
   form.onsubmit=e=>{
    e.preventDefault()
    const code=f.code.value,password=f.password.value
    if(!/^\d{6}$/.test(code))return fail('Digite os 6 números do código.',f.code)
    if(password.length<6)return fail('Use pelo menos 6 caracteres na senha.',f.password)
    run(async()=>{
     const r=await bridgeAccount({op:'resetPassword',email,code,password})
     movvaLog('auth','resetPassword:'+(r.retry?'conexao':r.error?movvaReason(r.error):'ok'))
     if(r.retry)throw Error()
     if(r.error)return fail(r.error,f.code)
     clearInterval(timer)
     const inside=await bridgeAccount({op:'signIn',email,password}).catch(()=>({retry:true}))
     if(returning&&inside.key)await restoreTraining(inside)
     if(inside.error||inside.retry||!connectMember(inside,returning)){leave();document.querySelector('.account [role=alert]').textContent='Senha nova salva. Entre com ela.'}
    },'Salvando…')
   }
  }
  document.querySelector('.phone,main')?.scrollTo?.(0,0);window.scrollTo(0,0)
 }
 draw('email')
}
function bindAccount(page,returning){
 const form=page.querySelector('form'),f=form.elements,alertBox=form.querySelector('[role=alert]'),submit=form.querySelector('[type=submit]')
 const tabs=form.querySelectorAll('.accountTabs button')
 const inputs=[...form.querySelectorAll('input')]
 function validate(el,clear=false){
  const v=el.value.trim()
  let msg=''
  if(!clear&&!el.disabled){
   if(el.name==='terms'){if(!el.checked)msg='Aceite os termos para criar a conta.'}
   else if(!v)msg='Preencha este campo.'
   else if(el.name==='full_name'&&(v.length<2||!/^[\p{L}\p{M} .’'-]+$/u.test(v)||!/\p{L}/u.test(v)))msg='Use seu nome com pelo menos duas letras.'
   else if(el.type==='email'){
    if(!v.includes('@'))msg='Falta o @ no e-mail.'
    else if(!/^(?!\.)(?!.*\.\.)[a-z0-9_'+\-.]*[a-z0-9_+-]@([a-z0-9][a-z0-9\-]*\.)+[a-z]{2,}$/i.test(v))msg='Confira o e-mail. Exemplo: nome@dominio.com.'
    else if(el===f.email_confirm&&v.toLowerCase()!==f.email.value.trim().toLowerCase())msg='Os e-mails não conferem.'
   }else if(el===f.password&&register&&el.value.length<6)msg='Use pelo menos 6 caracteres.'
  }
  el.setAttribute('aria-invalid',String(!!msg))
  page.querySelector('#err-'+el.name).textContent=msg
  return !msg
 }
 for(const el of inputs){
  const error=document.createElement('span')
  error.id='err-'+el.name;error.className='fieldError';error.setAttribute('aria-live','polite')
  el.closest('label').after(error);el.setAttribute('aria-describedby',error.id)
  el.onblur=()=>{const fine=validate(el);if(fine||el.value.trim())noteField(el,fine)}
  el.oninput=()=>{
   alertBox.textContent=''
   if(el.getAttribute('aria-invalid')==='true'||el===f.email_confirm)validate(el)
   if(el===f.email&&f.email_confirm.value)validate(f.email_confirm)
  }
 }
 let register=false,provider='',needs=''
 // Só o nome do campo e o tipo de problema. O valor nunca sai daqui.
 const noted={}
 function noteField(el,fine){
  const said=page.querySelector('#err-'+el.name).textContent
  const state=fine?'ok':/Preencha/.test(said)?'vazio':/conferem/.test(said)?'diferente':/Falta o @/.test(said)?'sem-arroba':/6 caracteres/.test(said)?'curta':/Aceite/.test(said)?'nao-aceitou':'invalido'
  if(noted[el.name]===state)return
  noted[el.name]=state;movvaLog('field',(register?'criar.':'entrar.')+el.name+':'+state)
 }
 const help=form.querySelector('[data-help]')
 const social=form.querySelectorAll('[data-id]')
 function socialMode(id,step){
  mode(step==='register')
  provider=id;needs=step
  const linking=step==='link',service=id==='apple'?'Apple':'Google'
  for(const el of [f.email,f.email_confirm,f.password]){
   el.disabled=el!==f.password||!linking
   el.closest('label').hidden=el.disabled
  }
  form.querySelector('.accountTabs')?.setAttribute('hidden','')
  help.textContent=linking?'Já existe uma conta com esse e-mail. Confirme a senha da MOVVA para vincular '+service+'. Sem senha? Entre como fazia antes ou toque em Esqueci ou não tenho senha.':'Confirme seu nome e aceite os termos para criar uma conta com '+service+'.'
  submit.textContent=linking?'Vincular e entrar com '+service:'Criar conta com '+service
  social.forEach(b=>b.hidden=true)
  cancel.hidden=false
  ;(linking?f.password:f.full_name).focus()
 }
 const cancel=document.createElement('button')
 cancel.type='button';cancel.textContent='Escolher outra forma de acesso';cancel.className='newAthlete'
 cancel.onclick=()=>mode(!returning);form.append(cancel)
 social.forEach(b=>b.onclick=()=>send({op:'social',provider:b.dataset.id}))
 f.full_name.value=nickname
 function mode(create){
  register=create;provider=needs=''
  cancel.hidden=true;help.textContent='ou use seu e-mail'
  social.forEach(b=>b.hidden=false)
  form.querySelector('.accountTabs')?.removeAttribute('hidden')
  for(const el of [f.email,f.password,f.email_confirm]){
   el.closest('label').hidden=false;el.disabled=false
  }
  inputs.forEach(el=>validate(el,true))
  alertBox.textContent=''
  form.querySelectorAll('[data-register]').forEach(el=>{el.hidden=!create;el.querySelector('input').disabled=!create})
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(Boolean(i)===create)))
  f.password.autocomplete=create?'new-password':'current-password'
  f.password.minLength=create?6:1
  submit.textContent=create?'Criar conta e ver meu plano':'Entrar'
 }
 tabs.forEach((b,i)=>b.onclick=()=>{movvaLog('form',i?'criar':'entrar');mode(Boolean(i))})
 form.querySelectorAll('a').forEach(a=>a.onclick=e=>{e.preventDefault();window.webkit.messageHandlers.openMovva.postMessage('https://movvaaplicativo.com.br'+a.getAttribute('href'))})
 // Quem entrou no iPhone com Apple ou Google cria uma senha por e-mail para usar no navegador.
 page.querySelector('[data-forgot]').onclick=()=>recoverAccess(page,returning,f.email.value.trim())
 // Quem acabou de responder as perguntas está chegando agora.
 mode(!returning)
 form.onsubmit=async e=>{
  e.preventDefault()
  if(signing)return
  const invalid=inputs.filter(el=>!validate(el))
  if(invalid.length){movvaLog('auth',(register?'register':'signIn')+':campo');invalid.forEach(el=>noteField(el,false));invalid[0].focus();return}
  if(provider)return send({op:'social',provider,...(needs==='link'?{password:f.password.value}:{accepted:f.terms.checked,prepAIv1:f.terms.checked,full_name:f.full_name.value.trim(),uf:bio.uf,homeCity:bio.homeCity})})
  const input={op:register?'register':'signIn',email:f.email.value.trim().toLowerCase(),password:f.password.value}
  if(register){
   Object.assign(input,{full_name:f.full_name.value.trim(),email_confirm:f.email_confirm.value.trim().toLowerCase(),accepted:f.terms.checked,prepAIv1:f.terms.checked,uf:bio.uf,homeCity:bio.homeCity})

  }
  return send(input)
 }
 async function send(input){
  if(signing)return
  signing=true
  const controls=page.querySelectorAll('button,input:enabled')
  controls.forEach(b=>b.disabled=true)
  alertBox.textContent=''
  const label=submit.textContent
  submit.textContent='Conectando…'
  try{
   let r=await bridgeAccount(input)
   // A conta pode ter sido aceita e só a resposta ter se perdido.
   if(r.retry||r.error){
    const inside=await bridgeAccount({op:'resume'}).catch(()=>null)
    if(inside?.key&&(input.op==='social'||inside.email===input.email))r=inside
   }
   const kind=input.op==='social'?input.provider:input.op
   movvaLog('auth',kind+':'+(r.cancelled?'cancelou':r.retry?'conexao':r.needs?'falta-dado':r.error?movvaReason(r.error):'ok'))
   if(r.cancelled)return
   if(r.retry){alertBox.textContent='Não foi possível conectar. Tente novamente.';return}
   if(r.needs){
    controls.forEach(b=>b.disabled=false)
    signing=false
    socialMode(input.provider,r.needs)
    return
   }
   if(r.error){alertBox.textContent=r.error;return}
   f.password.value=''
   if(returning)await restoreTraining(r)
   if(!connectMember(r,returning))gate('Confira a conexão e retome o acesso.',true)
  }catch{gate('Não foi possível confirmar o acesso. Tente novamente.',true)}
  finally{if(!signing)return;controls.forEach(b=>b.disabled=false);submit.textContent=label;signing=false}
 }
}
let signals=null,runList=[],pending=false;
const apple=window.webkit?.messageHandlers?.health,android=window.MovvaNative;
let entryMask=0
function launch(profile){
 if(member&&profile?.ready){
  try{
   const k=window.profileKey()
   localStorage.setItem(k,JSON.stringify({...JSON.parse(localStorage.getItem(k)||'{}'),profile,healthMask:entryMask}))
  }catch{}
 }
 if(member&&!member.onboarded&&(profile?.ready||member.savedPlan))
  bridgeAccount({op:'onboarded'}).catch(()=>{})

 document.querySelector('dialog')?.remove()
 openMovva('hub',runList,profile,signals);signals=null;runList=[];thought='';measures.height=measures.weight=null;nickname='';bio={}
}
// No navegador não há app de saúde para conectar.
const sequence=[0,...(window.movvaWeb?[]:[.25]),.5,.75,.875,.9,1,2,2.5,2.6,2.7,3,5]
let nickname='',bio={},unmountBio
const trainingSpace={place:'qualquer',gear:[]}
function gearScreen(n){
 const place=n===2.6
 return `<section class="gearStep">${stepHeader(n)}<div class="body">
 <h1 class="show">${place?'Onde você vai<br>'+ink('treinar?'):'O que você tem<br>'+ink('à mão?')}</h1>
 <p class="show">${place?'Pense nos exercícios que acompanham suas corridas.':'Marque tudo que você pode usar nesse local.'}</p>
 <div class="gearMount"></div></div><footer><button class="primary" onclick="go(${place?2.7:3})">Continuar</button></footer></section>`
}
const measures={height:null,weight:null}
function stepHeader(n){
 const route=steps(),i=route.indexOf(n),total=route.length-2
 return '<header><div class="bar"><div style="width:'+i*100/total+'%"></div></div><small>'+String(i).padStart(2,'0')+' / '+total+'</small></header>'
}
function personal(n){
 const naming=n===.5
 const title=naming?'Como posso<br>te '+ink('chamar?'):'Suas '+ink('medidas')
 const subtitle=naming?'Pode ser só o primeiro nome ou um apelido.':''
 const fields=naming?'<input id="nickname" aria-label="Nome ou apelido" placeholder="Seu nome" maxlength="22" autocomplete="given-name" enterkeyhint="next">':measurePanel('height','Altura','cm',170,1,50,280)+measurePanel('weight','Peso','kg',70,.1,10,600)
 return '<section class="personal">'+stepHeader(n)+'<div class="body"><div class="show"><h1>'+title+'</h1></div>'+(naming?'<p class="show" style="--delay:.12s">'+subtitle+'</p>':'<div class="measureTabs" role="group" aria-label="Medidas"><button>Altura</button><button>Peso</button></div>')+'<form class="show" style="--delay:.21s" id="details">'+fields+(naming?'':'<div class="gesture"></div>')+'<div class="privacy">'+(naming&&importedMask!==6?'Sem e-mail por enquanto.':'<label class="remember"><input type="checkbox" id="remember">Salvar medidas neste dispositivo</label>')+'</div></form></div><footer class="show"><button type="submit" form="details" class="primary">Continuar</button>'+(naming?'':'<button onclick="skipMeasures()">Pular esta etapa</button>')+'</footer></section>'
}
function bindPersonal(page,n){
 const form=page.querySelector('form')
 if(n===.5){
  const input=form.querySelector('input')
  const opt=form.querySelector('#remember')
  if(opt){opt.checked=saveMeasures;opt.onchange=()=>saveMeasures=opt.checked}
  input.required=true;input.value=nickname
  input.oninput=()=>{nickname=input.value;input.setCustomValidity(nickname.trim()?'':'Digite seu nome ou apelido.')}
  form.onsubmit=e=>{e.preventDefault();nickname=input.value.trim();if(nickname)go(.75)}
  return
 }
 const remember=form.querySelector('#remember')
 if(!sourceName&&imported){remember.disabled=true;remember.parentElement.textContent="Exemplo fictício · medidas não serão salvas"};remember.checked=saveMeasures
 remember.onchange=()=>saveMeasures=remember.checked
 bindMeasures(page,form)
}
let saveMeasures=false,imported=false,readTimer,consumed=false
const sourceName=apple?'Apple Saúde':android?.readSelected?'Health Connect':''
const prefs=[[1,'Corridas e distâncias','M2 14h4l3-9 5 15 3-9h5'],[8,'Tempo de sono','M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z'],[16,'Batimentos em repouso','M4 17a10 10 0 1 1 16 0M12 14l5-6'],[32,'Variação entre batimentos','M3 9v5m5-9v14m5-11v8m5-13v18m4-12v6'],[64,'Passos diários','M6 5q-4 0-3 8h7q0-8-4-8M4 16h5v3H4zM17 2q-4 0-3 8h7q0-8-4-8M15 13h5v3h-5z'],[2,'Altura','M12 2v20M7 7l5-5 5 5M7 17l5 5 5-5'],[4,'Peso','M6 8h12l3 13H3ZM9 8V6a3 3 0 0 1 6 0v2']]
let selection=apple?127:0, importedMask=0, entryId=0
function steps(){return importedMask===6?sequence.filter(n=>n!==2.5):sequence}
function appleCard(){
 const benefits=[[1,'Corridas e passos','Entender seu ritmo e sua rotina.'],[8,'Sono e batimentos','Acompanhar sua recuperação.'],[2,'Altura e peso','Preencher seu perfil mais rápido.']]
 return `<section class="connect-first appleEntry">${stepHeader(.25)}<div class="body">${art()}
 <h1 class="show">Vamos conhecer<br>seu ${ink('corpo?')}</h1>
 <p class="show">Você escolhe o que compartilhar na tela do Apple Saúde. A MOVVA só lê os dados.</p>
 <div class="benefits">${benefits.map(([bit,name,copy],i)=>`<div class="show" style="--delay:${170+i*115}ms"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${prefs.find(p=>p[0]===bit)[2]}"/></svg><div><strong>${name}</strong><small>${copy}</small></div></div>`).join('')}</div>
 <div role="status" class="result"></div></div>
 <footer><button class="primary"></button><button class="manual"></button></footer></section>`
}
function bindApple(page,primary,skip,status){
 const draw=()=>{
  primary.disabled=skip.disabled=pending
  primary.textContent=pending?'Conectando…':consumed?'Continuar':'Conectar ao Apple Saúde'
  skip.textContent=consumed?'Descartar dados e continuar':'Configurar depois'
 }
 skip.onclick=()=>{if(!pending){clearRead();go(.5)}}
 primary.onclick=()=>{
  if(pending)return
  if(consumed)return go(.5)
  const id=++entryId
  pending=true;draw()
  const show=msg=>{
   status.textContent=msg
   if(!reduced.matches)status.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:220})
  }
  show('Aguardando o Apple Saúde…')
  const finish=(data={},requestId)=>{
   if(requestId!==id||window.movvaEntryHealth!==finish)return
   clearTimeout(readTimer);delete window.movvaEntryHealth
   if(data.error){
    cancelRead();draw();show('Não foi possível conectar. Tente de novo ou configure depois.');return
   }
   clearRead()
   applyRead(data)
   importedMask=(measures.height?2:0)|(measures.weight?4:0)
   const messages=consumed?['Consultando seu histórico…',runList.length?'Organizando suas corridas…':'Organizando seus dados…','Personalizando sua experiência…']:['Sem registros disponíveis. Vamos continuar manualmente.']
   function tick(i){
    if(!pending||entryId!==id)return
    if(i===messages.length){cancelRead();go(.5);return}
    show(messages[i])
    readTimer=setTimeout(()=>tick(i+1),consumed?620:1900)
   }
   tick(0)
  }
  window.movvaEntryHealth=finish
  readTimer=setTimeout(()=>finish({error:true},id),120000)
  try{apple.postMessage('entry:'+id+':127')}catch{finish({error:true},id)}
 }
 draw()
}
function art(){
 return '<div class="floaters" aria-hidden="true">'+[
 '<path d="M6 39L15 16Q25 29 32 22L45 32Q62 35 61 44H6ZM7 38L60 40M33 26L29 32M40 30L36 35"/>',
 '<path d="M8 39C1 10 51 57 34 25S61 2 56 18" stroke-dasharray="4 5"/><circle cx="9" cy="40" r="4"/><path d="M48 17L57 10L62 21"/>',
 '<circle cx="39" cy="10" r="5" fill="currentColor"/><path d="M14 24L25 15L37 20L45 27L58 18M35 20L26 32L42 37L49 49M26 32L17 43L5 38"/>'
 ].map(x=>'<svg viewBox="0 0 68 56" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">'+x+'</svg>').join('')+'</div>'
}
function connectCard(){
 if(apple)return appleCard()
 return `<section class="connect-first">${stepHeader(.25)}<div class="body">${art()}
 <h1 class="show">Vamos ${ink('conectar?')}</h1>
 ${sourceName?'<p class="show">Escolha o que ler do '+sourceName+'.</p>':'<div style="height:20px" aria-hidden="true"></div>'}
 <div class="switches">${prefs.map(([id,title,path],i)=>`<div class="metric"><button role="switch" aria-checked="${!!(selection&id)}" data-id="${id}" style="--i:${i}"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg><span>${title}</span><i></i></button></div>`).join('')}</div>
 <div role="status" class="result"></div></div>
 <footer class="show"><button class="primary"></button><button class="manual">Continuar sem conectar</button></footer></section>`
}
function cancelRead(){clearTimeout(readTimer);delete window.movvaEntryHealth;pending=false}
function clearRead(){
 entryMask=0
 if(imported){measures.height=measures.weight=null;saveMeasures=false;imported=false}
 runList=[];signals=null;consumed=false;importedMask=0
}
function bindConnect(page){
 const primary=page.querySelector('.primary'),skip=page.querySelector('.manual'),status=page.querySelector('.result')
 if(apple)return bindApple(page,primary,skip,status)
 const buttons=page.querySelectorAll('[role=switch]')
 function render(){
  skip.disabled=pending
  primary.disabled=pending||!selection
  primary.textContent=pending?'Consultando…':consumed?'Continuar':sourceName?'Conectar '+sourceName:'Conectar Saúde'
  skip.textContent=consumed?'Descartar leitura e seguir':'Continuar sem conectar'
  for(const b of buttons){b.disabled=pending;b.setAttribute('aria-checked',!!(selection&Number(b.dataset.id)))}
 }
 for(const b of buttons)b.onclick=()=>{clearRead();selection^=Number(b.dataset.id);status.textContent='';render()
  if(!reduced.matches){
   b.querySelector('svg').animate([{transform:'scale(1)'},{transform:'scale(.82) rotate(-8deg)'},{transform:'scale(1.14)'},{transform:'scale(1)'}],{duration:330})
   b.querySelector('i').animate([{scale:1},{scale:1.09},{scale:1}],{duration:250})
  }}
 function advance(discard){
  if(document.querySelector('.coachNotice[open]'))return
  const values={1:runList.length,2:measures.height,4:measures.weight,8:signals?.sleep,16:signals?.rest,32:signals?.sdnn||signals?.rmssd,64:signals?.steps!=null}
  const missing=prefs.filter(([id])=>discard||!(selection&id)||!values[id])
  if(!missing.length)return go(.5)
  const dialog=document.createElement('dialog')
  dialog.className='coachNotice'
  dialog.setAttribute('aria-labelledby','noticeTitle')
  dialog.setAttribute('aria-describedby','noticeList noticeText')
  const title=discard?'Continuar sem conectar?':missing.length===1?'Um dado ficou de fora':missing.length+' dados ficaram de fora'
  const count=prefs.length-missing.length
  const detail=discard?'Nenhum dado de saúde será importado.':missing.map(([,name,path],i)=>
   `<span style="--delay:${145+i*38}ms"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path pathLength="1" d="${path}"/></svg>${name}</span>`).join('')
  const recovery=missing.some(([id])=>id&(1|8|16|32))
  dialog.innerHTML=`<div class="noticeHead"><div class="dataRing" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none" stroke-width="5"><circle cx="32" cy="32" r="28" stroke="#383a39"/><circle cx="32" cy="32" r="28" pathLength="7" stroke-linecap="round" stroke="var(--lime)" stroke-dasharray="7" stroke-dashoffset="${missing.length}"/></svg>
    <b>${count}<small>/7</small></b></div>
    <div><strong>Coach MOVVA</strong><div>${count} de 7 dados disponíveis</div></div></div>
   <h2 id="noticeTitle">${title}</h2>
   <div id="noticeList">${detail}</div>
   <div id="noticeText">${recovery?'Com esses dados, o coach pode ajustar melhor seus treinos.':'Esses dados ajudam a completar seu perfil de atleta.'} Você pode conectar depois.</div>
   <button autofocus>Revisar opções</button><button>Continuar mesmo assim</button>`
  document.body.append(dialog)
  dialog.onclose=()=>dialog.remove()
  const [review,proceed]=dialog.querySelectorAll('button')
  const trigger=discard?skip:primary
  const from=trigger.getBoundingClientRect()
  dialog.showModal()
  const rect=dialog.getBoundingClientRect()
  const edge=Math.min(rect.height-26,Math.max(26,from.top+from.height/2-rect.top))
  const pill=`inset(${edge-26}px 10px ${rect.height-edge-26}px 10px round 32px)`
  const full='inset(0px 0px 0px 0px round 32px)'
  if(!reduced.matches)dialog.animate([{clipPath:pill,background:'#171717'},{clipPath:full,background:'#ffffff'}],{duration:380,easing:'cubic-bezier(.18,.84,.22,1)'})
  async function leave(next){
   if(dialog.dataset.exit)return
   if(next){
    if(discard){clearRead();selection=0}
    go(.5)
   }
   dialog.dataset.exit=next?'next':'review'
   if(!reduced.matches){
    const start=getComputedStyle(dialog).clipPath
    const end=next?{transform:'translateY(38px)',opacity:0}:{clipPath:pill,opacity:0}
    const motion=dialog.animate([{clipPath:start==='none'?full:start,transform:'translateY(0)',opacity:1},end],{duration:225,easing:'cubic-bezier(.38,0,.55,1)',fill:'forwards'})
    await motion.finished.catch(()=>{})
   }
   dialog.close()
   if(!next&&!discard){
    const rows=missing.map(([id])=>page.querySelector('[data-id="'+id+'"]'))
    rows[0].focus({preventScroll:true})
    rows[0].scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'})
    if(!reduced.matches)rows.forEach((row,i)=>row.animate([{boxShadow:'inset 0 0 0 0 #b3c70000'},{boxShadow:'inset 0 0 0 2px #afc000',offset:.26},{boxShadow:'inset 0 0 0 0 #b3c70000'}],{duration:1100,delay:i*65}))
   }
  }
  dialog.oncancel=e=>{e.preventDefault();leave(false)}
  review.onclick=()=>leave(false)
  proceed.onclick=()=>leave(true)
 }
 skip.onclick=()=>advance(true)
 primary.onclick=()=>{
  if(consumed)return advance(false)
  pending=true;render()
  const finish=(data={})=>{
   cancelRead()
   applyRead(data)
   status.textContent=consumed?'':(data.error||'Sem registros disponíveis. Continue sem conectar.')
   render()
  }
  window.movvaEntryHealth=finish
  readTimer=setTimeout(()=>finish({error:'Sem resposta. Tente novamente.'}),90000)
  try{if(apple)apple.postMessage('entry:'+selection);else if(sourceName)android.readSelected(selection,true);else finish({error:'Saúde indisponível neste dispositivo.'})}catch{finish({error:'Leitura indisponível.'})}
 }
 render()
}



function applyRead(data){
   const safe=window.pickHealth(data,selection)
   signals=window.summarizeRecovery(safe)
   runList=filterRuns(safe.rows)
   if(Number.isFinite(safe.height)&&safe.height>=50&&safe.height<=280){measures.height=Math.round(safe.height);imported=true}
   if(Number.isFinite(safe.weight)&&safe.weight>=10&&safe.weight<=600){measures.weight=Math.round(safe.weight*10)/10;imported=true}
   entryMask=apple?((runList.length?1:0)|(safe.height>0?2:0)|(safe.weight>0?4:0)|
    (safe.sleep?.length?8:0)|(safe.restSeries?.length?16:0)|(safe.sdnnSeries?.length?32:0)|
    (Number.isFinite(safe.steps)?64:0)):selection&121
   consumed=!!(signals||runList.length||imported)
}
function skipMeasures(){
 if(!(importedMask&2))measures.height=null
 if(!(importedMask&4))measures.weight=null
 if(!importedMask){imported=false;saveMeasures=false}
 go(2.6)
}

function measureArt(key){
 if(key==='height')return `<svg viewBox="0 0 320 290" aria-hidden="true" class="instrument">
 <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M16 269H275V12"/>
 ${Array.from({length:53},(_,i)=>`<path d="M275 ${269-i*4.5}h-${i%10?i%2?6:10:18}" stroke-width="1"/>${i%10?'':`<text x="283" y="${273-i*4.5}">${i*5}</text>`}`).join('')}
 <ellipse cx="105" cy="268" rx="60" ry="4" fill="#dadecf" stroke="none"/>
 <g class="figure" stroke-linejoin="round" stroke-width="3">
 <path d="M93 108L86 155L81 192M117 108L124 155L129 192M79 48L64 82L47 58M131 48L144 86L133 105"/>
 <path d="M45 60l-6-9m5 5-1-10m1 10 5-6M105 31v10"/>
 <circle cx="105" cy="17" r="15" fill="white"/>
 <path d="M90 13Q93 -4 112 3L121 13Z" fill="#171a16"/><path d="M101 13h26" stroke="#171a16"/>
 <path d="M108 18h.4m5 5q-3 3-6 0" stroke-width="2"/>
 <path d="M81 79L129 79L134 118L109 121L105 106L101 121L76 118Z" fill="#434741"/>
 <path d="M76 83l1-23-10-6 9-13 19-5q10 12 20 0l19 5 9 13-11 6-2-4 3 27Z" fill="#171a16"/>
 ${mark.replace('<svg ','<svg x="81" y="51" width="48" height="12" ')}
 <path d="M75 188h12l3 11H63q-1-5 12-11ZM123 188h12l14 7v4h-27Z" fill="#e3ff00"/>
 <path d="M73 195h14m40 0h12" stroke-width="1.5"/>
 </g><g class="guide"><path d="M22 0H275" stroke-dasharray="4 5" stroke-width="1.4"/><circle cx="275" r="5" fill="#e3ff00"/><text x="252" y="-9" text-anchor="end" class="hand"></text></g></g>
 <g transform="translate(215 199)"><g class="dragCue">
 <rect x="-17" y="-29" width="34" height="58" rx="17" fill="#e6ff00"/>
 <path d="M-6 -11l6 -6 6 6M0 -16V16M-6 11l6 6 6 -6" fill="none" stroke="#171915" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g></g></svg>`
 return `<svg viewBox="0 0 320 290" aria-hidden="true" class="instrument">
 <rect x="25" y="20" width="270" height="256" rx="35" fill="#171916"/>
 <rect x="25" y="14" width="270" height="255" rx="35" fill="white" stroke="#171916" stroke-width="3"/>
 <svg x="41" y="34" width="238" height="95" overflow="hidden"><rect width="238" height="95" rx="19" fill="#eff1eb"/>
 <path d="M7 54Q119 -5 231 54" fill="none" stroke="#bcc2b6"/>
 <g class="wheel">${Array.from({length:51},()=>'<g><path stroke="#141713"/><text text-anchor="middle" y="-145"></text></g>').join('')}</g>
 <path d="M119 3V43" stroke="#141713" stroke-width="6" stroke-linecap="round"/><path d="M119 3V43" stroke="#dcff00" stroke-width="3" stroke-linecap="round"/></svg>
 <text class="mass" x="160" y="191" text-anchor="middle"></text>
 <g fill="#edf0e9" stroke="#c9cec3"><ellipse cx="93" cy="228" rx="39" ry="16"/><ellipse cx="227" cy="228" rx="39" ry="16"/></g>
 <circle cx="160" cy="227" r="20" fill="#171916"/>
 ${mark.replace('<svg ','<svg x="143" y="211" width="34" height="31" style="background:#191b18;border-radius:10px" ')}</svg>`
}
function measurePanel(key,label,unit,base,delta,min,max){
 return `<div class="metricPanel" data-key="${key}" data-base="${base}" ${key==='weight'?'hidden':''}>${measureArt(key)}
 <div class="adjust"><button type="button" aria-label="Diminuir ${label}">−</button>
 <label><input id="${key}" aria-label="${label} em ${unit}" inputmode="${delta===1?'numeric':'decimal'}" data-min="${min}" data-max="${max}" data-step="${delta}" maxlength="6" placeholder="${base}" enterkeyhint="next"><b>${unit}</b></label>
 <button type="button" aria-label="Aumentar ${label}">+</button></div></div>`
}
function bindMeasures(page,form){
 const panels=[...form.querySelectorAll('.metricPanel')],tabs=[...page.querySelectorAll('.measureTabs button')]
 const next=page.querySelector('.primary'),hint=page.querySelector('.gesture')
 let active=0,lastPulse=-100
 function pulse(){
  if(performance.now()-lastPulse<70)return
  lastPulse=performance.now()
  if(window.webkit?.messageHandlers?.selectionTick)window.webkit.messageHandlers.selectionTick.postMessage('tick')
  else android?.selectionTick?.()
 }
 function select(i){
  active=i
  panels.forEach((p,j)=>{p.hidden=i!==j;tabs[j].setAttribute('aria-pressed',i===j)})
  page.querySelector('h1').innerHTML=i?'Quanto você '+ink('pesa?'):'Qual é a sua '+ink('altura?')
  hint.textContent=i?'Deslize a balança para os lados ou digite.':'Arraste para cima ou para baixo ou use + e −.'
  next.textContent=i||importedMask&4?'Continuar':'Ajustar peso'
 }
 tabs.forEach((t,i)=>t.onclick=()=>{if(form.reportValidity())select(i)})
 form.onsubmit=e=>{e.preventDefault();if(!active&&!(importedMask&4))select(1);else go(2.6)}
 for(const box of panels){
  const key=box.dataset.key,height=key==='height',input=box.querySelector('input'),svg=box.querySelector('.instrument')
  const base=+box.dataset.base,unit=+input.dataset.step,min=+input.dataset.min,max=+input.dataset.max
  const fmt=x=>String(x).replace('.',',')
  input.value=measures[key]===null?'':fmt(measures[key])
  const wheel=svg.querySelector('.wheel')
  let lastCenter
  function draw(){
   const raw=input.value.trim().replace(',','.'),num=Number(raw)
   const ok=(height?/^\d+$/:/^\d+(?:\.\d)?$/).test(raw)&&num>=min&&num<=max
   input.setCustomValidity(!raw||ok?'':'Use um valor entre '+min+' e '+max+(height?' cm.':' kg, com até uma casa decimal.'))
   measures[key]=ok?num:null
   const v=ok?num:base
   if(height){
    const k=v*.9/200
    svg.querySelector('.figure').setAttribute('transform',`translate(105 269) scale(${k}) translate(-105 -200)`)
    svg.querySelector('.guide').setAttribute('transform','translate(0 '+(269-v*.9)+')')
    svg.querySelector('.hand').textContent=ok?v+' cm':''
   }else{
    const center=Math.round(v)
    if(lastCenter!==center)Array.from(wheel.children).forEach((g,i)=>{
     const x=center*5+i-25,major=x%5===0
     g.setAttribute('transform','rotate('+((i-25)*1.8)+')')
     g.style.display=x<min*5||x>max*5?'none':''
     g.firstChild.setAttribute('d','M0 -179v'+(major?17:8))
     g.lastChild.textContent=major?x/5:''
    })
    lastCenter=center
    wheel.setAttribute('transform','translate(119 204) rotate('+((center-v)*9)+')')
    svg.querySelector('.mass').textContent=ok?fmt(v)+' kg':'— kg'
   }
  }
  function set(v){
   const x=Math.max(min,Math.min(max,+v.toFixed(1)))
   if(x===measures[key])return
   input.value=fmt(x);draw();pulse()
  }
  draw();input.oninput=draw
  box.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>set((measures[key]??base)+(i?unit:-unit)))
  let start,origin,moved,ratio
  const position=e=>height?e.clientY:e.clientX
  svg.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return
   ratio=320/svg.getBoundingClientRect().width;svg.setPointerCapture(e.pointerId);start=measures[key]??base;origin=position(e);moved=false
  }
  svg.onpointermove=e=>{
   if(!svg.hasPointerCapture(e.pointerId))return
   const d=(origin-position(e))*ratio
   if(Math.abs(d)>2)moved=true
   if(moved)set(start+Math.round(d/(height ? .9 : 2.9))*unit)
  }
 }
 select(importedMask&2?1:0)
}

function timeText(m){
 return m<60?m+' min':Math.floor(m/60)+'h'+(m%60?' '+m%60+' min':'')
}
function weekPlan(duration){
 return {week:[0,1,2,3,4,5,6],days:7,mins:Math.min(duration,40),availability:{days:[0,1,2,3,4,5,6],minutes:duration}}
}
function meterHTML(){
 return `<div class="meter">
 <svg viewBox="0 0 300 235" aria-hidden="true">
 ${Array.from({length:61},(_,i)=>`<line transform="rotate(${i*4-120} 150 150)" x1="150" x2="150" y1="22" y2="31" stroke-linecap="round" stroke-width="${i%5?1.6:2.5}"/>`).join('')}
 <circle class="halo" cx="150" cy="26" fill="currentColor" opacity=".16"/><circle class="needle" cx="150" cy="26" r="6" stroke="currentColor" stroke-width="5" fill="white"/>
 </svg>
 <div class="readTime"><b></b><small>por treino</small></div>
 <div class="timeSlide"><button type="button" data-diff="-5" aria-label="Diminuir cinco minutos">−</button><input aria-label="Minutos disponíveis por treino" type="range" min="15" max="240" step="5"><button type="button" data-diff="5" aria-label="Aumentar cinco minutos">+</button></div>
 </div>
 <div class="volumeHint" role="status"></div>`
}
function mountMeter(root,host,onChange){
 const $=s=>root.querySelector(s),slider=$('input'),needle=$('.needle'),svg=$('svg')
 const fx=document.createElement('div')
 fx.className='speedFX'
 fx.setAttribute('aria-hidden','true')
 fx.innerHTML='<div class="aura"></div>'+Array.from({length:44},(_,i)=>
  `<i style="--angle:${i*137.508}deg;--flight:${1.1+(i%9)*.097}s;--delay:-${i*.317}s;--distance:${46+i%5*4}vmax;--length:${4+i%6}vmax"></i>`).join('')
 host.prepend(fx)
 const ticks=[...svg.querySelectorAll('line')]
 const prop=(key,v)=>host.style.setProperty('--'+key,v)
 const halo=$('.halo')
 let target,angle,heat,targetHeat,velocity=0,last=0,frame=0,drag=null
 function render(now){
  frame=0
  if(!root.isConnected)return
  const dt=Math.max(.001,Math.min(.05,(now-last)/1000))
  last=now
  // Critically damped motion retains velocity when the target moves.
  const k=drag===null?30:64,decay=Math.exp(-k*dt)
  const offset=angle-target,carry=velocity+k*offset
  angle=target+(offset+carry*dt)*decay
  velocity=(velocity-k*carry*dt)*decay
  heat+= (targetHeat-heat)*(1-Math.exp(-dt*16))
  if(!reduced.matches&&(Math.abs(angle-target)>.025||Math.abs(velocity)>.5||Math.abs(heat-targetHeat)>.001)){
   frame=requestAnimationFrame(render)
  }else{angle=target;velocity=0;heat=targetHeat}
  const hue=heat<.5?164-heat*138:190*(1-heat)
  prop('power',heat?'hsl('+hue+' 88% 44%)':'#818782')
  prop('tone',heat?'hsl('+hue+' 87% '+(23+13*heat**5)+'%)':'#525852')
  prop('hue',hue)
  prop('glow',heat ? .45+.5*heat:0)
  prop('streak',Math.max(0,heat-.32)*.73)
  const transform='rotate('+angle+' 150 150)'
  needle.setAttribute('transform',transform)
  halo.setAttribute('transform',transform)
  halo.setAttribute('r',14+Math.min(6,Math.abs(velocity)/60))
  const marker=(angle+120)/4
  ticks.forEach((tick,i)=>{
   const distance=marker-i
   const lift=Math.max(0,1-Math.abs(distance)/4)**2
   tick.setAttribute('y1',(i%5?22:15)-lift*6)
   tick.setAttribute('stroke',distance<-.5?'#222b263d':'hsl('+(164+(hue-164)*i/Math.max(1,marker))+' 85% 43%)')
  })
 }
 function glide(next){
  target=next
  if(angle===undefined||reduced.matches){
   if(frame)cancelAnimationFrame(frame)
   angle=target;heat=targetHeat;velocity=0;render(performance.now())
  }else if(!frame){last=performance.now();frame=requestAnimationFrame(render)}
 }
 function update(count,m){
  const total=count*m
  targetHeat=Math.min(1,total/600)
  const strength=Math.max(0,Math.min(1,(total-360)/480))
  prop('jitter',1.3*strength+'px')
  host.classList.toggle('volumeMotion',strength>0)
  glide(drag??((m-15)*240/225-120))
  slider.value=m
  slider.setAttribute('aria-valuetext',timeText(m))
  const format=n=>n<60?n+' min':Math.floor(n/60)+'h'+(n%60?String(n%60).padStart(2,'0'):'')
  $('.readTime b').textContent=format(m)
  $('.volumeHint').textContent=''
 }

 slider.oninput=()=>onChange(+slider.value)
 root.querySelectorAll('[data-diff]').forEach(b=>b.onclick=()=>onChange(Math.max(15,Math.min(240,+slider.value+Number(b.dataset.diff)))))
 function turn(e){
  const r=svg.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=r.top+r.width/2-e.clientY
  if(Math.hypot(x,y)<r.width*.23)return
  const angle=Math.atan2(x,y)*180/Math.PI
  if(Math.abs(angle)>150)return
  drag=Math.min(120,Math.max(-120,angle))
  const value=15+5*Math.round(45*(drag+120)/240)
  if(value!==+slider.value)onChange(value)
  else glide(drag)
 }
 svg.onpointerdown=e=>{if(e.isPrimary&&e.button===0){svg.setPointerCapture(e.pointerId);turn(e)}}
 svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))turn(e)}
 svg.onlostpointercapture=()=>{drag=null;glide((+slider.value-15)*240/225-120)}
 return update
}

function finishWeek(){
 window.movvaNewPlan=true
 movvaLog('done','onboarding')
 launch({...bio,...trainingSpace,name:nickname||'Atleta',...(saveMeasures&&sourceName?measures:{}),ready:true,goal:['begin','five','ten','half','walk','back','performance','habit','marathon'][goal],target:raceGoals.includes(goal)?raceDay:'',walkLevel:goal===4?level:0,level:goal===4?'start':['start','returning','frequent'][level],...weekPlan(mins),normal:Math.min(mins,40),note:thought.trim()})
}
function calendar(){
 return `<section class="schedule">${stepHeader(3)}<div class="body">
 <h1 class="show">Quanto tempo<br>${ink('por treino?')}</h1>
 <div class="volumeUI">${meterHTML()}</div>
 <p>Treine quando quiser.</p></div>
 <footer class="show"><button class="primary" onclick="go(5)">Continuar</button></footer></section>`
}
function bindCalendar(page){
 const update=mountMeter(page.querySelector('.volumeUI'),page,m=>{mins=m;update(1,m)})
 update(1,mins)
}
function ending(){
 const planned=weekPlan(mins)
 if(goal===4)planned.mins=[5,10,15][level]
 const titles=[['Começar a','correr'],['Completar','5 km'],['Chegar aos','10 km'],['Preparar','uma meia'],['Só','caminhar'],['Voltar a','treinar'],['Melhorar','meu ritmo'],['Manter uma','rotina'],['Preparar a','maratona']]
 const [action,target]=titles[goal]
 const icon=d=>`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${d}"/></svg>`
 return `<section class="recap"><header>${logo}<button onclick="go(1)">Revisar escolhas ${icon('M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4')}</button></header>
 <div class="body">
 <div class="finishHero show">
 <svg class="finishArt" aria-hidden="true" viewBox="0 0 170 230" fill="none">
 ${Array.from({length:9},(_,i)=>`<path d="M${190-i*14} 240 C${56-i*14} 130 ${239-i*6} 135 95 67" stroke="#b5bdb1" opacity=".73"/>`).join('')}
 <path class="trail" pathLength="1" d="M134 240C0 130 215 135 95 67" stroke="var(--lime)" stroke-width="3"/>
 <circle cx="95" cy="67" r="12" fill="#343b1b"/><circle cx="95" cy="67" r="6" fill="var(--lime)"/>
 <g transform="rotate(9 95 67)"><path d="M95 67V17" stroke="#191c17" stroke-width="2.5"/><path stroke="#171917" stroke-width="2" stroke-linejoin="round" fill="var(--lime)" d="M96 17h36l-9 12 9 12H96Z"/></g>
 </svg>
 <span id="hello"></span><h1>${action}<br>${ink(target)}</h1>
 <button class="levelEdit" onclick="go(2)">${goal===4?[5,10,15][level]+' min por caminhada':levels[level]} ${icon('M9 6l6 6-6 6')}</button>
 </div>
 <div class="weekview show" style="--delay:.12s">
 <div class="weekhead"><h2>Até ${planned.mins} min por treino</h2><button onclick="go(3)">Editar</button></div>
 </div>
 <details class="coachNote"><summary onclick="slideNote(event,this)">${icon('M21 11a9 9 0 0 1-12 9L3 21l1-6a9 9 0 1 1 17-4ZM8 10h8m-8 4h5')}Deixar uma nota para o coach ${icon('M6 9l6 6 6-6')}</summary><div class="noteBody"><textarea aria-label="Rotina" maxlength="180" placeholder="Só consigo correr antes do trabalho." oninput="thought=this.value"></textarea></div></details>
 </div><footer class="show"><button class="primary" onclick="member?finishWeek():go(6)">Começar</button></footer></section>`
}

function slideNote(event,button){
 event.preventDefault()
 const panel=button.parentElement,body=button.nextElementSibling
 const expand=panel.dataset.expanded!=='yes'
 const h=panel.open?body.getBoundingClientRect().height:0
 const opacity=h?getComputedStyle(body).opacity:0
 panel.dataset.expanded=expand?'yes':'no'
 button.setAttribute('aria-expanded',String(expand))
 panel.open=true
 body.inert=!expand
 body.getAnimations().forEach(a=>a.cancel())
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 const anim=body.animate([{height:h+'px',opacity},{height:(expand?body.scrollHeight:0)+'px',opacity:expand?1:0}],
  {duration:reduce?0:expand?360:245,easing:'cubic-bezier(.2,.8,.2,1)'})
 anim.onfinish=()=>{
  if(panel.dataset.expanded!==(expand?'yes':'no'))return
  panel.open=expand
  if(expand&&panel.isConnected)body.scrollIntoView({block:'nearest',behavior:reduce?'instant':'smooth'})
 }
}


const logo="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1000 252\" role=\"img\" aria-label=\"MOVVA\">\n  <g id=\"passada\" fill=\"#e3ff00\">\n    <circle cx=\"231\" cy=\"29\" r=\"27\"/>\n    <path d=\"M51 127 130 40H180L224 85 294 76 249 114Q225 134 199 112L155 72 75 126Z\"/>\n    <path d=\"M1 250 35 204 74 192 143 100Q146 98 151 101L251 165 234 192 165 214 201 174 157 154 101 210Q95 216 81 221Z\"/>\n  </g>\n  <g id=\"movva\" fill=\"#fff\" fill-rule=\"evenodd\">\n    <path d=\"M310 186 358 68H392L410 116 466 68H501L454 186H424L449 123 396 168 374 122 348 186Z\"/>\n    <path d=\"M548 68H606Q632 68 622 94L594 164Q585 186 562 186H500Q475 186 485 160L512 93Q522 68 548 68ZM548 99 526 154H559L581 99Z\"/>\n    <path d=\"M634 68H669L674 142 718 68H757L681 186H643Z\"/>\n    <path d=\"M770 68H805L810 142 854 68H893L817 186H779Z\"/>\n    <path d=\"M837 186 913 68H966L990 186H950L946 166H890L877 186ZM909 136H941L934 99Z\"/>\n  </g>\n</svg>\n",mark=logo.slice(0,logo.indexOf('</g>')+4).replace('1000 252','300 252')+'</svg>'
let step=0,goal=0,level=0,mins=30,thought=''
const goals=['Começar a correr','Completar 5 km','Chegar aos 10 km','Preparar uma meia','Só caminhar','Voltar a treinar','Melhorar meu ritmo','Manter uma rotina','Preparar uma maratona'],levels=['Estou começando','Estou voltando','Já corro com frequência']
const icons=['M4 26L14 6l5 13 4-7 5 14','M6 28V4l20 5-20 7','M4 25L26 5M8 5h18v18','M5 22a12 12 0 1 1 22 0M16 19l6-9']
function options(arr,id,v){return '<div class="pile">'+arr.map((a,i)=>`<button class="pill show" style="--delay:${.23+i*.075}s" aria-pressed="${i===v}" onclick="choose(this,'${id}',${i})"><svg viewBox="0 0 32 32"><path d="${i===4?'M19 5a2 2 0 1 0 .01 0M10 16l3-5 5-1 4 6 5 1M18 10l-3 9 5 3 2 7M15 19l-3 6-6 3':icons[i]}" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"/></svg>${a}<span></span></button>`).join('')+'</div>'}
let raceDay=""
const raceGoals=[1,2,3,8]
function pathways(){
 const ids=[4,0,5,7,6,1]
 const labels=["Só caminhar","Começar a correr","Voltar a treinar","Manter uma rotina","Melhorar meu ritmo","Preparar uma prova"]
 const strokes=["M18 4a2 2 0 1 0 .1 0M8 16l4-5 6-1 4 6 5 1M18 10l-3 9 5 3 2 7M15 19l-3 6-6 3",icons[0],"M6 6v8h8M6 14a11 11 0 1 1 2 10","M6 8h20v19H6zM6 13h20M11 5v5M21 5v5M12 20l3 3 5-6",icons[3],icons[1]]
 return '<div class="pile paths">'+ids.map((id,i)=>`<button class="pill show" style="--delay:${.1+i*.045}s" aria-pressed="${goal===id||id===1&&raceGoals.includes(goal)}" onclick="choose(this,'goal',${id})"><svg viewBox="0 0 32 32"><path d="${strokes[i]}" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>${labels[i]}<span></span></button>`).join('')+'</div>'
}
function raceFields(){
 if(!raceGoals.includes(goal))return ''
 const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1)
 return `<div class="raceFields"><label>Distância<select onchange="goal=Number(this.value)">${raceGoals.map((v,i)=>`<option value="${v}" ${v===goal?'selected':''}>${['5 km','10 km','Meia maratona','Maratona'][i]}</option>`).join('')}</select></label><label>Data opcional<input type="date" value="${raceDay}" min="${tomorrow.toLocaleDateString('sv-SE')}" onchange="if(this.validity.valid)raceDay=this.value;else{this.value='';raceDay='';this.setCustomValidity('Escolha uma data futura.');this.reportValidity();this.setCustomValidity('')}"></label></div>`
}
function choose(el,id,i){if(id==='goal'){if((goal===4)!==(i===4))level=0;if(i===5)level=1;if(i===6)level=2;goal=i;}else level=i;for(const b of el.parentElement.children)b.setAttribute('aria-pressed',b===el)}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');const track=`<svg class="route" viewBox="0 0 390 720" aria-hidden="true"><g fill="none" stroke-width="1.3">${[0,1,2,3,4,5].map((n)=>'<path pathLength="1" transform="translate('+n*9+' '+n*7+')" d="M-40 241C179 -54 402 95 268 205S-150 479 69 544 325 367 446 511" stroke="'+(n===2?'#e3ff00':'#27342740')+'"/>').join('')}</g></svg>`
function ink(word,oval=false){
const path=oval?'M158 13C136 -1 34 -4 10 21C-20 51 67 59 153 47C213 39 208 3 134 4C67 4 -5 16 2 38C6 53 51 59 111 54':'M5 47Q92 39 196 44Q81 47 65 53L132 52'
return '<em>'+word+'<svg aria-hidden="true" class="pen" viewBox="0 0 200 58" preserveAspectRatio="none"><path pathLength="1" d="'+path+'"/></svg></em>'
}
function transition(n){
const main=document.querySelector("main")
main.querySelectorAll(".gone").forEach(el=>el.remove())
const old=main.querySelector("section")
if(!old||reduced.matches||window.boot)return null
old.setAttribute("inert","")
old.setAttribute("aria-hidden","true")
old.classList.toggle("back",step>n)
old.classList.add("gone")
old.addEventListener("animationend",e=>{if(["fadeOut","depart"].includes(e.animationName))old.remove()})
return old
}
function card(n){if(n===2.6||n===2.7)return gearScreen(n);if(n===6||n===7)return accountScreen(n===7);if(n===.75||n===.875)return `<section class="bioStep">${stepHeader(n)}<div class="body"><h1>${n===.75?'Quando você<br>'+ink('nasceu?'):'Qual é o seu<br>'+ink('gênero?')}</h1></div><div class="bioMount"></div></section>`;if(n===.9)return `<section class="bioStep">${stepHeader(n)}<div class="body"><h1>Onde você<br>${ink('mora?')}</h1></div><div class="bioMount"></div></section>`;if(n===3)return calendar();if(n===.25)return connectCard();if(n===.5||n===2.5)return personal(n);if(n===5)return ending();
const titles=['Um passo<br>puxa o<br>'+ink('outro.',true),'O que te<br>'+ink('move')+' hoje?','Como você<br>'+ink('corre')+' hoje?','Quanto tempo<br>você '+ink('tem?'),'Como é a<br>sua '+ink('rotina?')]
const sub=['Corridas, treinos e gente pra correr junto.','Escolha uma meta. Você pode mudar depois.','Seu momento ajuda a definir o ponto de partida.','Escolha o tempo que tem por treino.','Quer deixar uma nota para o coach?','Confira suas escolhas antes de montar o plano.']
const part=[
[
 ['aim','Minha meta','Meus primeiros 5 km','<circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5"/><path d="M11 13L21 3M17 3v4h4"/>'],
 ['coast','Percurso','Treino na orla','<path d="M2 14h20M6 14a6 6 0 0 1 12 0M12 3v2M3 7l2 2M21 7l-2 2M3 18q2-2 5 0t5 0t5 0t4 0M4 21h5m5 0h5"/>'],
 ['meet','Próximo treino','Domingo às 7h','<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/>']
].map(([type,label,txt,icon])=>`<div class="note show ${type}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon}</svg><span><b>${label.toUpperCase()}</b>${txt}</span></div>`).join(''),
pathways(),raceFields()+options(goal===4?['5 min · Primeiros passos','10 min · Ganhar ritmo','15 min · Criar hábito']:levels,'level',level),

``]
return `<section class="${n===0?'opening':''}">${n===0?'<header>'+logo+(member?'<button class="newAthlete" onclick="leaveAccount()">Sair</button>':'<button class="newAthlete" onclick="go(7)">Entrar</button>')+'</header>':stepHeader(n)}<div class="body ${n===0?'welcome':''}"><div class="show"><h1>${n===2&&goal===4?'Quanto quer<br>'+ink('caminhar?'):titles[n]}</h1></div><p class="show" style="--delay:.16s">${n===2&&goal===4?'Pode diminuir ou aumentar quando quiser.':sub[n]}</p>${n===0&&!member?inviteNote():''}${part[n]}${n===0?track:""}</div><footer class="show"><button class="primary" onclick="go(${steps()[steps().indexOf(n)+1]})">${['Começar','Continuar','Continuar','Definir meu tempo','Ver meu resumo','Concluir prévia'][n]}</button></footer></section>`
}
const stepNames={0:'inicio',.25:'saude',.5:'nome',.75:'nascimento',.875:'genero',.9:'cidade',1:'objetivo',2:'nivel',2.5:'medidas',2.6:'local',2.7:'equipamentos',3:'rotina',5:'resumo',6:'cadastro',7:'entrar'}
function noteStep(old,n){
 const filled={.25:()=>consumed,.5:()=>nickname,.75:()=>bio.birthDate,.875:()=>bio.gender,.9:()=>bio.homeCity,2.5:()=>measures.height||measures.weight}[old]
 if(filled&&n>old)movvaLog('fill',stepNames[old]+(filled()?':ok':':pulou'))
 movvaPlace('step',stepNames[n])
}
function go(n){if(n===.25&&window.movvaWeb)n=.5;if(pending)cancelRead();const old=step;noteStep(old,n);const prior=transition(n);step=n;const main=document.querySelector('main');if(!prior)main.replaceChildren();main.insertAdjacentHTML('afterbegin',card(n));if(prior&&n>0&&n<5&&old>0&&old<5){prior.classList.add('innerExit');main.firstElementChild.classList.add('innerEnter')}main.firstElementChild.classList.toggle("back",old>n);const page=main.firstElementChild;
if(unmountBio){const dispose=unmountBio;unmountBio=null;setTimeout(dispose,550)}
if(n===2.6||n===2.7)unmountBio=window.mountGear(page.querySelector('.gearMount'),n===2.6,trainingSpace)
if(n===.75||n===.875){
 const field=n===.75?'birthDate':'gender'
 const next=value=>{bio={...bio,gender:bio.draft?.gender||null,[field]:value};go(n===.75 ? .875 : .9)}
 unmountBio=window.mountBio(page.querySelector('.bioMount'),bio,field,data=>next(data[field]),()=>next(null))
}
if(n===.9)unmountBio=window.mountBio(page.querySelector('.bioMount'),bio,'home',place=>{Object.assign(bio,place);go(1)})
if(n===6||n===7)bindAccount(page,n===7);if(n===.25)bindConnect(page);if(n===.5||n===2.5)bindPersonal(page,n)
if(n===1&&nickname)page.querySelector('.body p').textContent=nickname+', escolha uma meta para começar.'
if(n===3)bindCalendar(page);if(n===5){page.querySelector('textarea').value=thought;page.querySelector('#hello').textContent=nickname?'Tudo certo, '+nickname+'!':''}main.style.setProperty('--prev',Math.max(0,Math.min(steps().indexOf(old),steps().length-2))*100/(steps().length-2)+'%');scrollTo(0,0)}
startLocal()
