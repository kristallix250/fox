// SPDX-License-Identifier: AGPL-3.0-or-later
import {str,integer,number,choice,arr,obj,stop} from './schema.mjs';
import {id,n,pos,cnt,bool,tool,unique,ratio,specialtyTools} from './disciplines.mjs';
export const technology={
 ...specialtyTools('technology'),
 technology_slo:tool('Verfügbarkeits-SLO und Error Budget in Minuten aus Messintervall berechnen.',obj({target:number(0,1),window_minutes:pos,downtime_minutes:n}),a=>{
  if(a.downtime_minutes>a.window_minutes)stop('Ausfall größer als Messfenster.');const budget=a.window_minutes*(1-a.target);
  return {availability:1-a.downtime_minutes/a.window_minutes,error_budget_minutes:budget,remaining_minutes:budget-a.downtime_minutes,burn_ratio:ratio(a.downtime_minutes,budget),meets_slo:a.downtime_minutes<=budget+1e-9};
 }),
 technology_capacity:tool('Dimensionierung von Worker-Kapazität anhand Last, Durchsatz und Headroom.',obj({peak_rps:pos,rps_per_worker:pos,target_utilization:number(.01,1),regions:integer(1,100),failover_workers:integer(0,10000)}),a=>{
  const active=Math.ceil(a.peak_rps/(a.rps_per_worker*a.target_utilization));return {active_workers:active,workers_per_region:Math.ceil(active/a.regions),provisioned_workers:Math.ceil(active/a.regions)*a.regions+a.failover_workers,estimated_raw_capacity_rps:(Math.ceil(active/a.regions)*a.regions+a.failover_workers)*a.rps_per_worker,note:'Schätzung, Lasttest erforderlich.'};
 }),
 technology_queue:tool('Little\'s Law, Warteschlangendrift und Abbaudauer für stationäre Eingaben.',obj({arrival_per_sec:n,service_per_sec:pos,backlog:cnt,mean_time_sec:n}),a=>({steady_state_possible:a.arrival_per_sec<a.service_per_sec,utilization:a.arrival_per_sec/a.service_per_sec,estimated_in_system:a.arrival_per_sec*a.mean_time_sec,backlog_growth_per_sec:a.arrival_per_sec-a.service_per_sec,drain_seconds:a.service_per_sec>a.arrival_per_sec?a.backlog/(a.service_per_sec-a.arrival_per_sec):null})),
 technology_storage:tool('Speicherbedarf aus Ereignissen, Retention, Kompression, Index und Replikation.',obj({events_per_day:cnt,bytes_per_event:cnt,retention_days:integer(1,36500),compression_ratio:number(.001,1),index_overhead:number(0,10),replicas:integer(1,20)}),a=>{
  const raw=a.events_per_day*a.bytes_per_event*a.retention_days,stored=raw*a.compression_ratio*(1+a.index_overhead)*a.replicas;return {raw_bytes:raw,estimated_stored_bytes:stored,estimated_gib:stored/2**30,note:'Kompressionsrate und Indizes sind Schätzparameter.'};
 }),
 technology_api_contract:tool('Erzeugt OpenAPI-3.1-JSON aus einer validierten, begrenzten API-Beschreibung.',obj({title:str(100),version:str(30),endpoints:arr(obj({path:str(200,{pattern:'^/[a-zA-Z0-9_/{}/.-]*$'}),method:choice('get','post','put','patch','delete'),summary:str(160),authenticated:bool}),1,100)}),a=>{
  const paths=Object.create(null),keys=a.endpoints.map(e=>e.method+' '+e.path);unique(keys,'Endpoint');
  for(const e of a.endpoints){if(e.path.includes('..')||e.path.includes('//'))stop('Ungültiger API-Pfad.');const params=[...e.path.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(m=>({name:m[1],in:'path',required:true,schema:{type:'string'}}));if(e.path.replace(/\{[A-Za-z0-9_]+\}/g,'').match(/[{}]/))stop('Ungültiger Pfadparameter.');paths[e.path]??=Object.create(null);paths[e.path][e.method]={summary:e.summary,parameters:params,security:e.authenticated?[{bearerAuth:[]}]:[],responses:{'200':{description:'Success'},'400':{description:'Invalid input'},...(e.authenticated?{'401':{description:'Unauthorized'}}:{})}};}
  return {openapi:'3.1.0',info:{title:a.title,version:a.version},paths,components:{securitySchemes:{bearerAuth:{type:'http',scheme:'bearer'}}}};
 }),
 technology_access_review:tool('Defensive Least-Privilege-Prüfung gegen explizit erlaubte Rollenrechte.',obj({roles:arr(obj({id,allowed:arr(id,0,50)}),1,50),assignments:arr(obj({principal:id,role:id,requested:arr(id,0,50)}),0,200)}),a=>{
  unique(a.roles.map(r=>r.id),'Rolle');const m=new Map(a.roles.map(r=>[r.id,new Set(r.allowed)]));
  return {assignments:a.assignments.map(x=>({principal:x.principal,role:x.role,unknown_role:!m.has(x.role),denied:x.requested.filter(p=>!m.get(x.role)?.has(p)),allowed:m.has(x.role)&&x.requested.every(p=>m.get(x.role).has(p))})),note:'Deklarationsprüfung, kein Sicherheitsscan.'};
 }),
 technology_threat_review:tool('Bewertet deklarierte defensive Risiken; priorisiert Restmaßnahmen ohne Angriffsausführung.',obj({assets:arr(id,1,100),risks:arr(obj({id,asset:id,impact:integer(1,5),likelihood:integer(1,5),mitigation_effectiveness:number(0,1),owner:id}),1,200)}),a=>{
  unique(a.assets,'Asset');unique(a.risks.map(r=>r.id),'Risiko');if(a.risks.some(r=>!a.assets.includes(r.asset)))stop('Risiko ohne bekanntes Asset.');
  return {risks:a.risks.map(r=>({...r,inherent:r.impact*r.likelihood,residual:r.impact*r.likelihood*(1-r.mitigation_effectiveness)})).sort((a,b)=>b.residual-a.residual),note:'Nur deklarierte Risiken; keine Garantie über unbekannte Schwachstellen.'};
 }),
 technology_dependency_graph:tool('Kritische Pfade und Einbauwellen eines Systems aus Abhängigkeiten.',obj({tasks:arr(obj({id,duration:pos,depends_on:arr(id,0,100)}),1,100)}),a=>{
  unique(a.tasks.map(t=>t.id),'Aufgabe');const ids=new Set(a.tasks.map(t=>t.id));if(a.tasks.some(t=>t.depends_on.some(d=>!ids.has(d))))stop('Unbekannte Abhängigkeit.');
  const done=new Map(),waves=[];while(done.size<a.tasks.length){const ready=a.tasks.filter(t=>!done.has(t.id)&&t.depends_on.every(x=>done.has(x)));if(!ready.length)stop('Zyklische Abhängigkeit.');waves.push(ready.map(t=>t.id));for(const t of ready)done.set(t.id,Math.max(0,...t.depends_on.map(x=>done.get(x)))+t.duration);}return {waves,finish:Object.fromEntries(done),critical_duration:Math.max(...done.values())};
 }),
 technology_latency:tool('Verteilung einer Trace-Latenz und Perzentile aus Messdaten.',obj({samples_ms:arr(n,1,2000),target_ms:pos}),a=>{const s=[...a.samples_ms].sort((a,b)=>a-b),q=p=>s[Math.ceil(s.length*p)-1];return {n:s.length,p50:q(.5),p95:q(.95),p99:q(.99),max:s.at(-1),over_target:s.filter(x=>x>a.target_ms).length};}),
 technology_backup:tool('RPO/RTO-Bewertung anhand tatsächlicher Zeitangaben.',obj({data_loss_minutes:n,recovery_minutes:n,rpo_target_minutes:n,rto_target_minutes:n}),a=>({rpo_met:a.data_loss_minutes<=a.rpo_target_minutes,rto_met:a.recovery_minutes<=a.rto_target_minutes,excess_data_loss_minutes:Math.max(0,a.data_loss_minutes-a.rpo_target_minutes),excess_recovery_minutes:Math.max(0,a.recovery_minutes-a.rto_target_minutes),note:'Ein Wiederanlauftest muss die Messwerte liefern.'})),
 technology_service_blueprint:tool('Generiert einen minimalen Node-HTTP-Service mit Eingabevalidierung, Health und Unit Tests.',obj({service:id,maximum:integer(1,1000000)}),a=>{
  // Only JSON-encoded identifier and bounded integer enter original source.
  const code=`import {createServer} from 'node:http';
export const name=${JSON.stringify(a.service)};
export function validate(x){return Number.isSafeInteger(x)&&x>=0&&x<=${a.maximum}}
export function app(req,res){
 const u=new URL(req.url,'http://localhost');const send=(s,d)=>{res.writeHead(s,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(d))};
 if(req.method!=='GET')return send(405,{error:'Method not allowed'});
 if(u.pathname==='/health')return send(200,{name,status:'ok'});
 if(u.pathname==='/square'){const x=u.searchParams.get('x');if(x===null||!/^\\d+$/.test(x)||!validate(Number(x)))return send(400,{error:'Invalid x'});return send(200,{square:Number(x)**2})}
 return send(404,{error:'Not found'});
}
export function start(port=0){return createServer(app).listen(port,'127.0.0.1')}
`;
  const test=`import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';import {start,validate} from './service.mjs';
test('validates input',()=>{assert.equal(validate(-1),false);assert.equal(validate(0),true);assert.equal(validate(${a.maximum+1}),false)});
test('real HTTP request',async t=>{const s=start();await once(s,'listening');t.after(()=>new Promise(r=>s.close(r)));const url='http://127.0.0.1:'+s.address().port;assert.equal((await fetch(url+'/health')).status,200);assert.equal((await (await fetch(url+'/square?x=1')).json()).square,1);assert.equal((await fetch(url+'/square?x=-1')).status,400)});
`;return {files:[{path:'service.mjs',content:code},{path:'service.test.mjs',content:test}],test:'node --test service.test.mjs',status:'generated; execution required'};
 })
};
