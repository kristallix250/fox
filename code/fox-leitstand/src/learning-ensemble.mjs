// SPDX-License-Identifier: AGPL-3.0-or-later
// Independent providers propose; immutable local tool assertions decide. Verified strategy memory, not weight training.
import {validateAgentContract,assembleAgentProposal,examineAgentAssertions,proposeAgentCandidate} from './agent-learning.mjs';
import {learningPoolFromEnv} from './model-client.mjs';
import {openIpc} from './ipc-client.mjs';
import {mkdir,readFile,writeFile,rename,open,unlink,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const own=(x,k)=>x&&typeof x==='object'&&Object.hasOwn(x,k);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeError=()=> 'Provider, candidate or tool rejected the request.';
async function save(path,data){const tmp=path+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});await rename(tmp,path);}finally{await unlink(tmp).catch(()=>{});}}
async function sourceVersion(){const dir=fileURLToPath(new URL('.',import.meta.url)),names=(await readdir(dir)).filter(n=>n.endsWith('.mjs')).sort();const h=createHash('sha256');for(const n of names)h.update(n).update(await readFile(join(dir,n)));return h.digest('hex');}
async function parallel(items,limit,fn){const out=new Array(items.length);let next=0;await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{while(next<items.length){const i=next++;out[i]=await fn(items[i]);}}));return out;}
export async function runLearningEnsemble({contract,directory,clients,maxRequests,maxParallel,approved=false,promote=true}){
 if(approved!==true||!Array.isArray(clients)||clients.length<1||clients.length>5||clients.some(c=>typeof c?.identity!=='string'||!c.identity||c.identity.length>240||typeof c.json!=='function')||new Set(clients.map(c=>c.identity)).size!==clients.length||!Number.isSafeInteger(maxRequests)||maxRequests<0||maxRequests>200||!Number.isSafeInteger(maxParallel)||maxParallel<1||maxParallel>4)throw Error('Explicit, bounded multi-provider learning approval required.');
 if(Buffer.byteLength(JSON.stringify(contract))>256000)throw Error('Contract too large.');
 const states=validateAgentContract(contract);if(states.some(s=>/(?:_readiness_export|_final_exam|_benchmark_evolution)$/.test(s.task.tool)))throw Error('Owner-evidence tool prohibited.');
 const root=resolve(directory),id=randomUUID(),dir=join(root,id),memoryPath=join(root,'ensemble-memory.json'),version=await sourceVersion(),identities=clients.map(c=>c.identity);
 await mkdir(root,{mode:0o700,recursive:true});const lockPath=join(root,'.ensemble.lock'),lock=await open(lockPath,'wx',0o600),workers=new Map();
 let modelCalls=0,actualToolCalls=0;
 try{
  let memory;try{const data=await readFile(memoryPath);if(data.length>5000000)throw Error('Memory size exceeded.');memory=JSON.parse(data);if(memory.version!==1||!plain(memory.learned))throw Error('Invalid learning memory.');}catch(e){if(e.code!=='ENOENT')throw e;memory={version:1,learned:{}};}
  await mkdir(dir,{mode:0o700});await save(join(dir,'contract.json'),contract);
  for(const s of states){s.key=hash([version,s.key,identities]);s.candidates=[];const m=own(memory.learned,s.key)?memory.learned[s.key]:null;try{if(m&&identities.includes(m.provider)){const args=assembleAgentProposal(s,m.proposal);s.candidates.push({provider:m.provider,source:'verified-memory',proposal:m.proposal,args});}}catch{}}
  for(const role of new Set(states.map(s=>s.task.role)))workers.set(role,openIpc(role,{timeout:10000}));
  const attempts=[];let failed=new Set(states.filter(s=>!s.candidates.length).map(s=>s.task.id)),previous={};
  for(let phase=0;phase<=contract.max_repairs;phase++){
   const pending=states.filter(s=>failed.has(s.task.id));const jobs=pending.flatMap(s=>clients.map(c=>({s,c})));
   // Never silently omit a provider in a learning wave because of a depleted budget.
   if(jobs.length+modelCalls>maxRequests){for(const s of pending)s.candidates=[{provider:null,source:'budget',error:'Insufficient approved request budget for all providers.'}];}
   else{
    modelCalls+=jobs.length;
    const proposals=await parallel(jobs,maxParallel,async({s,c})=>{try{const proposal=await proposeAgentCandidate(s,c,previous[s.task.id]);const args=assembleAgentProposal(s,proposal);return {task:s.task.id,provider:c.identity,source:'provider',proposal,args};}catch{return {task:s.task.id,provider:c.identity,source:'provider',error:safeError()};}});
    for(const s of pending)s.candidates=proposals.filter(x=>x.task===s.task.id);
   }
   const rows=[];
   for(const s of states)for(const c of s.candidates){const row={task:s.task.id,provider:c.provider,source:c.source,proposal:c.proposal,args:c.args};if(c.error)row.error=c.error;else try{actualToolCalls++;row.result=await workers.get(s.task.role).call(s.task.tool,c.args);}catch{row.error=safeError();}rows.push(row);}
   // Once, after all candidate executions, examine the full phase.
   const checks=rows.map(r=>{const s=states.find(s=>s.task.id===r.task),assertions=r.error?[{passed:false,error:r.error}]:examineAgentAssertions(s.task.assertions,r.result);return {task:r.task,provider:r.provider,passed:assertions.every(a=>a.passed),assertions};});
   failed=new Set();const winners=[];
   for(const s of states){const idx=checks.findIndex(c=>c.task===s.task.id&&c.passed);if(idx<0)failed.add(s.task.id);else {const win=rows[idx];winners.push({task:s.task.id,provider:win.provider,source:win.source});s.candidates=[{provider:win.provider,source:win.source,proposal:win.proposal,args:win.args}];}}
   const result={phase:phase+1,rows,exam:{decision:failed.size?'FAIL':'PASS',failed:[...failed],checks,winners}};
   attempts.push(result);await save(join(dir,'phase-'+(phase+1)+'.json'),result);
   if(!failed.size||phase===contract.max_repairs||modelCalls>=maxRequests)break;
   // Send only task-local failed assertions and no secrets, full output or unrelated history.
   previous=Object.fromEntries([...failed].map(id=>[id,checks.filter(c=>c.task===id).map(c=>({provider:c.provider,assertions:c.assertions.map(a=>({path:a.path,op:a.op,expected:a.expected,passed:a.passed,actual:typeof a.actual==='number'||typeof a.actual==='boolean'?a.actual:undefined,error:a.error}))}))]));
  }
  const last=attempts.at(-1),report={run_id:id,project:contract.project,tool_source_hash:version,providers:identities,decision:last.exam.decision,model_calls:modelCalls,actual_tool_calls:actualToolCalls,attempts,mastery_claim:false,scope:'All approved providers propose for each unlearned or failed task. Passing candidates are independently replayed. First passing candidate in explicit profile order wins; not model-weight training.'};
  await save(join(dir,'final-report.json'),report);
  if(promote===true&&report.decision==='PASS'){for(const s of states){const c=s.candidates[0];memory.learned[s.key]={provider:c.provider,proposal:c.proposal,evidence_run:id,exam_hash:hash(last.exam)};}await save(memoryPath,memory);}
  return report;
 }finally{for(const w of workers.values())w.close();await lock.close();await unlink(lockPath);}
}
// Separate meta-causal gate: admit only a complete internally recorded passing phase.
export async function promoteEnsembleReport({contract,directory,report}){
 if(report?.decision!=='PASS'||typeof report.run_id!=='string'||!/^[0-9a-f-]{36}$/.test(report.run_id))throw Error('Only a passing recorded phase may be promoted.');
 const root=resolve(directory),version=await sourceVersion(),memoryPath=join(root,'ensemble-memory.json'),lockPath=join(root,'.ensemble.lock'),lock=await open(lockPath,'wx',0o600);
 try{
  const path=join(root,report.run_id,'final-report.json'),record=JSON.parse(await readFile(path,'utf8')),frozen=JSON.parse(await readFile(join(root,report.run_id,'contract.json'),'utf8'));
  if(hash(record)!==hash(report)||hash(frozen)!==hash(contract)||record.tool_source_hash!==version||record.decision!=='PASS'||!Array.isArray(record.providers))throw Error('Evidence or frozen contract changed.');
  const states=validateAgentContract(contract),last=record.attempts.at(-1),delta={};
  if(last.exam.decision!=='PASS')throw Error('Failed final exam.');
  for(const s of states){const winner=last.exam.winners.find(w=>w.task===s.task.id);const row=last.rows.find(r=>r.task===s.task.id&&r.provider===winner?.provider&&r.source===winner?.source&&!r.error);
   if(!row||!record.providers.includes(row.provider)||hash(assembleAgentProposal(s,row.proposal))!==hash(row.args)||!examineAgentAssertions(s.task.assertions,row.result).every(a=>a.passed))throw Error('Candidate evidence does not satisfy fixed examination.');
   const k=hash([version,s.key,record.providers]);delta[k]={provider:row.provider,proposal:row.proposal,evidence_run:record.run_id,exam_hash:hash(last.exam)};
  }
  let memory;try{const data=await readFile(memoryPath);if(data.length>5000000)throw Error('Memory size exceeded.');memory=JSON.parse(data);if(memory.version!==1||!plain(memory.learned))throw Error('Invalid learning memory.');}catch(e){if(e.code!=='ENOENT')throw e;memory={version:1,learned:{}};}
  Object.assign(memory.learned,delta);if(Buffer.byteLength(JSON.stringify(memory))>5000000)throw Error('Memory budget exceeded.');await save(memoryPath,memory);
  return {promoted:states.length,evidence_run:record.run_id,exam_hash:hash(last.exam)};
 }finally{await lock.close();await unlink(lockPath);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [file,directory]=process.argv.slice(2);if(!file||!directory)throw Error('Usage: npm run learn:ensemble -- CONTRACT.json WORKSPACE');const data=await readFile(file);if(data.length>256000)throw Error('Contract too large.');const r=await runLearningEnsemble({contract:JSON.parse(data),directory,...learningPoolFromEnv()});console.log(JSON.stringify({run_id:r.run_id,decision:r.decision,model_calls:r.model_calls,actual_tool_calls:r.actual_tool_calls,attempts:r.attempts.map(a=>a.exam.decision)}));if(r.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
