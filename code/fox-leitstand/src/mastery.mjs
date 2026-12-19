// SPDX-License-Identifier: AGPL-3.0-or-later
import {str,integer,number,choice,arr,obj,stop} from './schema.mjs';
import {id,n,pos,cnt,bool,tool,unique} from './disciplines.mjs';
import {specializations} from './specializations.mjs';
export const allDomains=Object.keys(specializations);
export function masteryTools(domain){
 const entries=specializations[domain],specialty=choice(...entries.map(s=>s.id));
 const methods=s=>s.methods.map((title,i)=>({id:s.id+'.m'+String(i+1).padStart(2,'0'),title,artifact:s.practice_artifact,requires_individual_evidence:true}));
 return {
 [domain+'_specializations']:tool('Paginated specialist map: distinct subdisciplines, practices and measurable criteria.',obj({offset:integer(0,1000),limit:integer(1,50)},[]),a=>{
  const offset=a.offset??0,limit=a.limit??25;return {domain,total:entries.length,offset,items:entries.slice(offset,offset+limit).map(s=>({id:s.id,parent:s.parent,title:s.title,method_count:s.methods.length,tool:s.tool})),next_offset:offset+limit<entries.length?offset+limit:null,status:'curriculum, not mastery claim'};
 }),
 [domain+'_specialty']:tool('Detailed methodology and practical acceptance for a specific specialization.',obj({specialty}),a=>{const s=entries.find(s=>s.id===a.specialty);return {...s,method_requirements:methods(s),status:'not independently verified'}}),
 [domain+'_practice_plan']:tool('Build a sequenced learning-to-delivery practice with one final assessment and correction loop.',obj({specialty,objective:str(600),constraints:arr(str(300),0,20)}),a=>{
  const s=entries.find(x=>x.id===a.specialty);return {objective:a.objective,specialty:s.id,constraints:a.constraints,sequence:[
   {phase:'prepare',tasks:['Identify inputs, prerequisites, target metric and allowed runtime.','Record baseline and existing artifacts.']},
   {phase:'learn',tasks:methods(s).map(x=>({method_id:x.id,method:x.title,practical_task:'Apply '+x.title+' to '+s.practice_artifact,deliverable:'Method-specific reproducible evidence'}))},
   {phase:'execute',tasks:['Produce: '+s.practice_artifact,'Record inputs, outputs, constraints and reproducible commands.'],tool:s.tool,execution_status:s.tool?'bounded tool available; full practice may require external host':'external execution runtime required'},
   {phase:'final_exam',method_requirements:methods(s),criteria:s.acceptance,decision:'pass only when all agreed criteria have evidence; otherwise fail and repair'},
   {phase:'repair',tasks:['Fix failed criteria without changing the target.','Repeat the complete final exam.','Preserve both failures and results.']},
   {phase:'evolution',tasks:['Record accepted correction and benchmark context.','Re-evaluate against future regression and harder tasks.']}
  ],verified:false,mastered:false};
 }),
 [domain+'_specialty_search']:tool('Search specialist methods and artifact names using deterministic ranked term matching.',obj({query:str(200),limit:integer(1,20)}),a=>{
  const words=a.query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);if(!words.length)stop('No searchable terms.');const ranked=entries.map(e=>{const title=e.title.toLowerCase(),body=[e.title,...e.methods,e.practice_artifact,...e.acceptance].join(' ').toLowerCase();return {id:e.id,title:e.title,parent:e.parent,score:words.reduce((n,w)=>n+(title.includes(w)?3:0)+(body.includes(w)?1:0),0),tool:e.tool};}).filter(e=>e.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));return {matches:ranked.slice(0,a.limit),total_matches:ranked.length};
 }),
 [domain+'_final_exam']:tool('Evaluate a complete specialty evidence set once; missing or failed criteria trigger repair, never self-certification.',obj({specialty,criteria:arr(obj({criterion:str(200),passed:bool,artifact:id}),0,40),method_evidence:arr(obj({method_id:id,passed:bool,artifact:id}),0,40),reviewer:id,owner_approved:bool}),a=>{
  unique(a.criteria.map(c=>c.criterion),'Criterion');const s=entries.find(x=>x.id===a.specialty),checks=s.acceptance.map(criterion=>({criterion,evidence:a.criteria.find(c=>c.criterion===criterion)?.artifact??null,passed:a.criteria.some(c=>c.criterion===criterion&&c.passed)}));unique(a.method_evidence.map(x=>x.method_id),'Method');const method_checks=methods(s).map(m=>({method_id:m.id,method:m.title,evidence:a.method_evidence.find(e=>e.method_id===m.id)?.artifact??null,passed:a.method_evidence.some(e=>e.method_id===m.id&&e.passed)}));const pass=checks.every(c=>c.passed)&&method_checks.every(c=>c.passed)&&a.owner_approved;
  return {specialty:s.id,checks,method_checks,decision:pass?'eligible_for_independent_review':'fail',repair:[...checks.filter(c=>!c.passed).map(c=>c.criterion),...method_checks.filter(c=>!c.passed).map(m=>m.method_id)],verified:false,mastered:false,requires_independent_review:true};
 }),
 [domain+'_benchmark_evolution']:tool('Compare repeated baseline and candidate measurement sets using explicit direction, target and regression gate.',obj({metric:id,direction:choice('higher','lower'),baseline:arr(n,3,200),candidate:arr(n,3,200),target:n,critical_regressions:cnt,minimum_improvement_pct:number(0,10000)},['metric','direction','baseline','candidate','target','critical_regressions','minimum_improvement_pct']),a=>{
   const median=xs=>{const v=[...xs].sort((a,b)=>a-b),i=Math.floor(v.length/2);return v.length%2?v[i]:(v[i-1]+v[i])/2;};const b=median(a.baseline),c=median(a.candidate),diff=(c-b)*(a.direction==='higher'?1:-1),improvement=b===0?null:diff/Math.abs(b)*100,targets=a.candidate.every(x=>a.direction==='higher'?x>=a.target:x<=a.target);
   return {metric:a.metric,baseline_median:b,candidate_median:c,improvement_pct:improvement,all_candidate_runs_meet_target:targets,critical_regressions:a.critical_regressions,eligible_for_review:targets&&!a.critical_regressions&&diff>0&&improvement!==null&&improvement>=a.minimum_improvement_pct,verified:false,note:'Supplied measurements; not a claim of independent mastery.'};
 })
 };
}
