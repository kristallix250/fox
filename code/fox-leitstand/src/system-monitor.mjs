// SPDX-License-Identifier: AGPL-3.0-or-later
// FOX Architects: finite owner-approved real regression/performance phases; no self-deployment or external calls.
import {openIpc} from './ipc-client.mjs';
import {checkSignableManifest} from './architects-signing.mjs';
import {SystemLedger} from './system-ledger.mjs';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const rows=[
 {id:'route',role:'bank',tool:'fox_command_run',args:{command:':route '+JSON.stringify({width:3,height:3,start:{x:0,y:0},goal:{x:2,y:0},blocked:[{x:1,y:0}]})},accept:r=>r.decision==='PASS'&&r.replay.won===true&&r.replay.moves===4&&r.model_calls===0},
 {id:'marketing',role:'marketing',tool:'marketing_frequency',args:{impressions:3000,reach:1000,spend_cents:9000},accept:r=>r.frequency===3&&r.cpm_cents===3000},
 {id:'technology',role:'technology',tool:'technology_failover_capacity',args:{peak_rps:200,worker_rps:100,utilization:.5,domains:3,lost_domains:1},accept:r=>r.surviving_capacity>=200&&r.total_workers===6},
 {id:'film',role:'film',tool:'film_shot_timeline',args:{fps:'24',shots:[{id:'a',scene:'a',size:'wide',frames:24}]},accept:r=>r.total_frames===24&&r.seconds===1},
 {id:'series',role:'series',tool:'series_knowledge_continuity',args:{initial:[{character:'hero',facts:['fact']}],events:[{episode:1,order:1,character:'hero',learns:[],uses:['fact']}]},accept:r=>r.consistent===true&&r.issues.length===0},
 {id:'design',role:'bank',tool:'fox_design_compile',args:{spec_json:JSON.stringify({title:'FOX Architecture Test',subtitle:'Synthetic non-public regression',language:'de',sections:[{id:'test',title:'Original',description:'Test'}],signals:{market_value:65,competition:20,vitality:90,source:'fixed fixture',observed_at:'2026-12-19T00:00:00Z'}})},accept:r=>r.checks.contrast_min>=4.5&&r.checks.external_dependencies===0&&r.checks.publication==='BLOCKED_LOCAL_PREVIEW'&&r.html.includes('fox-card')},
 {id:'knowledge',role:'bank',tool:'fox_competence_inventory',args:{},accept:r=>r.counts.tool>=168&&r.counts.competence>=178&&r.mastery_claim===false},
 {id:'architecture',role:'bank',tool:'fox_system_architecture',args:{},accept:r=>r.language_adapters>=24&&r.layers.some(l=>l.id==='keymaster')&&r.layers.some(l=>l.id==='journal')}
];
const workload=hash(rows.map(({id,role,tool,args})=>({id,role,tool,args})));
function quantile(values,q){const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.max(0,Math.ceil(q*sorted.length)-1)];}
const round=x=>Math.round(x*1000)/1000;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
export function performanceContract(){return {workload_hash:workload,checks:rows.map(({id,role,tool})=>({id,role,tool})),metric:'Actual warm IPC round trip milliseconds; one final quality exam per full phase',limit:'1–50 repetitions, 1–5 cycles, at most 1000 measured IPC requests',scope:'Synthetic local scenarios, not real market speed or full specialist mastery. No external inference.'};}
export async function runSystemMonitor({ledgerDirectory,manifestPath,runs=10,maxCycles=2,intervalMs=0,approved=false}){
 if(approved!==true||!Number.isSafeInteger(runs)||runs<1||runs>50||!Number.isSafeInteger(maxCycles)||maxCycles<1||maxCycles>5||!Number.isSafeInteger(intervalMs)||intervalMs<0||intervalMs>3600000||runs*maxCycles*rows.length>1000)throw Error('Explicit owner approval and finite monitor budget required.');
 const ledger=new SystemLedger(ledgerDirectory),release=await checkSignableManifest(manifestPath),initialIntegrity=await ledger.verify(),prior=await ledger.latest('performance');
 let previous=null;if(prior)try{const p=JSON.parse(prior.files['performance.json'].toString('utf8'));if(p.manifest_sha256===release.manifest_sha256&&p.workload_hash===workload&&p.runs===runs&&p.quality==='PASS')previous=p;}catch{}
 const workers=new Map(),reports=[];let warmup=0,requests=0;
 try{
  for(const role of new Set(rows.map(r=>r.role)))workers.set(role,openIpc(role,{timeout:10000}));
  // Warm up each real handler once. Count separately and do not claim warmup costs vanished.
  for(const q of rows){warmup++;await workers.get(q.role).call(q.tool,q.args);}
  for(let n=1;n<=maxCycles;n++){
   const snapshot=await checkSignableManifest(manifestPath);if(snapshot.manifest_sha256!==release.manifest_sha256)throw Error('Release changed during benchmark. Stop and establish new baseline.');
   const entries=[];const start=performance.now();for(let i=0;i<runs;i++){
    // Concurrent isolated roles, one serialized sequence for tools sharing a worker.
    const groups=new Map();for(const q of rows){if(!groups.has(q.role))groups.set(q.role,[]);groups.get(q.role).push(q);}
    const grouped=await Promise.all([...groups.entries()].map(async([role,tasks])=>{const out=[];for(const q of tasks){let r,error;const begin=performance.now();requests++;try{r=await workers.get(role).call(q.tool,q.args);}catch{error='IPC execution rejected or timed out.';}out.push({case:q.id,repetition:i+1,latency_ms:round(performance.now()-begin),passed:!error&&Boolean(q.accept(r)),output_hash:r===undefined?null:hash(r),nested_route_tool_calls:q.id==='route'?r?.actual_tool_calls??0:0,error:error??null});}return out;}));entries.push(...grouped.flat());
   }
   // One end-phase examination across all calls.
   const quality=entries.every(e=>e.passed)?'PASS':'FAIL',elapsed=round(performance.now()-start),latencies=entries.map(e=>e.latency_ms),p95=round(quantile(latencies,.95));
   const metrics={p50_ms:round(quantile(latencies,.5)),p95_ms:p95,elapsed_ms:elapsed,ipc_requests:entries.length,model_calls:0,nested_route_tool_calls:entries.reduce((s,e)=>s+e.nested_route_tool_calls,0),cases:rows.map(q=>{const e=entries.filter(x=>x.case===q.id);return {case:q.id,passed:e.filter(x=>x.passed).length,p95_ms:round(quantile(e.map(x=>x.latency_ms),.95))};})};
   const comparison=!previous?'BASELINE_RECORDED':quality!=='PASS'?'QUALITY_REGRESSION':p95>previous.metrics.p95_ms*2&&p95>previous.metrics.p95_ms+5?'LATENCY_REVIEW_REQUIRED':'NO_MATERIAL_LATENCY_REGRESSION';
   const report={cycle:n,quality,workload_hash:workload,manifest_sha256:release.manifest_sha256,runs,metrics,comparison,previous_p95_ms:previous?.metrics.p95_ms??null,observations:entries,scope:'Measured local warm IPC only, no absolute speed or market claim. Threshold is advisory and does not change FOX gates.'};
   const entry=await ledger.checkpoint({scope:'performance',label:'FOX system regression phase '+n,files:{'performance.json':JSON.stringify(report,null,2)}});reports.push({...report,checkpoint:entry.hash});
   if(quality!=='PASS'||comparison==='LATENCY_REVIEW_REQUIRED')break;previous=report;if(n<maxCycles&&intervalMs)await delay(intervalMs);
  }
  const integrity=await ledger.verify(),decision=reports.every(r=>r.quality==='PASS')?'PASS':'FAIL';
  return {decision,cycles:reports.length,warmup_ipc_requests:warmup,measured_ipc_requests:requests,model_calls:0,initial_integrity:initialIntegrity.decision,final_integrity:integrity.decision,stop_reason:reports.at(-1)?.comparison==='LATENCY_REVIEW_REQUIRED'?'performance_review_required':decision==='FAIL'?'quality_failure':'approved_budget_completed',reports,scope:'Bounded local monitoring with saved checkpoints; no unbounded background service.'};
 }finally{for(const worker of workers.values())worker.close();}
}
