// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
// Project designation: Fox Architects. Advisory goal layer; does not alter FOX gates.
import {buildCompetenceBank} from './competence-bank.mjs';
import {baseRoles} from './capability-bank.mjs';
import {obj,str,integer,choice,stop} from './schema.mjs';
import {tool} from './disciplines.mjs';

export const TRANSCENDENCE_ID='FOX-TRANSCENDENCE';
const deepFreeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x);}return x;};
export const transcendenceGoal=deepFreeze({
 id:TRANSCENDENCE_ID,version:'1.0',horizon:'open-ended development in finitely approved phases',
 mission:'Build and sustain an exceptionally useful, trustworthy, efficient and expandable universal tool and competence bank. Reach beyond each proven prior baseline; never substitute ambition for evidence.',
 target_axes:[
  {id:'quality',goal:'Correct, reproducible, complete deliverables',measure:'Immutable contract acceptance and regression evidence',requirement:'No quality regression accepted'},
  {id:'competence',goal:'Depth and breadth across disciplines',measure:'Actual artifact and criterion coverage, independent review',requirement:'Never count listed knowledge as acquired mastery'},
  {id:'execution',goal:'Turn knowledge and intent into dependable tool chains',measure:'Actual execution and completed end-to-end workflows',requirement:'No fabricated capability or execution'},
  {id:'speed',goal:'Reduce command-to-verified-result time',measure:'Same-workload measured latency distributions',requirement:'No universal performance claim from microbenchmarks'},
  {id:'efficiency',goal:'Save model requests, compute and repeated work',measure:'Real request and tool-call counts, measured resources',requirement:'No uncontrolled external requests or expenditure'},
  {id:'learning',goal:'Retain and generalize proven improvements',measure:'Fresh replay and new, independent challenge contracts',requirement:'No promotion after a failed phase'},
  {id:'interoperability',goal:'Reusable skills, schemas, MCP and IPC',measure:'Validated interfaces and actual integration tests',requirement:'No unapproved service connection'},
  {id:'resilience',goal:'Preserve recovery, security and privacy',measure:'Failure injection, unchanged owner rules, rollback tests, scoped data',requirement:'No change to existing constitution, gates or rollback'},
  {id:'originality',goal:'Independent architecture and useful differentiated workflows',measure:'Original artifacts and demonstrable unique workflow value',requirement:'No copied proprietary designs or unsubstantiated market rankings'},
  {id:'economy',goal:'Create lasting commercial value responsibly',measure:'Owner-supplied costs and realized customer outcomes, with comparable methodology',requirement:'No sale, spend, publication or commercial action without required owner release'},
  {id:'sustainability',goal:'Keep improvements understandable and maintainable over releases',measure:'Versioned evidence, compatible interfaces, new regression challenges',requirement:'No autonomous production deployment or insecure self-modification'},
  {id:'trust',goal:'Honest claims, provenance and human control',measure:'Evidence availability, scope, transparent uncertainty and approval records',requirement:'No false certifications, market superiority or permanent-completion claims'}
 ],
 causal_chains:[
  {name:'FOX-PRODUCTION',flow:['owner contract','competence and tool selection','bounded real execution','single end-phase examination','result and evidence']},
  {name:'FOX-METACAUSE',flow:['observe real evidence','locate bottlenecks','propose improvements','verify immutable acceptance','promote only passing strategy','fresh regression','new independent challenges']}
 ],
 completion:'No final claim of absolute perfection. Each milestone is finite, versioned and reviewable; future challenges must demonstrate progress independently.',
 scope:'Advisory long-term target. Does not change FOX constitution, authorization, thresholds, scores, target FPS, rollback, or deployment behavior.',
 license:'AGPL-3.0-or-later (code; see existing root LICENSE and NOTICE)',
 copyright:'Copyright (c) 2026 SÆPHRiX',
 project_signature:'Fox Architects'
});
const hashText=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function observedCycle(c){
 const p=c?.primary_chain;
 if(!p||typeof p.all_passed!=='boolean'||!Number.isSafeInteger(p.model_calls)||p.model_calls<0||!Number.isSafeInteger(p.actual_tool_calls)||p.actual_tool_calls<0||
 !Array.isArray(p.projects)||!p.projects.length||p.projects.some(x=>typeof x.project!=='string'||!hashText(x.contract_hash)||!hashText(x.report_hash)||!['PASS','FAIL'].includes(x.decision)||!Number.isSafeInteger(x.model_calls)||x.model_calls<0||!Number.isSafeInteger(x.actual_tool_calls)||x.actual_tool_calls<0))stop('Invalid metacausal observations.');
 const comparable=p.projects.map(x=>[x.project,x.contract_hash]).sort((a,b)=>a[0].localeCompare(b[0]));
 if(new Set(comparable.map(x=>x[0])).size!==comparable.length||p.all_passed!==p.projects.every(x=>x.decision==='PASS')||p.model_calls!==p.projects.reduce((sum,x)=>sum+x.model_calls,0)||p.actual_tool_calls!==p.projects.reduce((sum,x)=>sum+x.actual_tool_calls,0))stop('Inconsistent observations.');
 return {pass:p.all_passed,model_calls:p.model_calls,actual_tool_calls:p.actual_tool_calls,contracts:comparable};
}
// This advisory comparison sees actual in-process cycle records in autonomy.mjs.
// External MCP callers supply records; no certification of external data.
export function compareCycles(before,after){
 const b=observedCycle(before),a=observedCycle(after);
 if(JSON.stringify(b.contracts)!==JSON.stringify(a.contracts))return {goal:TRANSCENDENCE_ID,comparison:'NOT_COMPARABLE',reason:'The contracts differ. New challenges require separate examinations.',mastery_claim:false};
 const changes={model_requests_saved:b.model_calls-a.model_calls,tool_calls_saved:b.actual_tool_calls-a.actual_tool_calls};
 const noninferior=changes.model_requests_saved>=0&&changes.tool_calls_saved>=0,strict=changes.model_requests_saved>0||changes.tool_calls_saved>0;
 const comparison=!a.pass?'NO_PROMOTION':!b.pass?'QUALITY_RECOVERY':noninferior&&strict?'OBSERVED_PROGRESS':noninferior?'STABLE':'RESOURCE_TRADEOFF';
 return {goal:TRANSCENDENCE_ID,comparison,quality:{before:b.pass?'PASS':'FAIL',after:a.pass?'PASS':'FAIL'},changes,contracts:b.contracts.length,quality_regressed:b.pass&&!a.pass,scope:'Exact matching contract and observed local call counts only; no latency, cost, customer or market claim. This is advisory and does not change approvals.',mastery_claim:false};
}
export function buildFrontier(registry,roles=baseRoles){
 const g=buildCompetenceBank(registry,roles);
 const competences=[...g.nodes.values()].filter(n=>n.type==='competence');
 const next=new Map();
 for(const e of g.edges.filter(e=>e.relation==='prerequisite')){if(!next.has(e.from))next.set(e.from,[]);next.get(e.from).push(e.to);}
 function downstream(id){const seen=new Set(),pending=[...(next.get(id)??[])];while(pending.length){const n=pending.pop();if(seen.has(n))continue;seen.add(n);pending.push(...(next.get(n)??[]));}return seen.size;}
 const domains=roles.map(role=>{
  const all=competences.filter(n=>n.domain===role),linked=all.filter(n=>n.assessment==='tool_support_plus_independent_review').length;
  return {domain:role,competence_profiles:all.length,direct_tool_support:linked,direct_tool_gap:all.length-linked,coverage_kind:all.length?'tool linkage, not mastery':'no specialty profiles in this domain inventory'};
 });
 const missing=competences.filter(n=>n.assessment==='independent_review_required').map(n=>({id:n.id,domain:n.domain,title:n.title,artifact:n.practice_artifact,dependent_competences:downstream(n.id),action:'Create concrete practice evidence and assess whether an executable adapter is useful; independent review remains required.'})).sort((a,b)=>b.dependent_competences-a.dependent_competences||a.id.localeCompare(b.id));
 return {inventory:g.inventory(),domains,missing};
}
export function transcendenceTools(registry,roles=baseRoles){
 const f=buildFrontier(registry,roles);
 return {
  fox_transcendence_goal:tool('Read the persistent FOX Architects long-term goal, its twelve measurable axes, two causal chains and license attribution. Does not modify owner rules.',obj({}),()=>transcendenceGoal),
  fox_transcendence_frontier:tool('Find actual missing direct tool links by domain and prioritize prerequisite bottlenecks. Does not certify competence or change gates.',obj({domain:choice('all',...roles),limit:integer(1,30),offset:integer(0,1000)},['domain','limit']),a=>{const gaps=f.missing.filter(g=>a.domain==='all'||g.domain===a.domain),offset=a.offset??0;return {goal:TRANSCENDENCE_ID,inventory:f.inventory,domains:f.domains.filter(d=>a.domain==='all'||d.domain===a.domain),total_gaps:gaps.length,priorities:gaps.slice(offset,offset+a.limit),next_offset:offset+a.limit<gaps.length?offset+a.limit:null,scope:'Structural coverage only; prioritize shared dependencies, not claim mastery.',next_tool:'fox_competence_exam_chain'};}),
  fox_transcendence_compare:tool('Compare two supplied metacausal cycle records with identical frozen contract hashes. Shows observed quality and resource differences; does not authenticate supplied evidence.',obj({before_json:str(24000),after_json:str(24000)}),a=>{let b,c;try{b=JSON.parse(a.before_json);c=JSON.parse(a.after_json);}catch{stop('Invalid cycle JSON.');}return {...compareCycles(b,c),source:'caller-supplied records; not independently authenticated'};})
 };
}
