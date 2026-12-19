// SPDX-License-Identifier: AGPL-3.0-or-later
import {str,integer,number,choice,arr,obj,stop} from './schema.mjs';
import {id,n,pos,cnt,bool,tool,unique,ratio,date,dateValue,specialtyTools} from './disciplines.mjs';
export const series={
 ...specialtyTools('series'),
 series_bible:tool('Erzeugt strukturierte Series Bible aus eigener Prämisse, Weltregeln und Figuren.',obj({title:str(120),premise:str(600),tone:str(200),story_engine:str(400),world_rules:arr(str(300),1,30),characters:arr(obj({id,name:str(100),goal:str(250),flaw:str(250),voice:str(200)}),1,40)}),a=>{
  unique(a.characters.map(c=>c.id),'Figur');return {schema:'fox.series.bible.v1',...a,canon_status:'draft',checks:['Weltregeln widerspruchsfrei','Figurenstimmen unterscheidbar','Story Engine wiederholbar','Originalität und Rechte geprüft']};
 }),
 series_arc_map:tool('Ordnet Setup und Payoff einer Handlung über Episoden zu und erkennt ungültige Reihenfolgen.',obj({episodes:integer(1,100),arcs:arr(obj({id,setup_episode:integer(1,100),payoff_episode:integer(1,100),description:str(300)}),1,200)}),a=>{
  unique(a.arcs.map(x=>x.id),'Arc');for(const x of a.arcs)if(x.setup_episode>a.episodes||x.payoff_episode>a.episodes||x.payoff_episode<x.setup_episode)stop('Arc-Episoden ungültig.');
  return {episodes:Array.from({length:a.episodes},(_,i)=>({episode:i+1,setups:a.arcs.filter(x=>x.setup_episode===i+1).map(x=>x.id),payoffs:a.arcs.filter(x=>x.payoff_episode===i+1).map(x=>x.id),active:a.arcs.filter(x=>x.setup_episode<=i+1&&x.payoff_episode>i+1).map(x=>x.id)}))};
 }),
 series_episode_beats:tool('Zeitgewichtung einer Episode mit A/B/C-Story, Hook, Wendepunkt und Schluss.',obj({minutes:integer(1,120),beats:arr(obj({id,story:choice('A','B','C'),function:choice('hook','setup','conflict','turn','climax','resolution','cliffhanger'),weight:pos,description:str(250)}),3,50)}),a=>{
  unique(a.beats.map(x=>x.id),'Beat');const total=a.beats.reduce((s,b)=>s+b.weight,0);let t=0;const shares={A:0,B:0,C:0};
  const beats=a.beats.map(b=>{const start=t,seconds=a.minutes*60*b.weight/total;t+=seconds;shares[b.story]+=seconds;return {...b,start_seconds:start,end_seconds:t};});
  const missing=['hook','turn','climax'].filter(f=>!a.beats.some(b=>b.function===f));return {beats,story_seconds:shares,missing_functions:missing,note:'Heuristik zur Überarbeitung, keine Pflichtformel für jedes Genre.'};
 }),
 series_knowledge_continuity:tool('Erkennt Figuren, die Fakten verwenden, bevor sie diese laut Eingabe erfahren haben.',obj({initial:arr(obj({character:id,facts:arr(id,0,50)}),0,50),events:arr(obj({episode:integer(1,100),order:integer(1,10000),character:id,learns:arr(id,0,30),uses:arr(id,0,30)}),1,300)}),a=>{
  unique(a.initial.map(x=>x.character),'Figur');unique(a.events.map(e=>e.episode+':'+e.order),'Event');const known=new Map(a.initial.map(x=>[x.character,new Set(x.facts)])),issues=[];
  for(const e of [...a.events].sort((x,y)=>x.episode-y.episode||x.order-y.order)){const set=known.get(e.character)??new Set();known.set(e.character,set);for(const f of e.uses)if(!set.has(f))issues.push({episode:e.episode,order:e.order,character:e.character,fact:f});for(const f of e.learns)set.add(f);}
  return {issues,consistent:!issues.length,knowledge:Object.fromEntries([...known].map(([k,s])=>[k,[...s]])),note:'Verwendung wird vor Lernen innerhalb desselben Events geprüft.'};
 }),
 series_canon_review:tool('Prüft faktische Canon-Widersprüche und unterscheidet angekündigte Canon-Änderungen.',obj({initial:arr(obj({key:id,value:str(200)}),0,100),statements:arr(obj({episode:integer(1,100),key:id,value:str(200),type:choice('assert','retcon')}),1,300)}),a=>{
  unique(a.initial.map(x=>x.key),'Canon Key');const state=new Map(a.initial.map(x=>[x.key,x.value])),conflicts=[],changes=[];
  let last=0;for(const s of a.statements){if(s.episode<last)stop('Statements chronologisch eingeben.');last=s.episode;const old=state.get(s.key);if(old!==undefined&&old!==s.value){if(s.type==='retcon'){changes.push({...s,previous:old,requires_owner_review:true});state.set(s.key,s.value);}else conflicts.push({...s,previous:old});}else state.set(s.key,s.value);}
  return {conflicts,changes,canon:Object.fromEntries(state),eligible_for_review:!conflicts.length,verified:false};
 }),
 series_release_calendar:tool('Erstellt wahlweise wöchentlichen/täglichen Episodenplan oder gemeinsame Staffel-Freigabe.',obj({start:date,episodes:integer(1,100),cadence_days:integer(0,90)}),a=>{
  const t=dateValue(a.start),rows=Array.from({length:a.episodes},(_,i)=>({episode:i+1,date:new Date(t+i*a.cadence_days*864e5).toISOString().slice(0,10)}));if(rows.some(r=>!/^\d{4}-\d{2}-\d{2}$/.test(r.date)))stop('Datum außerhalb gültiger Jahre.');return {mode:a.cadence_days?'episodic':'batch',time_basis:'UTC',rows,published:false};
 }),
 series_budget:tool('Staffelbudget inkl. gemeinsam genutzter Kosten und episodenspezifischer Kosten.',obj({budget_cents:n,shared_cents:n,contingency_rate:number(0,1),episodes:arr(obj({id,cost_cents:n,minutes:pos}),1,100)}),a=>{
  unique(a.episodes.map(e=>e.id),'Episode');const base=a.shared_cents+a.episodes.reduce((s,e)=>s+e.cost_cents,0),reserve=base*a.contingency_rate,minutes=a.episodes.reduce((s,e)=>s+e.minutes,0);return {base_cents:base,reserve_cents:reserve,total_cents:base+reserve,cost_per_minute_cents:(base+reserve)/minutes,remaining_cents:a.budget_cents-base-reserve};
 }),
 series_block_schedule:tool('Gruppiert Szenen episodisch nach identischem Set für Block-Shooting mit Kapazitätsgrenze.',obj({max_minutes:integer(30,1440),setup_minutes:integer(0,300),scenes:arr(obj({id,episode:integer(1,100),set:id,minutes:integer(1,600)}),1,300)}),a=>{
  unique(a.scenes.map(s=>s.id),'Szene');let current=null;const days=[];for(const s of [...a.scenes].sort((x,y)=>x.set.localeCompare(y.set)||x.episode-y.episode)){if(s.minutes+a.setup_minutes>a.max_minutes)stop('Szene überschreitet Kapazität.');if(!current||current.set!==s.set||current.minutes+s.minutes>a.max_minutes){current={day:days.length+1,set:s.set,minutes:a.setup_minutes,scenes:[]};days.push(current);}current.minutes+=s.minutes;current.scenes.push({id:s.id,episode:s.episode});}
  return {days,shooting_days:days.length,note:'Keine Verfügbarkeits- oder Set-Sicherheitsprüfung.'};
 }),
 series_retention:tool('Episode-zu-Episode-Completion einer fest definierten Kohorte auswerten.',obj({started:integer(1,1e9),completed:arr(cnt,1,100)}),a=>{
  let prev=a.started;const rows=a.completed.map((c,i)=>{if(c>prev)stop('Nur dieselbe monoton abnehmende Kohorte.');const r={episode:i+1,cumulative:c/a.started,from_previous:ratio(c,prev),lost:prev-c};prev=c;return r;});return {rows,final_completion:a.completed.at(-1)/a.started};
 }),
 series_recap:tool('Erstellt sachlichen Recap ausschließlich aus expliziten vorherigen Ereignissen.',obj({target_episode:integer(2,100),events:arr(obj({episode:integer(1,100),order:integer(1,10000),text:str(300),essential:bool}),1,200),maximum:integer(1,20)}),a=>{
  unique(a.events.map(e=>e.episode+':'+e.order),'Ereignis');const chosen=a.events.filter(e=>e.episode<a.target_episode&&e.essential).sort((a,b)=>a.episode-b.episode||a.order-b.order).slice(-a.maximum);
  return {episode:a.target_episode,recap:chosen.map(e=>e.text).join(' '),source_events:chosen.map(e=>({episode:e.episode,order:e.order})),status:'draft'};
 }),
 series_delivery_manifest:tool('Prüft Episoden-Master, Untertitel, Metadaten und offene QC-Blocker.',obj({expected_episodes:integer(1,100),episodes:arr(obj({episode:integer(1,100),master:bool,subtitles:bool,metadata:bool,rights:bool,critical_bugs:cnt}),0,100)}),a=>{
  unique(a.episodes.map(e=>e.episode),'Episode');if(a.episodes.some(e=>e.episode>a.expected_episodes))stop('Episode außerhalb Staffel.');const rows=Array.from({length:a.expected_episodes},(_,i)=>{const e=a.episodes.find(x=>x.episode===i+1);return {episode:i+1,present:!!e,ready_for_review:!!e&&e.master&&e.subtitles&&e.metadata&&e.rights&&e.critical_bugs===0};});return {rows,eligible_for_review:rows.every(r=>r.ready_for_review),released:false,verified:false};
 })
};
