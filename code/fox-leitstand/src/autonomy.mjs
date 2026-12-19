// SPDX-License-Identifier: AGPL-3.0-or-later
// Independent improvement loop around the production chain; immutable exams, finite owner-approved budget.
import {runLearningEnsemble,promoteEnsembleReport} from './learning-ensemble.mjs';
import {TRANSCENDENCE_ID,compareCycles} from './transcendence.mjs';
import {SystemLedger} from './system-ledger.mjs';
import {validateAgentContract} from './agent-learning.mjs';
import {learningPoolFromEnv} from './model-client.mjs';
import {mkdir,readFile,writeFile,rename,open,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeId=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(s);
async function save(path,data){const tmp=path+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});await rename(tmp,path);}finally{await unlink(tmp).catch(()=>{});}}
export async function runAutonomousLearning({manifest,directory,clients,maxRequests,maxParallel,approved=false}){
 if(approved!==true||!plain(manifest)||Object.keys(manifest).some(k=>!['project','max_cycles','contracts'].includes(k))||!safeId(manifest.project)||!Number.isSafeInteger(manifest.max_cycles)||manifest.max_cycles<2||manifest.max_cycles>10||!Array.isArray(manifest.contracts)||manifest.contracts.length<1||manifest.contracts.length>10||Buffer.byteLength(JSON.stringify(manifest))>500000||!Number.isSafeInteger(maxRequests)||maxRequests<0||maxRequests>200)throw Error('Explicit bounded autonomous learning approval required.');
 for(const c of manifest.contracts)validateAgentContract(c);if(new Set(manifest.contracts.map(c=>c.project)).size!==manifest.contracts.length)throw Error('Duplicate contract projects.');
 const root=resolve(directory),id=randomUUID(),dir=join(root,id),version=hash(manifest);
 await mkdir(root,{mode:0o700,recursive:true});const lockPath=join(root,'.autonomy.lock'),lock=await open(lockPath,'wx',0o600);
 let remaining=maxRequests,previous=null,decision='FAIL',stop_reason='cycle_limit',baseline=null;const cycles=[];
 try{
  await mkdir(dir,{mode:0o700});await save(join(dir,'manifest.json'),manifest);
  for(let n=1;n<=manifest.max_cycles;n++){
   // Primary causal chain: approved contract -> provider candidates / learned strategy -> actual tool calls -> immutable final exam.
   const primary=[],staged=[];
   for(const c of manifest.contracts){
    const cdir=join(root,'learning',c.project);const result=await runLearningEnsemble({contract:c,directory:cdir,clients,maxRequests:remaining,maxParallel,approved:true,promote:false});staged.push({contract:c,directory:cdir,report:result});remaining-=result.model_calls;
    primary.push({project:c.project,run_id:result.run_id,contract_hash:hash(c),report_hash:hash(result),decision:result.decision,model_calls:result.model_calls,actual_tool_calls:result.actual_tool_calls,attempts:result.attempts.map(a=>a.exam.decision),winners:result.attempts.at(-1).exam.winners});
   }
   const allPassed=primary.every(p=>p.decision==='PASS'),cost=primary.reduce((s,p)=>s+p.model_calls,0),calls=primary.reduce((s,p)=>s+p.actual_tool_calls,0);
   if(baseline===null)baseline={model_calls:cost,actual_tool_calls:calls,passed:allPassed};
   // Secondary, separate causal chain: observe -> assess -> preserve/challenge -> feed verified strategy memory -> fresh regression.
   const promotions=[];if(allPassed)for(const candidate of staged)promotions.push(await promoteEnsembleReport(candidate));
   const regressed=Boolean(previous?.all_passed&&!allPassed),fewerModelCalls=previous?Math.max(0,previous.model_calls-cost):0;
   const verifiedReuse=Boolean(previous?.all_passed&&allPassed&&cost===0&&primary.every(p=>p.winners.every(w=>w.source==='verified-memory')));
   const improvement={chain:'FOX-METACAUSE',observed_evidence:primary.map(p=>({project:p.project,run_id:p.run_id,report_hash:p.report_hash,contract_hash:p.contract_hash})),quality_gate:allPassed?'PASS':'FAIL',promotions,regressed,model_requests_saved_vs_previous:fewerModelCalls,feedback:allPassed?'Verified strategies available for independent replay on the next cycle.':'Failed strategies are not promoted; retry fixed contracts within budget.',verified_memory_replay:verifiedReuse,allowed_actions:['learn approved candidates','retain passing strategies','replay frozen assertions'],forbidden_actions:['modify acceptance criteria','change FOX core','spend outside request budget','self-deploy']};
   const row={cycle:n,primary_chain:{name:'FOX-PRODUCTION',all_passed:allPassed,model_calls:cost,actual_tool_calls:calls,projects:primary},improvement_chain:improvement,remaining_requests:remaining};
   row.transcendence_observation=cycles.length?compareCycles(cycles.at(-1),row):{goal:TRANSCENDENCE_ID,comparison:'BASELINE_RECORDED',scope:'Fresh baseline; no progress claim yet.'};
   cycles.push(row);await save(join(dir,'cycle-'+n+'.json'),row);previous=row.primary_chain;
   if(verifiedReuse){decision='PASS';stop_reason='verified_regression_and_zero_model_reuse';break;}
   if(!allPassed&&remaining===0){stop_reason='request_budget_exhausted';break;}
  }
  const report={run_id:id,project:manifest.project,manifest_hash:version,goal:TRANSCENDENCE_ID,decision,stop_reason,max_requests:maxRequests,model_calls:maxRequests-remaining,actual_tool_calls:cycles.reduce((s,c)=>s+c.primary_chain.actual_tool_calls,0),cycles,scope:'Two interlocking causal chains; passing only requires the fixed tasks and fresh verified-memory regression. No model-weight update, open-ended self-modification, automatic spend or market superiority claim.'};
  await save(join(dir,'final-report.json'),report);if(process.env.FOX_SYSTEM_LEDGER){const ledger=new SystemLedger(process.env.FOX_SYSTEM_LEDGER),entry=await ledger.checkpoint({scope:'metacause',label:'FOX autonomous learning '+id,files:{'report.json':JSON.stringify(report,null,2)}});report.system_checkpoint=entry.hash;}return report;
 }finally{await lock.close();await unlink(lockPath);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [file,directory]=process.argv.slice(2);if(!file||!directory)throw Error('npm run learn:autonomous -- MANIFEST.json WORKSPACE');const data=await readFile(file);if(data.length>500000)throw Error('Manifest too large.');const report=await runAutonomousLearning({manifest:JSON.parse(data),directory,...learningPoolFromEnv()});console.log(JSON.stringify({run_id:report.run_id,decision:report.decision,stop_reason:report.stop_reason,model_calls:report.model_calls,actual_tool_calls:report.actual_tool_calls,cycles:report.cycles.length}));if(report.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
