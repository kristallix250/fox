// SPDX-License-Identifier: AGPL-3.0-or-later
// Owner-provided bounded plans: validated tools, candidates, deterministic checks, durable repair memory.
// Never executes arbitrary source or modifies FOX itself.
import {openIpc} from './ipc-client.mjs';
import {createRegistry} from './runtime.mjs';
import {mkdir,readFile,writeFile,rename,open,unlink} from 'node:fs/promises';
import {resolve,join} from 'node:path';import {createHash,randomUUID} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {check,obj,arr,str,choice,integer,number,stop} from './schema.mjs';
import {id} from './disciplines.mjs';
const domains=['gaming','marketing','technology','film','series'];
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const isPlain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safePath=x=>Array.isArray(x)&&x.length<=12&&x.every(k=>typeof k==='string'&&k.length>0&&k.length<=100&&!['__proto__','constructor','prototype'].includes(k)||Number.isSafeInteger(k)&&k>=0);
const own=(o,k)=>o!==null&&typeof o==='object'&&Object.hasOwn(o,k);
function readPath(root,path){let v=root;for(const k of path){if(!own(v,k))return undefined;v=v[k]}return v;}
function validatePlan(p){
 if(!isPlain(p)||Object.keys(p).some(k=>!['project','tasks','max_repairs'].includes(k)))throw Error('Invalid plan.');
 check(id,p.project);if(!Array.isArray(p.tasks)||p.tasks.length<1||p.tasks.length>100)throw Error('1-100 tasks required.');
 check(integer(0,5),p.max_repairs??3);const ids=new Set();
 for(const t of p.tasks){if(!isPlain(t)||Object.keys(t).some(k=>!['id','role','tool','candidates','assertions'].includes(k)))throw Error('Invalid task.');check(id,t.id);if(ids.has(t.id))throw Error('Duplicate task.');ids.add(t.id);if(!domains.includes(t.role))throw Error('Unknown domain.');
  const tool=createRegistry(t.role).list().find(x=>x.name===t.tool);if(!tool)throw Error('Unknown/forbidden tool '+t.tool);
  if(!Array.isArray(t.candidates)||t.candidates.length<1||t.candidates.length>6)throw Error('1-6 candidates required.');
  for(const args of t.candidates)check(tool.inputSchema,args);
  if(!Array.isArray(t.assertions)||!t.assertions.length||t.assertions.length>30)throw Error('Assertions required.');
  for(const a of t.assertions){if(!isPlain(a)||Object.keys(a).some(k=>!['path','op','expected'].includes(k))||!safePath(a.path)||!['eq','lte','gte','length_eq','exists'].includes(a.op))throw Error('Invalid assertion.');if(a.op==='exists'){if(Object.hasOwn(a,'expected'))throw Error('exists does not accept expected.');}else if(!Object.hasOwn(a,'expected')||(!['string','number','boolean'].includes(typeof a.expected)&&a.expected!==null))throw Error('Expected scalar required.');if(['lte','gte','length_eq'].includes(a.op)&&!Number.isFinite(a.expected))throw Error('Numeric expected required.');}
 }
 return p;
}
function evaluate(t,result){return t.assertions.map(a=>{const actual=readPath(result,a.path);let passed=false;switch(a.op){case'eq':passed=actual===a.expected;break;case'lte':passed=typeof actual==='number'&&Number.isFinite(actual)&&actual<=a.expected;break;case'gte':passed=typeof actual==='number'&&Number.isFinite(actual)&&actual>=a.expected;break;case'length_eq':passed=(Array.isArray(actual)||typeof actual==='string')&&actual.length===a.expected;break;case'exists':passed=actual!==undefined;break;}return {path:a.path,op:a.op,expected:a.expected??null,actual:typeof actual==='object'&&actual!==null?{type:Array.isArray(actual)?'array':'object',length:actual.length??null}:actual??null,passed};});}
async function atomic(path,val){const tmp=path+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(val,null,2)+'\n',{flag:'wx',mode:0o600});await rename(tmp,path);}
export async function runConfiguredPhase({plan,directory}){
 validatePlan(plan);const root=resolve(directory);await mkdir(root,{mode:0o700,recursive:true});const lockPath=join(root,'.configured.lock'),lock=await open(lockPath,'wx',0o600),runId=randomUUID(),dir=join(root,runId),memoryPath=join(root,'configured-memory.json');const workers=new Map();
 try{
  let memory;try{memory=JSON.parse(await readFile(memoryPath,'utf8'));if(memory.version!==1||!isPlain(memory.learned)||!Array.isArray(memory.history))throw Error('Invalid memory.');}catch(e){if(e.code!=='ENOENT')throw e;memory={version:1,learned:{},history:[]};}
  await mkdir(dir,{mode:0o700});const key=t=>digest(t);const state=plan.tasks.map(t=>{const old=memory.learned[key(t)]?.candidate;return {task:t,candidate:Number.isSafeInteger(old)&&old>=0&&old<t.candidates.length?old:0};});
  const sorted=[...state].sort((a,b)=>domains.indexOf(a.task.role)-domains.indexOf(b.task.role));await atomic(join(dir,'plan.json'),{plan,order:sorted.map(t=>t.task.id),policy:'all tasks execute before one end-of-phase exam'});
  for(const role of new Set(sorted.map(s=>s.task.role)))workers.set(role,openIpc(role,{timeout:10000}));
  const attempts=[];for(let i=0;i<=(plan.max_repairs??3);i++){
   const outputs=[];for(const s of sorted){const t=s.task,args=t.candidates[s.candidate];try{outputs.push({task:t.id,role:t.role,candidate:s.candidate,result:await workers.get(t.role).call(t.tool,args)});}catch(e){outputs.push({task:t.id,role:t.role,candidate:s.candidate,error:String(e.message).slice(0,300)});}}
   const checks=outputs.map(o=>{const t=sorted.find(s=>s.task.id===o.task).task;const assertions=o.error?[{passed:false,error:o.error}]:evaluate(t,o.result);return {task:o.task,passed:assertions.every(a=>a.passed),assertions};});
   const failed=checks.filter(c=>!c.passed).map(c=>c.task),result={attempt:i+1,outputs,exam:{decision:failed.length?'FAIL':'PASS',failed,checks}};attempts.push(result);await atomic(join(dir,'attempt-'+(i+1)+'.json'),result);
   if(!failed.length)break;
   let changed=false;for(const s of sorted)if(failed.includes(s.task.id)&&s.candidate+1<s.task.candidates.length){s.candidate++;changed=true;}if(!changed)break;
  }
  const last=attempts.at(-1),report={run_id:runId,project:plan.project,attempts,decision:last.exam.decision,mastery_claim:false,scope:'Only user-declared deterministic assertions; independent review and external benchmarks remain necessary.'};await atomic(join(dir,'final-report.json'),report);
  if(report.decision==='PASS')for(const s of sorted)memory.learned[key(s.task)]={candidate:s.candidate,evidence_run:runId,exam_hash:digest(last.exam)};
  memory.history.push({run_id:runId,decision:report.decision,attempts:attempts.length,report_hash:digest(report)});await atomic(memoryPath,memory);return report;
 }finally{for(const w of workers.values())w.close();await lock.close();await unlink(lockPath);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [planFile,directory]=process.argv.slice(2);if(!planFile||!directory){console.error('node src/configurable-learning.mjs PLAN.json WORKSPACE');process.exitCode=2;}
 else try{const bytes=await readFile(planFile);if(bytes.length>1000000)throw Error('Plan too large.');const r=await runConfiguredPhase({plan:JSON.parse(bytes.toString('utf8')),directory});console.log(JSON.stringify({run_id:r.run_id,decision:r.decision,attempts:r.attempts.map(a=>a.exam.decision),mastery_claim:false}));if(r.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
