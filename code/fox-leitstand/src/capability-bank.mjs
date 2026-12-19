// SPDX-License-Identifier: AGPL-3.0-or-later
// One discoverable interface for registered FOX capabilities. No fabricated tools or multiplier claims.
import {obj,str,integer,choice,stop,check} from './schema.mjs';
import {tool} from './disciplines.mjs';
export const baseRoles=Object.freeze(['fox','gaming','marketing','technology','film','series']);
export const stages=Object.freeze({'100':100,'1000':1000,'10000':10000,pi:10000});
const reserved=n=>/(?:_final_exam|_readiness_export|_benchmark_evolution)$/.test(n);
const normalized=s=>s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'');
const aliases=Object.freeze({spiel:'gaming game',spiele:'gaming game',pfad:'path route',weg:'path route',leistung:'performance frame',grafik:'mesh shader render',programmierung:'technology code',programmieren:'technology code',werbung:'marketing campaign',kampagne:'marketing campaign',budget:'budget allocation',dreh:'film shot',schnitt:'film shot edl',staffel:'series arc episode',wissen:'knowledge continuity',fehler:'qa failure error',sicherheit:'security failover',vermarktung:'marketing campaign',strategie:'plan strategy'});
function words(q){const a=normalized(q).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>1);return [...new Set(a.flatMap(w=>[w,...(aliases[w]?.split(' ')??[])]))].slice(0,40);}
export function multiplierPlan({stage,items,tools_per_item,max_repairs,approved_limit,concurrency}){
 const limit=stages[stage];if(!limit||!Number.isSafeInteger(items)||items<1||items>10000||!Number.isSafeInteger(tools_per_item)||tools_per_item<1||tools_per_item>20||!Number.isSafeInteger(max_repairs)||max_repairs<0||max_repairs>5||!Number.isSafeInteger(approved_limit)||approved_limit<1||approved_limit>limit||!Number.isSafeInteger(concurrency)||concurrency<1||concurrency>8)stop('Invalid multiplier contract.');
 const per_phase=items*tools_per_item,maximum_calls=per_phase*(max_repairs+1);
 return {stage,approved_limit,items,tools_per_item,max_repairs,maximum_calls,admitted:maximum_calls<=approved_limit,concurrency,waves_per_phase:Math.ceil(per_phase/concurrency),meaning:stage==='pi'?'Adaptive tool composition within a finite owner-approved cap.':'Maximum approved executions, not a claim of intelligence or performance.',requires_operator_approval:true,executes_nothing:true};
}
export function catalog(registry,roles=baseRoles){return roles.flatMap(role=>registry(role).list().map(t=>({role,name:t.name,description:t.description,inputSchema:t.inputSchema,automatic_allowed:!reserved(t.name)}))).sort((a,b)=>a.role.localeCompare(b.role)||a.name.localeCompare(b.name));}
const kits=Object.freeze({
 'game-release':{title:'Gaming: from concept to validated release',steps:[['gaming','gaming_plan'],['gaming','gaming_pathfinding'],['gaming','gaming_replay'],['fox','fox_gaming_frame_budget'],['marketing','marketing_campaign_brief'],['technology','technology_api_contract'],['film','film_shot_timeline'],['series','series_knowledge_continuity']],tips:['Start with a fixed playable core loop and immutable constraints.','Use an independent replay rather than a claimed win.','Tie release and marketing claims to actual measured artifacts, not target values.','Separate engine builds, device benchmarks, accessibility and owner release review.'],exam:'Original playable build, replay evidence, measured device performance where claimed, rights and release review.'},
 'growth-experiment':{title:'Marketing: measurable experiment',steps:[['marketing','marketing_plan'],['marketing','marketing_sample_size'],['marketing','marketing_budget_allocate'],['marketing','marketing_frequency'],['marketing','marketing_seo_audit']],tips:['Predeclare the primary metric and success threshold.','Budget projections are assumptions, not measured conversions.','Keep duplicated users and cohort definitions out of claimed lift.','Publish or spend only after owner approval.'],exam:'Experiment contract, valid denominators, actual outcomes, no unapproved spend.'},
 'resilient-service':{title:'Technology: robust application',steps:[['technology','technology_api_contract'],['technology','technology_failover_capacity'],['technology','technology_retry_schedule'],['technology','technology_data_migration'],['technology','technology_cache_budget']],tips:['Freeze the API and failure model first.','Use measured worker capacity; separate sizing estimates from load tests.','Bound retries and verify destructive migrations separately.','Require replayable tests and rollback before any deployment.'],exam:'Schema conformance, failure simulation, actual service tests, regression report.'},
 'cinematic-production':{title:'Film: frame-accurate production',steps:[['film','film_script_breakdown'],['film','film_schedule'],['film','film_shot_timeline'],['film','film_render_budget'],['film','film_audio_sync'],['film','film_edl']],tips:['Resolve locations, props, shot coverage and dependency chain before shooting.','Lock frame rate and frame-count convention.','Rendering estimates require actual throughput measurements.','Review decoded frames, sound, rights, accessibility and delivery format.'],exam:'Shotlist and timeline, actual render, decoded video/audio QC and review.'},
 'story-continuity':{title:'Series: scalable story architecture',steps:[['series','series_bible'],['series','series_arc_map'],['series','series_knowledge_continuity'],['series','series_canon_review'],['series','series_recap']],tips:['Establish canon and character knowledge contracts.','Make setups and payoffs traceable across episodes.','Construct recaps only from earlier events; no invented spoilers.','Use independent creative, language and master review.'],exam:'Continuity, episode beats, canon and spoiler gates; artistic and legal review remain separate.'}
});
export function bankTools(registry,roles=baseRoles){
 const role=choice('all',...roles),domain=choice(...roles),all=()=>catalog(registry,roles);
 const usage=t=>({role:t.role,name:t.name,description:t.description,inputSchema:t.inputSchema,automatic_allowed:t.automatic_allowed});
 return {
  fox_bank_inventory:tool('List actual available FOX specialist tools, counts, kits and multiplier profiles. Counts describe capabilities, not mastery.',obj({}),()=>{
   const entries=all();return {total_specialist_tools:entries.length,domains:roles.map(r=>({role:r,tools:entries.filter(t=>t.role===r).length})),stages:Object.entries(stages).map(([stage,maximum_calls])=>({stage,maximum_calls,finite:true})),kits:Object.entries(kits).map(([id,k])=>({id,title:k.title})),scope:'Only registered executable tools. External services require distinct approved adapters.'};
  }),
  fox_bank_search:tool('Discover real tools and relevant specialist methods by objective. Query in German or English. Returns precise input schemas and owner-review restrictions.',obj({query:str(240),role,limit:integer(1,12),offset:integer(0,10000)},['query','role','limit']),a=>{
   const terms=words(a.query);if(!terms.length)stop('No searchable terms.');
   const list=all().filter(t=>a.role==='all'||a.role===t.role).map(t=>{const title=normalized(t.name),body=normalized(t.description),r=normalized(t.role);return {...t,score:terms.reduce((s,w)=>s+(title.includes(w)?5:0)+(body.includes(w)?2:0)+(r.includes(w)?1:0),0)};}).filter(t=>t.score>0).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
   const methods=[];for(const r of roles.filter(r=>r!=='fox'&&(a.role==='all'||a.role===r))){const n=r+'_specialty_search';if(registry(r).list().some(t=>t.name===n)){for(const m of registry(r).call(n,{query:a.query.slice(0,200),limit:3}).matches)methods.push({role:r,...m});}}
   const offset=a.offset??0,related_methods=methods.sort((a,b)=>b.score-a.score).slice(0,12),matches=[];
   for(const t of list.slice(offset,offset+a.limit)){const u=usage(t);if(new TextEncoder().encode(JSON.stringify({matches:[...matches,u],related_methods})).length>16000&&matches.length)break;matches.push(u);}
   return {total_matches:list.length,matches,next_offset:offset+matches.length<list.length?offset+matches.length:null,related_methods,tip:'Inspect inputSchema before execution. Use exact tool names, not generated claims.'};
  }),
  fox_bank_describe:tool('Inspect one actual specialist tool before execution. Its schema is authoritative.',obj({role:domain,name:str(100)}),a=>{
   const t=all().find(t=>t.role===a.role&&t.name===a.name);if(!t)stop('Unknown specialist tool.');return usage(t);
  }),
  fox_bank_execute:tool('Execute one registered read-only specialist tool, with its strict input schema. Owner-evidence and release-review tools must be invoked explicitly via their own domain.',obj({role:domain,name:str(100),args_json:str(16000)}),a=>{
   const t=all().find(t=>t.role===a.role&&t.name===a.name);if(!t||!t.automatic_allowed)stop('Tool unavailable or owner review required.');
   let args;try{args=JSON.parse(a.args_json);}catch{stop('Invalid JSON arguments.');}const result=registry(a.role).call(a.name,check(t.inputSchema,args));
   if(new TextEncoder().encode(JSON.stringify(result)).length>18000)stop('Result exceeds bank response budget; call the domain directly.');
   return {role:a.role,tool:a.name,result,source:'actual registered FOX tool'};
  }),
  fox_bank_kit:tool('Get an expert workflow kit: executable tool sequence, practical techniques, prerequisites and final acceptance guidance.',obj({kit:choice(...Object.keys(kits))}),a=>{
   const k=kits[a.kit],available=all();return {id:a.kit,title:k.title,steps:k.steps.map(([r,n],i)=>{const t=available.find(t=>t.role===r&&t.name===n);return {order:i+1,role:r,tool:n,available:Boolean(t),automatic_allowed:t?.automatic_allowed??false,description:t?.description??'Requires unavailable adapter.'};}),tips:k.tips,final_exam:k.exam,note:'A kit is a reusable recommended plan; execution and proof require actual inputs.'};
  }),
  fox_bank_multiplier:tool('Compute a finite 100/1000/10000/pi execution contract, including all allowed repairs. Does not launch work or imply increased intelligence.',obj({stage:choice('100','1000','10000','pi'),items:integer(1,10000),tools_per_item:integer(1,20),max_repairs:integer(0,5),approved_limit:integer(1,10000),concurrency:integer(1,8)}),multiplierPlan)
 };
}
