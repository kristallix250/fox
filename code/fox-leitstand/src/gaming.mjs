// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {str,integer,number,choice,arr,obj,stop} from './schema.mjs';
import {roles,phases,levels} from './gaming-curriculum.mjs';
const id=str(64,{pattern:'^[a-zA-Z0-9][a-zA-Z0-9_.-]*$'});
const n=number(0,1e9), positive=number(.000001,1e9), count=integer(0,100000000);
const tool=(description,inputSchema,run)=>({description,inputSchema,run});
const point=obj({x:integer(0,63),y:integer(0,63)});
const unique=(xs,label)=>{if(new Set(xs).size!==xs.length)stop(label+' doppelt.');};
const percentile=(v,p)=>[...v].sort((a,b)=>a-b)[Math.ceil(p*v.length)-1];
const roleId=choice(...roles.map(r=>r.id));
const phaseId=choice(...phases.map(p=>p.id));
const bool={type:'boolean'};
export const gaming={
 gaming_catalog:tool('Studio-Hierarchie, 18 Produktionsphasen und Kompetenznachweis-Stufen.',obj({}),()=>({roles,phases,levels,status:'curriculum; mastery not verified'})),
 gaming_role:tool('Fachprofil mit Aufgaben, Lernfeldern und Abnahmephasen.',obj({role:roleId}),({role})=>({role:roles.find(r=>r.id===role),direct_reports:roles.filter(r=>r.reports_to===role),phases:phases.filter(p=>p.owner===role),levels})),
 gaming_plan:tool('Projektauftrag in vollständigen Studio-Ablauf mit Abhängigkeiten, Zuständigkeiten und Prüfgates überführen.',obj({project:id,genre:str(80),platform:choice('web','android','ios','desktop','console','multi'),engine:choice('godot','unity','unreal','custom','web'),core_loop:str(500),team_size:integer(1,1000)}),a=>({project:a,phases:phases.map(p=>({...p,state:'pending',reviewer:p.owner==='qa'?'production':'qa'})),roles:roles.map(r=>({id:r.id,lead:r.reports_to})),next:'01-vision',note:'Plan, keine Ausführung oder Freigabe. Rollen können bei kleinen Teams zusammenfallen.'})),
 gaming_gate:tool('Phasen-Gates anhand ausdrücklich übergebener Belege und Abhängigkeiten bewerten; keine Selbstzertifizierung.',obj({phase:phaseId,completed:arr(phaseId,0,18),checks:arr(obj({criterion:str(160),passed:bool,evidence:id}),0,20),reviewer:str(100),owner_approved:bool}),a=>{
  unique(a.completed,'Phase');unique(a.checks.map(c=>c.criterion),'Kriterium');const p=phases.find(x=>x.id===a.phase);
  const missing=p.depends_on.filter(x=>!a.completed.includes(x));
  const results=p.acceptance.map(criterion=>({criterion,passed:a.checks.some(c=>c.criterion===criterion&&c.passed),evidence:a.checks.find(c=>c.criterion===criterion)?.evidence??null}));
  const approved=missing.length===0&&results.every(c=>c.passed)&&(a.phase!=='16-release'||a.owner_approved);
  return {phase:p.id,results,missing_dependencies:missing,reviewer:a.reviewer,eligible_for_review:approved,verified:false,note:'Übermittelte Referenzen sind nicht unabhängig geprüft; Freigabe bleibt beim Owner.'};
 }),
 gaming_competence:tool('Kompetenzstufe anhand lückenloser, übergebener Nachweise vorschlagen; Transzendenz erfordert wiederholte Benchmarks.',obj({role:roleId,proofs:arr(obj({level:integer(1,6),artifact:id,reviewer:id,passed:bool,benchmark_runs:integer(0,100),baseline:n,result:n,critical_regressions:count,owner_approved:bool}),0,6)}),a=>{
  unique(a.proofs.map(x=>x.level),'Stufe');let level=0;
  for(let i=1;i<=6;i++){const p=a.proofs.find(x=>x.level===i);if(!p||!p.passed||p.critical_regressions||!p.owner_approved||(i===6&&(p.benchmark_runs<3||p.result<=p.baseline)))break;level=i;}
  return {role:a.role,proposed_level:levels[level],verified:false,note:'Nur Selbstauskunft/Belegreferenzen; Baseline und Ergebnis müssen dieselbe höher-ist-besser-Metrik verwenden.'};
 }),
 gaming_economy:tool('Ressourcenquellen, Senken, Bestandsentwicklung und Defizit auswerten.',obj({initial:n,turns:integer(1,1000),sources:arr(n,0,50),sinks:arr(n,0,50)}),a=>{
  const income=a.sources.reduce((x,y)=>x+y,0),cost=a.sinks.reduce((x,y)=>x+y,0),net=income-cost;
  let amount=a.initial,unmet=0,first=null;for(let i=1;i<=a.turns;i++){amount+=net;if(amount<0){unmet-=amount;amount=0;first??=i;}}
  return {income_per_turn:income,cost_per_turn:cost,net_per_turn:net,ending_balance:amount,unmet_cost:unmet,first_shortfall_turn:first};
 }),
 gaming_probability:tool('Unabhängige Loot-/Erfolgsversuche: erwartete Treffer, Varianz und mindestens ein Treffer.',obj({probability:number(0,1),attempts:integer(1,1000000)}),({probability:p,attempts:k})=>({expected:k*p,variance:k*p*(1-p),at_least_one:p===1?1:-Math.expm1(k*Math.log1p(-p))})),
 gaming_balance:tool('Zeit zum Besiegen eines Gegners inklusive Rüstung, Krits und Angriffsfrequenz (Erwartungswertmodell).',obj({hp:positive,damage:positive,armor:number(0,.99),crit_chance:number(0,1),crit_multiplier:number(1,100),attacks_per_second:positive}),a=>{
  const hit=a.damage*(1-a.armor)*(1+a.crit_chance*(a.crit_multiplier-1)),dps=hit*a.attacks_per_second;return {expected_damage_per_hit:hit,expected_dps:dps,continuous_ttk_seconds:a.hp/dps,expected_hits_estimate:Math.ceil(a.hp/hit),note:'Keine Monte-Carlo-Simulation; tatsächliche TTK hängt von diskreten Treffern ab.'};
 }),
 gaming_pathfinding:tool('Kürzesten begehbaren 4-Nachbarn-Pfad im Grid berechnen (A*).',obj({width:integer(1,64),height:integer(1,64),start:point,goal:point,blocked:arr(point,0,4096)}),a=>{
  const key=p=>p.y*a.width+p.x,inBounds=p=>p.x<a.width&&p.y<a.height;
  if(![a.start,a.goal,...a.blocked].every(inBounds))stop('Koordinate außerhalb des Grids.');
  const blocked=new Set(a.blocked.map(key)),start=key(a.start),goal=key(a.goal);
  if(blocked.has(start)||blocked.has(goal))return {reachable:false,path:[],cost:null};
  const h=k=>Math.abs(k%a.width-a.goal.x)+Math.abs(Math.floor(k/a.width)-a.goal.y);
  const g=new Map([[start,0]]),parent=new Map(),open=new Set([start]);
  while(open.size){let cur=null;for(const k of open)if(cur===null||g.get(k)+h(k)<g.get(cur)+h(cur))cur=k;
   if(cur===goal){const path=[];for(let k=cur;k!==undefined;k=parent.get(k))path.push({x:k%a.width,y:Math.floor(k/a.width)});return {reachable:true,path:path.reverse(),cost:g.get(cur)};}
   open.delete(cur);const x=cur%a.width,y=Math.floor(cur/a.width);
   for(const [nx,ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){if(nx<0||ny<0||nx>=a.width||ny>=a.height)continue;const k=ny*a.width+nx;if(blocked.has(k))continue;const d=g.get(cur)+1;if(d<(g.get(k)??Infinity)){g.set(k,d);parent.set(k,cur);open.add(k);}}
  }return {reachable:false,path:[],cost:null};
 }),
 gaming_physics:tool('Ballistische Bewegung ohne Luftwiderstand: Höhe, Flugzeit und Reichweite.',obj({speed:positive,angle_degrees:number(0,90),gravity:positive,start_height:n}),a=>{
  const angle=a.angle_degrees*Math.PI/180,vy=a.speed*Math.sin(angle),vx=a.speed*Math.cos(angle),t=(vy+Math.sqrt(vy*vy+2*a.gravity*a.start_height))/a.gravity;
  return {flight_seconds:t,range_m:vx*t,peak_height_m:a.start_height+vy*vy/(2*a.gravity)};
 }),
 gaming_graphics_budget:tool('Frameprofil CPU/GPU getrennt vergleichen; Prozentile und Engpass schätzen.',obj({target_fps:integer(1,1000),samples:arr(obj({cpu_ms:n,gpu_ms:n,frame_ms:positive}),1,1000)}),({target_fps,samples})=>{
  const budget=1000/target_fps,cpu=percentile(samples.map(s=>s.cpu_ms),.95),gpu=percentile(samples.map(s=>s.gpu_ms),.95),p95=percentile(samples.map(s=>s.frame_ms),.95);
  return {budget_ms:budget,p50_ms:percentile(samples.map(s=>s.frame_ms),.5),p95_ms:p95,p99_ms:percentile(samples.map(s=>s.frame_ms),.99),cpu_p95_ms:cpu,gpu_p95_ms:gpu,over_budget:samples.filter(s=>s.frame_ms>budget).length,bottleneck_hint:cpu>gpu?'cpu':gpu>cpu?'gpu':'undetermined',note:'Messdaten des Aufrufers; CPU/GPU können überlappen.'};
 }),
 gaming_texture_memory:tool('Unkomprimierten oder blockkomprimierten Texturspeicher inkl. Mipmap-Kette berechnen.',obj({width:integer(1,16384),height:integer(1,16384),layers:integer(1,2048),format:choice('rgba8','rgba16f','bc1','bc3','bc7'),mipmaps:bool}),a=>{
  let w=a.width,h=a.height,bytes=0,mips=0;const b={bc1:8,bc3:16,bc7:16}[a.format];
  while(true){bytes+=(b?Math.ceil(w/4)*Math.ceil(h/4)*b:w*h*(a.format==='rgba8'?4:8))*a.layers;mips++;if(!a.mipmaps||(w===1&&h===1))break;w=Math.max(1,w>>1);h=Math.max(1,h>>1);}
  return {bytes,mib:bytes/1048576,mip_levels:mips,note:'Ohne Treiber-Alignment und Zwischenspeicher.'};
 }),
 gaming_asset_review:tool('Assetmanifest auf Duplikate, explizite Rechte, Polygon- und Speicherbudgets prüfen.',obj({triangle_budget:count,texture_budget_mib:n,assets:arr(obj({id,triangles:count,texture_mib:n,license:str(120),rights_confirmed:bool}),1,400)}),a=>{
  unique(a.assets.map(x=>x.id),'Asset');const triangles=a.assets.reduce((s,x)=>s+x.triangles,0),memory=a.assets.reduce((s,x)=>s+x.texture_mib,0);const rights=a.assets.filter(x=>!x.rights_confirmed).map(x=>x.id);
  return {triangles,texture_mib:memory,triangles_within_budget:triangles<=a.triangle_budget,textures_within_budget:memory<=a.texture_budget_mib,rights_unconfirmed:rights,eligible_for_review:triangles<=a.triangle_budget&&memory<=a.texture_budget_mib&&!rights.length};
 }),
 gaming_net_budget:tool('Server-Egress und Update-Latenz aus Playerzahl, Tickrate und Payload abschätzen.',obj({players:integer(1,10000),tick_hz:integer(1,1000),bytes_per_update:integer(1,1000000),recipients_per_player:integer(1,10000),rtt_ms:n}),a=>{
  if(a.recipients_per_player>a.players)stop('Empfängerzahl überschreitet Spielerzahl.');
  const bytes=a.players*a.tick_hz*a.bytes_per_update*a.recipients_per_player;
  return {egress_bytes_per_sec:bytes,egress_mbit_per_sec:bytes*8/1e6,tick_ms:1000/a.tick_hz,one_way_plus_half_tick_ms:a.rtt_ms/2+500/a.tick_hz,note:'Ohne Protokolloverhead, Retransmits, Jitter oder Kompression.'};
 }),
 gaming_audio_memory:tool('PCM-Audiospeicher und Dauer berechnen.',obj({seconds:positive,sample_rate:integer(8000,384000),channels:integer(1,32),bits_per_sample:choice('16','24','32')}),a=>({bytes:Math.ceil(a.seconds*a.sample_rate)*a.channels*Number(a.bits_per_sample)/8,seconds:a.seconds})),
 gaming_animation_timing:tool('Framegenaue Dauer, Zeitintervalle und Geschwindigkeit für Clips berechnen.',obj({fps:integer(1,240),clips:arr(obj({id,frames:integer(1,100000),distance_m:n}),1,100)}),a=>{unique(a.clips.map(c=>c.id),'Clip');let time=0;return {clips:a.clips.map(c=>{const start=time;time+=c.frames;return {id:c.id,start_frame:start,end_exclusive_frame:time,duration_s:c.frames/a.fps,average_speed_mps:c.distance_m*a.fps/c.frames};}),total_frames:time,total_s:time/a.fps};}),
 gaming_qa_matrix:tool('Testmatrix aus Zielplattformen, Eingaben, Sprachen und Risikoszenarien erzeugen.',obj({platforms:arr(id,1,8),inputs:arr(id,1,8),locales:arr(id,1,12),scenarios:arr(id,1,20)}),a=>{
  for(const [k,v] of Object.entries(a))unique(v,k);
  const total=a.platforms.length*a.inputs.length*a.locales.length*a.scenarios.length;if(total>1000)stop('Matrix zu groß; in kleinere Testsets aufteilen.');
  let cases=[];for(const platform of a.platforms)for(const input of a.inputs)for(const locale of a.locales)for(const scenario of a.scenarios)cases.push({id:'QA-'+(cases.length+1),platform,input,locale,scenario,state:'pending'});return {total,cases};
 }),
 gaming_bug_triage:tool('Fehler reproduzierbar priorisieren; Blocker können nicht als bestanden markiert werden.',obj({bugs:arr(obj({id,severity:choice('blocker','critical','major','minor'),reproducible:bool,frequency:number(0,1),status:choice('open','fixed','verified')}),0,100)}),({bugs})=>{
  unique(bugs.map(x=>x.id),'Bug');const rank={blocker:0,critical:1,major:2,minor:3};const outstanding=bugs.filter(b=>b.status!=='verified').sort((a,b)=>rank[a.severity]-rank[b.severity]||b.frequency-a.frequency);
  return {outstanding,blocking:outstanding.filter(b=>rank[b.severity]<2).map(b=>b.id),release_candidate:!outstanding.some(b=>rank[b.severity]<2),note:'Keine echte Freigabe; Testdaten sind bereitgestellt.'};
 }),
 gaming_retention:tool('Kohortenbasierte Retention und Konfidenzintervall (Wilson 95 %) aus aggregierten Beobachtungen.',obj({cohort_size:integer(1,100000000),returned:count,day:integer(1,3650)}),a=>{
  if(a.returned>a.cohort_size)stop('Rückkehrer größer als Kohorte.');const k=a.cohort_size,p=a.returned/k,z=1.95996398454,d=1+z*z/k,c=(p+z*z/(2*k))/d,m=z*Math.sqrt(p*(1-p)/k+z*z/(4*k*k))/d;
  return {day:a.day,retention:p,ci95:[Math.max(0,c-m),Math.min(1,c+m)],note:'Kohorte muss am Beobachtungstag vollständig messbar sein.'};
 }),
 gaming_schedule:tool('Abhängigkeiten, parallele Arbeitswellen und kritische Dauer einer Studioproduktion ermitteln.',obj({tasks:arr(obj({id,role:roleId,days:integer(1,3650),depends_on:arr(id,0,100)}),1,100)}),({tasks})=>{
  unique(tasks.map(t=>t.id),'Aufgabe');const ids=new Set(tasks.map(t=>t.id)),done=new Map(),waves=[];for(const t of tasks){unique(t.depends_on,'Abhängigkeit');if(t.depends_on.some(d=>!ids.has(d)))stop('Abhängigkeit fehlt.');}
  while(done.size<tasks.length){const ready=tasks.filter(t=>!done.has(t.id)&&t.depends_on.every(x=>done.has(x)));if(!ready.length)stop('Zyklus.');waves.push(ready.map(t=>t.id));for(const t of ready)done.set(t.id,Math.max(0,...t.depends_on.map(x=>done.get(x)))+t.days);}
  return {waves,finish_days:Object.fromEntries(done),critical_days:Math.max(...done.values()),note:'Unbegrenzte Parallelkapazität; Rollenbelegung separat planen.'};
 }),
 gaming_code_blueprint:tool('Originalen, eigenständig ausführbaren JavaScript-Gridspiel-Kern mit deterministischem Zustand erzeugen.',obj({width:integer(3,30),height:integer(3,30),goal:point}),a=>{
  if(a.goal.x>=a.width||a.goal.y>=a.height||(!a.goal.x&&!a.goal.y))stop('Ziel muss im Feld und vom Start verschieden sein.');
  const source=`// Original FOX-generated grid game, no external assets
export const width=${a.width},height=${a.height},goal=Object.freeze(${JSON.stringify(a.goal)});
export function initial(){return {x:0,y:0,moves:0,won:false}}
export function step(s,action){
 if(s.won)return {...s};
 const delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
 if(!Object.hasOwn(delta,action))throw new Error('Unknown action');
 const [dx,dy]=delta[action],x=Math.max(0,Math.min(width-1,s.x+dx)),y=Math.max(0,Math.min(height-1,s.y+dy));
 return {x,y,moves:s.moves+Number(x!==s.x||y!==s.y),won:x===goal.x&&y===goal.y};
}
`;
  const tests=`import test from 'node:test';import assert from 'node:assert/strict';import {initial,step,goal} from './game.mjs';
test('bounds and win',()=>{let s=step(initial(),'left');assert.equal(s.x,0);for(let i=0;i<goal.x;i++)s=step(s,'right');for(let i=0;i<goal.y;i++)s=step(s,'down');assert.equal(s.won,true);assert.equal(s.moves,goal.x+goal.y);assert.deepEqual(step(s,'left'),s);});
`;
  return {files:[{path:'game.mjs',content:source},{path:'game.test.mjs',content:tests}],run:'node --test game.test.mjs',status:'generated; execution required'};
 })
};
