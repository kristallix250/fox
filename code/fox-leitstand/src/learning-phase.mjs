// SPDX-License-Identifier: AGPL-3.0-or-later
// Explicit operator-run continual learning for bounded, reproducible benchmark recipes.
// Learns verified repair strategies, not LLM weights; no arbitrary code, network or self-modification.
import {openIpc} from './ipc-client.mjs';
import {mkdir,readFile,writeFile,rename,open,unlink} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
const order=['gaming','marketing','technology','film','series'];
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const isPlain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const strategyVersion='fox-learning-recipe-1';
const directions={right:[1,0],left:[-1,0],down:[0,1],up:[0,-1]};
const actionsFromPath=path=>path.slice(1).map((p,i)=>{const prev=path[i],pair=[p.x-prev.x,p.y-prev.y];return Object.keys(directions).find(a=>directions[a][0]===pair[0]&&directions[a][1]===pair[1]);});
function independentShortest(a){
 const wall=new Set(a.blocked.map(p=>p.x+':'+p.y)),start=a.start.x+':'+a.start.y,goal=a.goal.x+':'+a.goal.y,queue=[[a.start.x,a.start.y,0]],seen=new Set([start]);
 for(let i=0;i<queue.length;i++){const [x,y,d]=queue[i];if(x+':'+y===goal)return d;for(const [dx,dy] of Object.values(directions)){const nx=x+dx,ny=y+dy,k=nx+':'+ny;if(nx<0||ny<0||nx>=a.width||ny>=a.height||wall.has(k)||seen.has(k))continue;seen.add(k);queue.push([nx,ny,d+1]);}}return null;
}
// Independent evaluation is implemented separately from each repair tool.
const recipes={
 gaming:{
  specialty:'g_nav',objective:'Reach the destination with globally shortest walk; no invalid moves.',
  fixture:{width:5,height:5,start:{x:0,y:0},goal:{x:4,y:0},blocked:[{x:1,y:0},{x:1,y:1},{x:1,y:2}]},
  async execute(w,a,s){let actions;if(s==='repair'){const p=await w.call('gaming_pathfinding',a);if(!p.reachable)throw Error('No path.');actions=actionsFromPath(p.path);}else{actions=Array.from({length:Math.abs(a.goal.x-a.start.x)},()=>a.goal.x>=a.start.x?'right':'left').concat(Array.from({length:Math.abs(a.goal.y-a.start.y)},()=>a.goal.y>=a.start.y?'down':'up'));}
   return {actions,replay:await w.call('gaming_replay',{...a,actions})};
  },
  exam(a,r){const min=independentShortest(a);let p={...a.start},valid=true;const wall=new Set(a.blocked.map(p=>p.x+':'+p.y));for(const act of r.actions){const d=directions[act];if(!d){valid=false;break;}p={x:p.x+d[0],y:p.y+d[1]};if(p.x<0||p.y<0||p.x>=a.width||p.y>=a.height||wall.has(p.x+':'+p.y)){valid=false;break;}}return [{criterion:'Valid walk reaches goal',passed:valid&&p.x===a.goal.x&&p.y===a.goal.y&&r.replay.won},{criterion:'Shortest path independently confirmed by BFS',passed:min!==null&&r.actions.length===min,measured:r.actions.length,target:min}];}
 },
 marketing:{
  specialty:'m_budget',objective:'Allocate draft budget within per-channel limits and maximize declared positive marginal contribution.',
  fixture:{budget_cents:10000,channels:[{id:'a',max_cents:6000,contribution_per_cent:2},{id:'b',max_cents:6000,contribution_per_cent:1},{id:'c',max_cents:4000,contribution_per_cent:-1}]},
  async execute(w,a,s){if(s==='repair')return await w.call('marketing_budget_allocate',a);const each=Math.floor(a.budget_cents/a.channels.length);return {allocations:a.channels.map(c=>({id:c.id,cents:Math.min(each,c.max_cents),expected_contribution_cents:Math.min(each,c.max_cents)*c.contribution_per_cent})),published:false};},
  exam(a,r){const allocations=r.allocations??[],total=allocations.reduce((s,x)=>s+x.cents,0),valid=allocations.length===a.channels.length&&new Set(allocations.map(x=>x.id)).size===a.channels.length&&allocations.every(x=>{const c=a.channels.find(c=>c.id===x.id);return c&&Number.isSafeInteger(x.cents)&&x.cents>=0&&x.cents<=c.max_cents;});
   // Independent upper bound by integrating the sorted marginal steps, without trusting returned expected contribution.
   let remaining=a.budget_cents,upper=0;for(const c of [...a.channels].sort((x,y)=>y.contribution_per_cent-x.contribution_per_cent)){if(c.contribution_per_cent<=0)continue;const use=Math.min(remaining,c.max_cents);upper+=use*c.contribution_per_cent;remaining-=use;}
   const score=allocations.reduce((s,x)=>s+x.cents*(a.channels.find(c=>c.id===x.id)?.contribution_per_cent??0),0);
   return [{criterion:'Budget and capacity respected; no publication',passed:valid&&total<=a.budget_cents&&r.published===false},{criterion:'Matches theoretical upper bound for declared linear model',passed:Math.abs(score-upper)<1e-6,measured:score,target:upper}];}
 },
 technology:{
  specialty:'t_capacity',objective:'Provision capacity surviving a failure domain at the declared utilization.',
  fixture:{peak_rps:240,worker_rps:100,utilization:.5,domains:3,lost_domains:1},
  async execute(w,a,s){if(s==='repair')return await w.call('technology_failover_capacity',a);const workers_per_domain=Math.ceil(a.peak_rps/(a.worker_rps*a.domains));return {workers_per_domain,total_workers:workers_per_domain*a.domains};},
  exam(a,r){const w=r.workers_per_domain,surviving=w*(a.domains-a.lost_domains)*a.worker_rps*a.utilization;return [{criterion:'Survives declared domain loss at headroom',passed:Number.isSafeInteger(w)&&w>0&&surviving>=a.peak_rps,measured:surviving,target:a.peak_rps},{criterion:'Minimal equal-domain worker allocation',passed:w>0&&(w-1)*(a.domains-a.lost_domains)*a.worker_rps*a.utilization<a.peak_rps&&r.total_workers===w*a.domains}];}
 },
 film:{
  specialty:'f_schedule',objective:'Pack every scene once into coherent location/day groups, honoring setup and maximum duration.',
  fixture:{max_minutes:90,setup_minutes:15,scenes:[{id:'a',location:'house',cast:['hero'],props:[],minutes:50,day:'day',vfx:false},{id:'b',location:'house',cast:['hero'],props:[],minutes:40,day:'day',vfx:false},{id:'c',location:'yard',cast:['hero'],props:[],minutes:30,day:'night',vfx:false}]},
  async execute(w,a,s){if(s==='repair')return await w.call('film_schedule',a);return {days:[{day:1,group:'house:day',minutes:a.scenes.reduce((n,x)=>n+x.minutes,a.setup_minutes),scenes:a.scenes.map(x=>x.id)}]};},
  exam(a,r){const days=r.days??[],ids=days.flatMap(d=>d.scenes),expected=a.scenes.map(s=>s.id),complete=ids.length===expected.length&&new Set(ids).size===expected.length&&expected.every(id=>ids.includes(id));return [{criterion:'All scenes scheduled exactly once',passed:complete},{criterion:'Every day honors setup, location, day group and capacity',passed:days.length>0&&days.every(d=>{const scenes=d.scenes.map(id=>a.scenes.find(s=>s.id===id));return scenes.length>0&&scenes.every(x=>x&&x.location+':'+x.day===d.group)&&d.minutes===scenes.reduce((n,s)=>n+s.minutes,a.setup_minutes)&&d.minutes<=a.max_minutes})}];}
 },
 series:{
  specialty:'s_recap',objective:'Create a spoiler-safe ordered recap only from prior essential events.',
  fixture:{target_episode:3,maximum:2,events:[{episode:1,order:1,text:'A key was found.',essential:true},{episode:1,order:2,text:'A minor meal.',essential:false},{episode:2,order:1,text:'The door opened.',essential:true},{episode:3,order:1,text:'A new reveal.',essential:true}]},
  async execute(w,a,s){if(s==='repair')return await w.call('series_recap',a);const chosen=a.events.filter(e=>e.essential).slice(-a.maximum);return {episode:a.target_episode,recap:chosen.map(e=>e.text).join(' '),source_events:chosen.map(e=>({episode:e.episode,order:e.order}))};},
  exam(a,r){const refs=r.source_events??[],chosen=refs.map(x=>a.events.find(e=>e.episode===x.episode&&e.order===x.order)),valid=chosen.every(e=>e&&e.essential&&e.episode<a.target_episode);const expected=a.events.filter(e=>e.essential&&e.episode<a.target_episode).sort((x,y)=>x.episode-y.episode||x.order-y.order).slice(-a.maximum);
   return [{criterion:'All statements grounded in earlier essential events',passed:valid&&r.recap===chosen.map(e=>e?.text??'').join(' ')},{criterion:'Latest required recap events selected in order',passed:JSON.stringify(refs)===JSON.stringify(expected.map(e=>({episode:e.episode,order:e.order})))}];}
 }
};
async function writeAtomic(file,data){const tmp=file+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});await rename(tmp,file);}
async function readMemory(path){try{const x=JSON.parse(await readFile(path,'utf8'));if(x.version!==strategyVersion||!isPlain(x.strategies)||!Array.isArray(x.history))throw Error('Unknown memory version.');return x;}catch(e){if(e.code==='ENOENT')return {version:strategyVersion,strategies:{},history:[]};throw e;}}
export async function runLearningPhase({directory,max_repairs=2}){
 if(!Number.isSafeInteger(max_repairs)||max_repairs<0||max_repairs>5)throw Error('Repair limit 0–5.');
 const root=resolve(directory);await mkdir(root,{recursive:true,mode:0o700});const lockPath=join(root,'.phase.lock'),memoryPath=join(root,'learning-memory.json');const lock=await open(lockPath,'wx',0o600);
 const workers=new Map(),runId=randomUUID(),phaseDir=join(root,runId);let report;
 try{
  const memory=await readMemory(memoryPath);await mkdir(phaseDir,{mode:0o700});
  // Plan all five domains before executing any work. No pass/fail decision during execution.
  const plan=order.map(role=>({role,specialty:recipes[role].specialty,objective:recipes[role].objective,input:recipes[role].fixture,initial_strategy:memory.strategies[role]?.strategy==='repair'&&memory.strategies[role]?.version===strategyVersion?'repair':'baseline'}));
  await writeAtomic(join(phaseDir,'plan.json'),{run_id:runId,phase:'planned',synthetic_benchmark:true,plan,acceptance:'Every domain must pass the single end-of-phase exam. Any failure triggers correction and a full new exam.'});
  for(const role of order)workers.set(role,openIpc(role,{timeout:10000}));
  const strategy=Object.fromEntries(plan.map(p=>[p.role,p.initial_strategy])),attempts=[];
  for(let attempt=0;attempt<=max_repairs;attempt++){
   const outputs=[];for(const p of plan){try{const result=await recipes[p.role].execute(workers.get(p.role),p.input,strategy[p.role]);outputs.push({role:p.role,strategy:strategy[p.role],result});}catch(e){outputs.push({role:p.role,strategy:strategy[p.role],error:String(e.message).slice(0,300)});}}
   // One collective evaluation only after every domain has executed.
   const results=outputs.map(o=>{const p=plan.find(p=>p.role===o.role);let checks;if(o.error)checks=[{criterion:'Execution completed',passed:false,error:o.error}];else try{checks=recipes[o.role].exam(p.input,o.result);}catch(e){checks=[{criterion:'Exam interpretable',passed:false,error:String(e.message).slice(0,300)}];}
    return {role:o.role,checks,passed:checks.every(c=>c.passed===true)};
   });
   const failed=results.filter(x=>!x.passed).map(x=>x.role),exam={decision:failed.length?'FAIL':'PASS',failed,results};
   const record={attempt:attempt+1,outputs,exam,output_hash:digest(outputs),exam_hash:digest(exam)};attempts.push(record);
   await writeAtomic(join(phaseDir,'attempt-'+(attempt+1)+'.json'),record);
   if(!failed.length)break;
   // Correct only failed areas through known safe, finite tool recipes. No arbitrary self-edits.
   for(const role of failed)strategy[role]='repair';
  }
  const last=attempts.at(-1),passed=last.exam.decision==='PASS';report={run_id:runId,synthetic_benchmark:true,plan,attempts,decision:last.exam.decision,corrections:attempts.slice(0,-1).flatMap(a=>a.exam.failed.map(role=>({role,action:'Use bounded repair recipe and re-examine all domains',after_attempt:a.attempt}))),released:false,mastery_claim:false,limitations:'Five specific synthetic benchmark recipes; not training model weights or proving full field mastery.'};
  await writeAtomic(join(phaseDir,'final-report.json'),report);
  if(passed){for(const o of last.outputs){if(o.strategy==='repair')memory.strategies[o.role]={strategy:'repair',version:strategyVersion,evidence_run:runId,exam_hash:last.exam_hash};}}
  memory.history.push({run_id:runId,decision:report.decision,attempts:attempts.length,report_hash:digest(report)});await writeAtomic(memoryPath,memory);
  return report;
 }finally{for(const w of workers.values())w.close();await lock.close();await unlink(lockPath);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dir=process.argv[2];if(!dir){console.error('node src/learning-phase.mjs /path/to/learning-workspace');process.exitCode=2;}
 else try{const r=await runLearningPhase({directory:dir});console.log(JSON.stringify({run_id:r.run_id,decision:r.decision,attempts:r.attempts.map(a=>({attempt:a.attempt,decision:a.exam.decision,failed:a.exam.failed})),corrections:r.corrections,report:join(resolve(dir),r.run_id,'final-report.json'),mastery_claim:false},null,2));if(r.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
