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

// Owner-local memory: the access token stays in this page, not browser storage or chat.
const nerveOut=el('nerve-output'),nerveResults=el('nerve-results');
async function nerveCall(action,data){
 const r=await fetch('/api/memory/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-FOX-Memory-Token':el('nerve-token').value},body:JSON.stringify(data)});
 const p=await r.json();if(!r.ok)throw Error(p.error);return p;
}
async function nerveAction(event,fn){event?.preventDefault();const button=event?.submitter??event?.currentTarget;if(button)button.disabled=true;nerveOut.textContent='Wird verarbeitet …';try{const result=await fn();nerveOut.textContent=fmt(result);}catch(e){nerveOut.textContent=e.message;}finally{if(button)button.disabled=false;}}
try{
 const status=await request('/api/memory/status');
 if(status.enabled){el('nerve-panel').hidden=false;el('nerve-status').textContent='Nur mit separatem Sitzungsschlüssel; keine automatische Übertragung an Modelle.';if(status.provider&&status.provider!=='explicit-fallback'){el('nerve-reason').hidden=false;el('nerve-provider').textContent='Empfänger: '+status.provider+' (externe Verarbeitung möglich).';}}
}catch{}
el('nerve-recall').onsubmit=e=>nerveAction(e,async()=>{
 const entries=await nerveCall('recall',{query:el('nerve-query').value});nerveResults.replaceChildren();
 for(const entry of entries){const block=document.createElement('label'),check=document.createElement('input'),body=document.createElement('span');check.type='checkbox';check.value=entry.id;check.className='nerve-selected';body.textContent=entry.scope+' – '+entry.text+' (Quelle: '+entry.source+'; ID: '+entry.id+')';block.append(check,body);nerveResults.append(block);}
 return {matches:entries.length};
});
el('nerve-verify').onclick=e=>nerveAction(e,()=>nerveCall('verify',{}));
el('nerve-save').onsubmit=e=>nerveAction(e,async()=>{
 const scope=el('nerve-scope').value,kind=el('nerve-kind').value,text=el('nerve-text').value,approved=el('nerve-consent').checked;
 const data=scope==='short_term'?{text,approved}:{scope,kind,text,source:el('nerve-source').value,approved,...(['correction','forget'].includes(kind)?{target:el('nerve-target').value}:{})};
 if(scope==='short_term'&&kind!=='fact')throw Error('Kurzzeit-Erinnerungen sind nur Sitzungsnotizen.');
 const r=await nerveCall(scope==='short_term'?'short':'save',data);el('nerve-text').value='';el('nerve-consent').checked=false;nerveResults.replaceChildren();return r;
});
el('nerve-clear-short').onclick=e=>nerveAction(e,async()=>{const r=await nerveCall('clear-short',{approved:true});nerveResults.replaceChildren();return r;});
el('nerve-reason').onsubmit=e=>nerveAction(e,async()=>{
 const ids=[...nerveResults.querySelectorAll('.nerve-selected:checked')].map(x=>x.value),approved=el('nerve-external').checked;el('nerve-external').checked=false;
 const r=await nerveCall('reason',{question:el('nerve-question').value,ids,approved,externalApproved:approved});return r;
});
el('nerve-chain').onsubmit=e=>nerveAction(e,async()=>{
 const approved=el('nerve-chain-consent').checked;el('nerve-chain-consent').checked=false;return nerveCall('chain',{command:el('nerve-command').value,query:el('nerve-chain-query').value,approved});
});

el('nerve-lock').onclick=e=>nerveAction(e,async()=>{
 const r=await nerveCall('lock',{approved:true});el('nerve-token').value='';el('nerve-question').value='';el('nerve-text').value='';el('nerve-query').value='';nerveResults.replaceChildren();el('nerve-status').textContent='Privater Gedächtniszugang gesperrt. Zum erneuten Öffnen FOX im Terminal neu starten.';for(const form of el('nerve-panel').querySelectorAll('form'))for(const control of form.elements)control.disabled=true;return r;
});
