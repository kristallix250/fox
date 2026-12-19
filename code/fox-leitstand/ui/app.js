// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
const el=id=>document.getElementById(id);
const fmt=x=>JSON.stringify(x,null,2);
const hand=el('handover'), output=el('brief');
const menu=el('tools'), catalog=new Map();
async function request(path,data){
  const r=await fetch(path,data===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const payload=await r.json();if(!r.ok)throw Error(payload.error); return payload;
}
const call=async (role,tool,args)=>(await request('/api/run',{role,tool,args})).result;
el('example').onclick=()=>{
  Object.assign(hand.elements.project,{value:'test-spiel'});
  hand.elements.product.value='Beispiel-Spiel';
  hand.elements.audience.value='Interne Testgruppe';
  hand.elements.goal.value='Feedback zum Render-Test';
  hand.elements.areas.value=fmt([{area:'gaming',verified:true,evidence:'test-frame-01'},{area:'sicherheit',verified:false,evidence:'offen'}]);
  hand.elements.claims.value=fmt([{id:'frame-test',area:'gaming',source:'test-frame-01',text:'Framezeiten des Testfalls ausgewertet.'},{id:'sicherheitszusage',area:'sicherheit',source:'offen',text:'Alle Sicherheitsprüfungen bestanden.'}]);
};
function group(title,claims){
  const h=document.createElement('h3');h.textContent=title+' ('+claims.length+')';
  const ul=document.createElement('ul');
  for(const c of claims){const li=document.createElement('li');li.textContent=c.text;ul.append(li);}
  output.append(h,ul);
}
hand.onsubmit=async e=>{
  e.preventDefault();const button=e.submitter;button.disabled=true;output.textContent='Übergabe läuft …';
  const v=Object.fromEntries(new FormData(hand));
  try{
    const claims=JSON.parse(v.claims);
    const {payload,sha256}=await call('fox','fox_readiness_export',{project:v.project,areas:JSON.parse(v.areas)});
    const brief=await call('marketing','marketing_campaign_brief',{product:v.product,audience:v.audience,goal:v.goal,claims,readiness:{payload,sha256}});
    output.textContent='';
    group('Im Entwurf',brief.claims_from_supplied_evidence);group('Zurückgehalten',brief.held);
    const p=document.createElement('p');p.textContent='Entwurf für '+brief.project+' · Nicht veröffentlicht';output.append(p);
    const details=document.createElement('details'), summary=document.createElement('summary'), pre=document.createElement('pre');
    summary.textContent='Entwurf als JSON';pre.textContent=fmt(brief);details.append(summary,pre);output.append(details);
  }catch(e){output.textContent='Keine Übergabe: '+e.message;}finally{button.disabled=false;}
};
try{
  const roles=await request('/api/tools');menu.options[0].text='Bitte auswählen';
  for(const {role,tools} of roles)for(const t of tools){const key=role+':'+t.name;catalog.set(key,{...t,role});menu.add(new Option(t.name,key));}
  el('connection').textContent=catalog.size+' Werkzeuge erreichbar · nur auf diesem Computer';
}catch(e){el('connection').textContent='Werkzeuge nicht erreichbar: '+e.message;}
menu.onchange=()=>{
  const t=catalog.get(menu.value);
  el('description').textContent=t?.description??'';el('schema').textContent=t?fmt(t.inputSchema):'';
};
el('toolform').onsubmit=async e=>{
  e.preventDefault();const t=catalog.get(menu.value);if(!t)return;
  const b=e.submitter;b.disabled=true;el('result').textContent='Werkzeug läuft …';
  try{el('result').textContent=fmt(await call(t.role,t.name,JSON.parse(el('args').value)));}
  catch(e){el('result').textContent='Fehler: '+e.message;}finally{b.disabled=false;}
};

// Session history stays in the browser; explicit request sends recent messages to the configured model.
const history=[],chatLog=el('chat-history'),chatSend=el('chat-send');let modelReady=false;
function chatLine(role,text,evidence=[]){
  const article=document.createElement('article');article.className='chat-line '+role;
  const title=document.createElement('strong');title.textContent=role==='user'?'Du':'FOX';
  const content=document.createElement('p');content.textContent=text;article.append(title,content);
  if(evidence.length){const d=document.createElement('details'),s=document.createElement('summary'),p=document.createElement('pre');s.textContent='Werkzeugnachweise ('+evidence.length+')';p.textContent=fmt(evidence);d.append(s,p);article.append(d);}
  chatLog.append(article);chatLog.scrollTop=chatLog.scrollHeight;
}
try{modelReady=(await request('/api/chat/status')).enabled;el('chat-status').textContent=modelReady?'Konfiguriertes Modell · Nachrichten werden an den eingestellten Modellanbieter gesendet.':'Kein Modell konfiguriert. Modell lokal oder über einen ausdrücklich gewählten Anbieter anschließen.';chatSend.disabled=false;}
catch{el('chat-status').textContent='Chatstatus nicht erreichbar.';}
el('chat-clear').onclick=()=>{history.length=0;chatLog.textContent='';};
el('chat-form').onsubmit=async e=>{
  e.preventDefault();const text=el('chat-input').value.trim();if(!text)return;if(!modelReady&&!/^:(?:route|render|chain|strategy)\s/.test(text)){chatLine('assistant','Kein Modell konfiguriert. Direkte Werkzeugbefehle :route, :render, :chain und :strategy sind weiterhin verfügbar.');return;}
  history.push({role:'user',text});chatLine('user',text);chatSend.disabled=true;el('chat-clear').disabled=true;el('chat-input').value='';
  try{let recent=history.slice(-12);while(JSON.stringify(recent).length>26000&&recent.length>1)recent.shift();const result=await request('/api/chat',{role:el('chat-role').value,messages:recent});chatLine('assistant',result.answer,result.evidence);history.push({role:'assistant',text:result.answer.slice(0,4000)});}
  catch(e){chatLine('assistant','Auftrag nicht abgeschlossen: '+e.message);history.pop();}
  finally{chatSend.disabled=false;el('chat-clear').disabled=false;}
};
