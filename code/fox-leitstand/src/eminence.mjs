// SPDX-License-Identifier: AGPL-3.0-or-later
// FOX Architects — evidence-driven product/market/release coordination, never automatic publication.
import {obj,str,number} from './schema.mjs';
import {tool} from './disciplines.mjs';
import {createHash} from 'node:crypto';
import {openIpc} from './ipc-client.mjs';
import {legalReadiness} from './legal-profile.mjs';
import {checkSignableManifest,verifyRelease} from './architects-signing.mjs';
import {runSystemMonitor} from './system-monitor.mjs';
import {verifyProvider} from './provider-check.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const fields=(x,keys)=>plain(x)&&Object.keys(x).every(k=>keys.includes(k));
const finite=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const ref=x=>typeof x==='string'&&x.trim()&&x.length<=180&&!/[\x00-\x1f]/.test(x);
export const eminenceChains=Object.freeze({
 project_signature:'Fox Architects',goal:'FOX-TRANSCENDENCE / EMINENCE',
 chains:[
  {id:'production',flow:['owner contract','real tools','end examination','evidence']},
  {id:'metacause',flow:['measurement','bottleneck','candidate','fresh regression','verified promotion']},
  {id:'nerve',flow:['explicit local input','stream link','integrity verification','selected recall','recovery']},
  {id:'user',flow:['identity and consent','accessible task','choice and feedback','local preference','withdrawal']},
  {id:'market',flow:['dated comparable observations','funnel and KPI','original design','pre-registered experiment','customer value and quality review']},
  {id:'release',flow:['frozen code and requirements','full regression','latency budget','provider proof','legal and signature checks','owner approval','manual deployment']}
 ],
 invariant:'No chain may override consent, fixed examinations, data boundaries, legal hold, owner authorization or independent recovery. No optimization may use compulsive engagement or deception.',
 completion:'Every phase ends with evidence and a bounded decision; speed and leadership are goals, not guarantees.'
});
export function analyzeBottlenecks(report,budgetMs){
 if(!finite(budgetMs,.1,60000)||!report||!Array.isArray(report.reports)||!report.reports.length)throw Error('Valid measured performance report and budget required.');
 const r=report.reports.at(-1),metrics=r.metrics;
 if(!metrics||!finite(metrics.p95_ms,0,1e9)||!Array.isArray(metrics.cases)||metrics.cases.some(x=>!ref(x.case)||!finite(x.p95_ms,0,1e9)))throw Error('Invalid performance observations.');
 const actions={route:'Keep direct bounded deterministic command; profile path/replay separately.',knowledge:'Reuse indexed graph and exact content-bound verified cache.',design:'Measure generated payload and rendering on representative devices.',architecture:'Avoid rebuilding static metadata within a worker.',marketing:'Use local deterministic KPI computations; avoid unnecessary model calls.',technology:'Measure serialization/IPC and external I/O separately.',film:'Separate preview, render and delivery workloads.',series:'Keep ordered continuity checks local.'};
 const ranking=[...metrics.cases].sort((a,b)=>b.p95_ms-a.p95_ms).map(c=>({...c,over_budget:c.p95_ms>budgetMs,recommendation:actions[c.case]??'Instrument exact stages and retest.'}));
 return {decision:r.quality==='PASS'&&report.decision==='PASS'&&report.stop_reason!=='performance_review_required'&&metrics.p95_ms<=budgetMs&&ranking.every(x=>!x.over_budget)?'PASS':'REVIEW',budget_ms:budgetMs,p95_ms:metrics.p95_ms,ranking,scope:'Measured local warm IPC; cold starts, network, device and real concurrency are separate. No claim of permanent bottleneck elimination.'};
}
// A single validated input contract. No market data is fabricated; observations are operator supplied.
export async function assessMarket({contract,approved=false}){
 if(approved!==true)throw Error('Explicit approval required.');
 if(!fields(contract,['source','observed_at','kpi','funnel','experiment','design','targets','user_review'])||!ref(contract.source)||!ref(contract.observed_at)||!Number.isFinite(Date.parse(contract.observed_at))||!fields(contract.targets,['min_conversion_rate','min_roas','min_task_success','max_task_seconds','min_absolute_lift'])||!finite(contract.targets.min_conversion_rate,0,1)||!finite(contract.targets.min_roas,0,1000)||!finite(contract.targets.min_task_success,0,1)||!finite(contract.targets.max_task_seconds,.1,3600)||!finite(contract.targets.min_absolute_lift,0,1)||!fields(contract.user_review,['participants','successful','median_task_seconds','source','accessibility_reviewed','consented'])||!Number.isSafeInteger(contract.user_review.participants)||contract.user_review.participants<1||contract.user_review.participants>100000||!Number.isSafeInteger(contract.user_review.successful)||contract.user_review.successful<0||contract.user_review.successful>contract.user_review.participants||!finite(contract.user_review.median_task_seconds,0,3600)||!ref(contract.user_review.source)||contract.user_review.consented!==true||!fields(contract.experiment,['control','variant','alpha','randomized','preregistered','reference'])||typeof contract.experiment.randomized!=='boolean'||typeof contract.experiment.preregistered!=='boolean'||!ref(contract.experiment.reference))throw Error('Explicit market/user evidence contract required.');
 const marketing=openIpc('marketing',{timeout:10000}),bank=openIpc('bank',{timeout:10000});
 try{
  const {control,variant,alpha}=contract.experiment;
  const [kpi,funnel,experiment,design]=await Promise.all([marketing.call('marketing_kpi',contract.kpi),marketing.call('marketing_funnel',contract.funnel),marketing.call('marketing_ab_test',{control,variant,alpha}),bank.call('fox_design_compile',{spec_json:JSON.stringify(contract.design)})]);
  const u=contract.user_review,success=u.successful/u.participants,t=contract.targets;
  const synthetic=[contract.source,contract.experiment.reference,contract.user_review.source,contract.design?.signals?.source].some(x=>typeof x==='string'&&/\b(?:synthetic|fixture|testdaten|demo|mock)\b/i.test(x));
  const checks=[
   {id:'non_fixture_evidence',pass:!synthetic},
   {id:'conversion',pass:kpi.conversion_rate!==null&&kpi.conversion_rate>=t.min_conversion_rate},
   {id:'economy',pass:kpi.roas!==null&&kpi.roas>=t.min_roas},
   {id:'experiment',pass:contract.experiment.randomized===true&&contract.experiment.preregistered===true&&experiment.significant===true&&experiment.absolute_lift>=t.min_absolute_lift&&experiment.ci95[0]>0},
   {id:'original_design',pass:design.checks.contrast_min>=4.5&&design.checks.external_dependencies===0&&design.checks.publication==='BLOCKED_LOCAL_PREVIEW'},
   {id:'usability',pass:u.participants>=5&&success>=t.min_task_success&&u.median_task_seconds<=t.max_task_seconds&&u.accessibility_reviewed===true}
  ];
  const lost=funnel.stages.slice(1).sort((a,b)=>b.lost-a.lost);
  return {decision:checks.every(x=>x.pass)?'PASS_SUPPLIED_EVIDENCE':'REVIEW',contract_hash:hash(contract),source:contract.source,observed_at:contract.observed_at,kpi,funnel,experiment,design:{checks:design.checks,artifact_hash:hash(design.html),html:design.html},user:{participants:u.participants,success_rate:success,median_task_seconds:u.median_task_seconds},largest_funnel_loss:lost[0]??null,checks,actual_tool_calls:4,published:false,scope:'Calculations and design compile are real; user-supplied measurements, randomization and accessibility reviews are not independently authenticated. No market rank, causal or revenue guarantee.'};
 }finally{marketing.close();bank.close();}
}
// All evidence must come from this bounded invocation. The gate returns only a review decision.
export async function runReleaseChain({memory,manifestPath,ledgerDirectory,fullRegression,marketContract=null,legalProfile={},signature=null,model=null,grokApproved=false,ownerReviewed=false,approved=false,runs=10,maxCycles=2,budgetMs=10}){
 if(approved!==true||typeof fullRegression!=='function'||!finite(budgetMs,.1,60000))throw Error('Explicit bounded release review required.');
 const begin=await checkSignableManifest(manifestPath),mem=await memory.verify();
 // The executable CLI supplies a fixed local test runner; performance and market run after regression.
 const regression=await fullRegression();const perf=await runSystemMonitor({ledgerDirectory,manifestPath,runs,maxCycles,approved:true});
 const bottlenecks=analyzeBottlenecks(perf,budgetMs);
 const localPassed=regression.decision==='PASS'&&bottlenecks.decision==='PASS';
 const market=marketContract&&localPassed?await assessMarket({contract:marketContract,approved:true}):null;
 let grok=null;if(grokApproved===true&&localPassed){if(model?.provider!=='xai')throw Error('A single authorized xAI model is required for live Grok check.');try{grok=await verifyProvider(model);}catch{grok={decision:'FAIL',provider:'xai',reason:'Live provider check did not complete.'};}}
 let signed=false;if(signature){try{signed=(await verifyRelease({...signature,manifestPath})).decision==='PASS';}catch{signed=false;}}
 const legal=legalReadiness(legalProfile),end=await checkSignableManifest(manifestPath),after=await memory.verify();
 const gates=[
  {id:'unchanged_release',pass:begin.manifest_sha256===end.manifest_sha256},
  {id:'regression',pass:regression.decision==='PASS'},
  {id:'latency',pass:bottlenecks.decision==='PASS'},
  {id:'nerve_integrity',pass:mem.decision==='PASS'&&after.decision==='PASS'},
  {id:'grok_live',pass:grok?.decision==='PASS'},
  {id:'market_and_user',pass:market?.decision==='PASS_SUPPLIED_EVIDENCE'},
  {id:'legal_and_owner_hold',pass:legal.status==='READY_FOR_OWNER_REVIEWED_RELEASE'},
  {id:'owner_release_signature',pass:signed},
  {id:'owner_review',pass:ownerReviewed===true}
 ].map(g=>({...g,pass:g.pass===true}));
 const report={decision:gates.every(g=>g.pass)?'READY_FOR_MANUAL_RELEASE_REVIEW':'BLOCKED',gates,manifest_sha256:end.manifest_sha256,regression,performance:{decision:perf.decision,requests:perf.measured_ipc_requests,cycles:perf.cycles,bottlenecks},grok,market:market?{decision:market.decision,checks:market.checks,actual_tool_calls:market.actual_tool_calls,contract_hash:market.contract_hash}:null,legal:{status:legal.status,missing:legal.missing},automatic_publication:false,at:new Date().toISOString()};
 const evidence=await memory.remember({scope:'automation',kind:'result',text:'Integrated release review: '+report.decision+'; evidence SHA-256 '+hash(report),source:'FOX bounded release chain',tags:['release','performance','market','review'],approved:true});
 return {...report,memory_event:evidence.ids[0]};
}
export function eminenceTools(){return {
 fox_eminence_chains:tool('Read the six interlocking production, improvement, nerve, user, market and release chains; no execution or publication.',obj({}),()=>eminenceChains),
 fox_eminence_bottlenecks:tool('Rank latency bottlenecks of supplied comparable benchmark observations. No benchmark or deployment is performed.',obj({report_json:str(24000),budget_ms:number(.1,60000)}),a=>analyzeBottlenecks(JSON.parse(a.report_json),a.budget_ms))
};}
