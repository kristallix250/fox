// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {createHash} from "node:crypto";
import {str,integer,number,choice,arr,obj,stop} from "./schema.mjs";
const id=str(48,{pattern:"^[a-zA-Z0-9][a-zA-Z0-9_.-]*$"});
const hex=str(7,{pattern:"^#[0-9A-Fa-f]{6}$"});
const tool=(description,inputSchema,run)=>({description,inputSchema,run});
const frameSchema=obj({fps:integer(15,240),frame_ms:arr(number(0.001,10000),1,1000)});
const renderFact=obj({id,kind:choice("render-budget"),targetUs:integer(1000,100000),frames:arr(arr({type:"array",prefixItems:[integer(0,10000),integer(0,1000),integer(0,100000)],items:false,minItems:3,maxItems:3},1,32),1,192)});
const contract=obj({project:id,envelope:obj({schema:choice("enzo.facts.v1"),project:id,revision:id,facts:arr(renderFact,1,8)})});
const dagTask=obj({id,duration:integer(0,10000000),depends_on:arr(id,0,50)});
const clip=obj({name:str(90),frames:integer(1,10000)});
const cap=obj({tool:id,grants:arr(choice("read_input","read_project_metadata","write_files","network","shell","read_brain"),0,6)});
const finding=obj({id,evidence:str(250)});
export const sourceId=id;
export const readinessSchema=obj({project:id,areas:arr(obj({area:choice("gaming","sicherheit","design","anime","architektur"),verified:{type:"boolean"},evidence:str(250)}),1,5)});
export const attestationSchema=obj({payload:readinessSchema,sha256:str(64,{pattern:"^[0-9a-f]{64}$"})});
function normalized(a){
 const seen=new Set();
 const areas=a.areas.map(({area,verified,evidence})=>{
   if(seen.has(area))stop("Bereich doppelt.");
   seen.add(area);return {area,verified,evidence};
 }).sort((x,y)=>x.area<y.area?-1:x.area>y.area?1:0);
 return {project:a.project,areas};
}
export function digest(data){return createHash("sha256").update(JSON.stringify(data)).digest("hex")}
export function attest(a){const payload=normalized(a);return {payload,sha256:digest(payload),note:"Prüfsumme bindet die Eingabe, keine Signatur und keine unabhängige Freigabe."}}
export function verifyEnvelope(a){const payload=normalized(a.payload);if(digest(payload)!==a.sha256)stop("Übergabe-Prüfsumme stimmt nicht.");return payload;}
export const fox={
 fox_leo_frame_envelope:tool("Render-Belege im Enzo/LEO-Format auswerten, ohne Systeme zu starten.",contract,({project,envelope})=>{
   if(project!==envelope.project)stop("Projektbindung stimmt nicht.");
   const seen=new Set();
   return {project,revision:envelope.revision,results:envelope.facts.map(f=>{
     if(seen.has(f.id))stop("Beleg doppelt.");seen.add(f.id);
     const sums=f.frames.map(row=>row.reduce((total,[n,c,o])=>total+n*c+o,0));
     return {id:f.id,target_us:f.targetUs,frame_cost_us:sums,over_budget:sums.filter(x=>x>f.targetUs).length};
   })};
 }),

 fox_gaming_frame_budget:tool("Render-Zeiten aus Messdaten auswerten: p50, p95, p99 und Zielverletzungen.",frameSchema,({fps,frame_ms})=>{
   const s=[...frame_ms].sort((a,b)=>a-b),target=1000/fps;
   const q=p=>s[Math.max(0,Math.ceil(p*s.length)-1)];
   return {samples:s.length,budget_ms:target,p50_ms:q(.50),p95_ms:q(.95),p99_ms:q(.99),over_budget:s.filter(x=>x>target).length};
 }),
 fox_security_capability_review:tool("Offline-Policy-Prüfung einer Werkzeugdeklaration. Keine Scans und kein Zugriff auf Projekte.",obj({tools:arr(cap,1,100)}),({tools})=>{
   const ids=new Set();
   return {findings:tools.map(t=>{
     if(ids.has(t.tool))stop("Werkzeug doppelt.");ids.add(t.tool);
     const blocked=[...new Set(t.grants.filter(x=>!["read_input","read_project_metadata"].includes(x)))].sort();
     return {tool:t.tool,denied_grants:blocked,policy_ok:blocked.length===0};
   }),scope:"Nur die übermittelte Deklaration wurde geprüft."};
 }),
 fox_design_contrast:tool("WCAG-Kontrast zweier sRGB-Hexfarben berechnen.",obj({foreground:hex,background:hex}),({foreground,background})=>{
   const l=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
   const a=l(foreground),b=l(background),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   return {ratio:Number(r.toFixed(5)),aa_normal:r>=4.5,aa_large:r>=3,aaa_normal:r>=7};
 }),
 fox_anime_timing:tool("Shot-Längen in Frames zu Timecodes und Gesamtzeit umrechnen.",obj({fps:choice("12","15","24","25","30","50","60"),shots:arr(clip,1,60)}),({fps,shots})=>{
   fps=Number(fps); let f=0; const tc=x=>{let s=Math.floor(x/fps);return [Math.floor(s/3600),Math.floor(s%3600/60),s%60,x%fps].map(y=>String(y).padStart(2,"0")).join(":")};
   return {fps,shots:shots.map(s=>{const start=f;f+=s.frames;return {name:s.name,start_frame:start,end_exclusive_frame:f,in:tc(start),out:tc(f)}}),total_frames:f,seconds:f/fps};
 }),
 fox_architecture_plan:tool("Abhängigkeiten validieren, Ausführungswellen und kritische Dauer bei unbegrenzter Parallelität berechnen.",obj({tasks:arr(dagTask,1,100)}),({tasks})=>{
   const by=new Map();for(const t of tasks){if(by.has(t.id))stop("Aufgabe doppelt.");by.set(t.id,t);}
   for(const t of tasks)if(t.depends_on.some(x=>!by.has(x)))stop("Fehlende Abhängigkeit.");
   const done=new Map(),layers=[];
   while(done.size<by.size){
     const layer=[...by.values()].filter(t=>!done.has(t.id)&&t.depends_on.every(x=>done.has(x)));
     if(!layer.length)stop("Zyklus im Abhängigkeitsgraphen.");
     layers.push(layer.map(x=>x.id));for(const t of layer)done.set(t.id,t.duration+Math.max(0,...t.depends_on.map(x=>done.get(x))));
   }
   return {layers,critical_duration:Math.max(...done.values()),finish:Object.fromEntries(done)};
 }),
 fox_readiness_export:tool("Angegebene Freigabebelege in prüfsummengebundene Übergabe für Fox-Marketing verpacken.",readinessSchema,attest)
};
