// SPDX-License-Identifier: AGPL-3.0-or-later
// Operator-approved, finite, streaming batch multipliers. Actual IPC execution and end-of-phase evidence.
import {createRegistry} from './runtime.mjs';import {openIpc} from './ipc-client.mjs';import {check} from './schema.mjs';import {multiplierPlan,baseRoles} from './capability-bank.mjs';
import {mkdir,open,readFile,writeFile} from 'node:fs/promises';import {createReadStream} from 'node:fs';import {createInterface} from 'node:readline';
import {join,resolve} from 'node:path';import {createHash,randomUUID} from 'node:crypto';import {fileURLToPath} from 'node:url';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),fields=(x,keys)=>plain(x)&&Object.keys(x).every(k=>keys.includes(k));
const own=(x,k)=>x!==null&&typeof x==='object'&&Object.hasOwn(x,k),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const identifier=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(s);
const safePath=x=>Array.isArray(x)&&x.length<=12&&x.every(k=>typeof k==='string'&&k.length<=100&&!['__proto__','constructor','prototype'].includes(k)||Number.isSafeInteger(k)&&k>=0);
const scalar=x=>x===null||typeof x==='boolean'||typeof x==='string'||typeof x==='number'&&Number.isFinite(x);
const MAX_EVIDENCE_BYTES=96*1024*1024,MAX_ITEM_BYTES=8192;
const save=(dir,name,x)=>writeFile(join(dir,name),JSON.stringify(x,null,2)+'\n',{flag:'wx',mode:0o600});
function validate(contract){
 if(!fields(contract,['project','stage','approved_limit','concurrency','max_repairs','tasks'])||!identifier(contract.project)||!Array.isArray(contract.tasks)||contract.tasks.length<1||contract.tasks.length>10000||!Number.isSafeInteger(contract.max_repairs)||contract.max_repairs<0||contract.max_repairs>2||Buffer.byteLength(JSON.stringify(contract))>12000000)throw Error('Invalid batch contract.');
 const plan=multiplierPlan({stage:contract.stage,approved_limit:contract.approved_limit,concurrency:contract.concurrency,max_repairs:contract.max_repairs,items:contract.tasks.length,tools_per_item:1});if(!plan.admitted)throw Error('Worst-case number of calls exceeds approved multiplier budget.');
 const ids=new Set(),schemas=new Map();const states=contract.tasks.map(t=>{
  if(!fields(t,['id','role','tool','candidates','assertions'])||!identifier(t.id)||ids.has(t.id)||!baseRoles.includes(t.role)||!Array.isArray(t.candidates)||t.candidates.length<1||t.candidates.length>3||!Array.isArray(t.assertions)||!t.assertions.length||t.assertions.length>16)throw Error('Invalid batch task.');ids.add(t.id);
  const k=t.role+':'+t.tool;let schema=schemas.get(k);if(!schema){schema=createRegistry(t.role).list().find(x=>x.name===t.tool)?.inputSchema;if(!schema||/(?:_final_exam|_readiness_export|_benchmark_evolution)$/.test(t.tool))throw Error('Tool not approved for batch execution.');schemas.set(k,schema);}
  for(const a of t.candidates){if(Buffer.byteLength(JSON.stringify(a))>16000)throw Error('Candidate too large.');check(schema,a);}
  for(const a of t.assertions){if(!fields(a,['path','op','expected'])||!safePath(a.path)||!['eq','lte','gte','length_eq','exists'].includes(a.op)||a.op==='exists'&&own(a,'expected')||a.op!=='exists'&&(!own(a,'expected')||!scalar(a.expected)))throw Error('Invalid acceptance assertion.');}
  return {task:t,index:0};
 });
 return {plan,states};
}
function assertions(t,result){return t.assertions.map(a=>{let v=result;for(const k of a.path)v=own(v,k)?v[k]:undefined;const passed=a.op==='eq'?v===a.expected:a.op==='exists'?v!==undefined:a.op==='lte'?typeof v==='number'&&typeof a.expected==='number'&&v<=a.expected:a.op==='gte'?typeof v==='number'&&typeof a.expected==='number'&&v>=a.expected:(Array.isArray(v)||typeof v==='string')&&v.length===a.expected;return {path:a.path,op:a.op,expected:a.expected??null,actual:scalar(v)?v:v===undefined?null:{type:Array.isArray(v)?'array':'object',length:v.length??null},passed};});}
async function exam(path,states){
 const by=new Map(states.map(s=>[s.task.id,s.task])),seen=new Set(),failed=[],digest=createHash('sha256');let count=0,passed=0;
 const rl=createInterface({input:createReadStream(path),crlfDelay:Infinity});
 for await(const line of rl){if(!line)continue;digest.update(line+'\n');const row=JSON.parse(line),t=by.get(row.task);if(!t||seen.has(row.task))throw Error('Invalid evidence rows.');seen.add(row.task);count++;const checks=row.error?[{passed:false,error:row.error}]:assertions(t,row.result);if(checks.every(c=>c.passed))passed++;else failed.push({task:t.id,checks});}
 if(count!==states.length)throw Error('Incomplete phase output.');
 return {decision:failed.length?'FAIL':'PASS',count,passed,failed,evidence_sha256:digest.digest('hex')};
}
export async function runBankBatch({contract,directory,approved=false}){
 if(approved!==true)throw Error('Explicit operator approval required.');
 const {plan,states}=validate(contract),root=join(resolve(directory),'bank-'+randomUUID());await mkdir(root,{mode:0o700,recursive:true});await save(root,'plan.json',{contract,plan,exam_policy:'All items execute before combined end-of-phase examination; full replay after approved repairs.'});
 const workers=new Map(),reports=[];let calls=0,totalBytes=0;
 try{
  for(const role of new Set(states.map(s=>s.task.role)))workers.set(role,openIpc(role,{timeout:10000}));
  for(let phase=0;phase<=contract.max_repairs;phase++){
   const path=join(root,'evidence-'+(phase+1)+'.jsonl'),out=await open(path,'wx',0o600);
   try{
    for(let i=0;i<states.length;i+=plan.concurrency){
     const rows=await Promise.all(states.slice(i,i+plan.concurrency).map(async s=>{
      const t=s.task,args=t.candidates[s.index],row={task:t.id,role:t.role,tool:t.tool,candidate:s.index,input_sha256:hash(args)};
      try{calls++;const result=await workers.get(t.role).call(t.tool,args);if(Buffer.byteLength(JSON.stringify(result))>MAX_ITEM_BYTES)throw Error('Result exceeds batch item evidence limit.');row.result=result;row.result_sha256=hash(result);}catch(e){row.error=String(e.message).slice(0,200);}return row;
     }));
     const lines=rows.map(r=>JSON.stringify(r)+'\n').join('');totalBytes+=Buffer.byteLength(lines);if(totalBytes>MAX_EVIDENCE_BYTES)throw Error('Evidence budget exhausted; no acceptance.');await out.writeFile(lines);
    }
   }finally{await out.close();}
   const result=await exam(path,states);reports.push({phase:phase+1,...result});await save(root,'exam-'+(phase+1)+'.json',result);if(result.decision==='PASS'||phase===contract.max_repairs)break;
   const bad=new Set(result.failed.map(x=>x.task));let changed=false;for(const s of states)if(bad.has(s.task.id)&&s.index+1<s.task.candidates.length){s.index++;changed=true;}if(!changed)break;
  }
  const last=reports.at(-1),report={project:contract.project,stage:contract.stage,decision:last.decision,actual_tool_calls:calls,approved_limit:plan.approved_limit,items:states.length,attempts:reports,mastery_claim:false,scope:'Actual bounded local tool calls and declared assertions. Count is not an intelligence or performance multiplier.'};await save(root,'final-report.json',report);return {directory:root,...report};
 }finally{for(const w of workers.values())w.close();}
}
export function makeBankBenchmark(count=100){
 if(![100,1000,10000].includes(count))throw Error('Use 100, 1000 or 10000.');
 const eq=(path,expected)=>({path,op:'eq',expected}),tasks=Array.from({length:count},(_,i)=>{
  let role,tool,args,assertions;const variant=i%17+1;
  switch(i%5){
   case 0:role='gaming';tool='gaming_replay';args={width:3,height:3,start:{x:0,y:0},goal:{x:2,y:0},blocked:[{x:1,y:0}],actions:['down','right','right','up']};assertions=[eq(['won'],true),eq(['moves'],4)];break;
   case 1:role='marketing';tool='marketing_frequency';args={impressions:variant*300,reach:variant*100,spend_cents:variant*900};assertions=[eq(['frequency'],3),eq(['cpm_cents'],3000)];break;
   case 2:role='technology';tool='technology_failover_capacity';args={peak_rps:variant*200,worker_rps:100,utilization:.5,domains:3,lost_domains:1};assertions=[eq(['workers_per_domain'],variant*2),eq(['surviving_capacity'],variant*200)];break;
   case 3:role='film';tool='film_shot_timeline';args={fps:'24',shots:[{id:'one',scene:'open',size:'wide',frames:variant*24},{id:'two',scene:'open',size:'close',frames:24}]};assertions=[eq(['total_frames'],(variant+1)*24),eq(['seconds'],variant+1)];break;
   default:role='series';tool='series_knowledge_continuity';args={initial:[{character:'scout',facts:[]}],events:[{episode:variant,order:1,character:'scout',uses:[],learns:['fact']},{episode:variant+1,order:1,character:'scout',uses:['fact'],learns:[]}]};assertions=[eq(['consistent'],true),{path:['issues'],op:'length_eq',expected:0}];
  }
  return {id:'item-'+i,role,tool,candidates:[args],assertions};
 });
 return {project:'FOX-Bank-Benchmark',stage:String(count),approved_limit:count,concurrency:8,max_repairs:0,tasks};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [input,directory,flag]=process.argv.slice(2);if(!input||!directory||flag!=='--approved')throw Error('node src/bank-batch.mjs CONTRACT.json|benchmark:100|benchmark:1000|benchmark:10000 DIRECTORY --approved');const bytes=input.startsWith('benchmark:')?null:await readFile(input);if(bytes?.length>12000000)throw Error('Contract too large.');const contract=bytes?JSON.parse(bytes.toString('utf8')):makeBankBenchmark(Number(input.split(':')[1])),r=await runBankBatch({contract,directory,approved:true});console.log(JSON.stringify({directory:r.directory,decision:r.decision,actual_tool_calls:r.actual_tool_calls,approved_limit:r.approved_limit,attempts:r.attempts.map(a=>({decision:a.decision,count:a.count,passed:a.passed}))},null,2));if(r.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
