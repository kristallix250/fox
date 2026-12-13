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
