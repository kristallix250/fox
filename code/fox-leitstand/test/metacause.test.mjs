import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createRegistry} from '../src/runtime.mjs';
import {openIpc} from '../src/ipc-client.mjs';
import {runLearningEnsemble,promoteEnsembleReport} from '../src/learning-ensemble.mjs';
import {runAutonomousLearning} from '../src/autonomy.mjs';
import {learningPoolFromEnv} from '../src/model-client.mjs';
import {startLeitstand} from '../src/leitstand.mjs';
const route={width:3,height:3,start:{x:0,y:0},goal:{x:2,y:0},blocked:[{x:1,y:0}]};
const contract={project:'route-test',max_repairs:1,tasks:[{id:'route',role:'gaming',tool:'gaming_replay',objective:'Find a legal shortest route.',fixed:route,mutable:['actions'],assertions:[{path:['won'],op:'eq',expected:true},{path:['moves'],op:'eq',expected:4}]}]};
const good={actions:['down','right','right','up']},bad={actions:['right','right']};
async function dir(t){const d=await mkdtemp(join(tmpdir(),'fox-meta-'));t.after(()=>rm(d,{recursive:true,force:true}));return d;}
test('Integrated graph represents actual tools, ordered requirements and unassessed methods',()=>{
 const b=createRegistry('bank'),i=b.call('fox_competence_inventory',{});assert.equal(i.counts.competence,178);assert.equal(i.counts.method,1078);assert.equal(i.counts.criterion,500);assert.equal(i.counts.tool,168);assert.equal(i.mastery_claim,false);
 const p=b.call('fox_competence_path',{from:'t_test',to:'g_qa'});assert.equal(p.found,true);assert.equal(p.path[1].via.relation,'prerequisite');
 const e=b.call('fox_competence_exam_chain',{id:'g_release'});assert.equal(e.decision,'UNASSESSED');assert.equal(e.sequence.at(-1).id,'g_release');assert.ok(e.sequence.find(x=>x.id==='t_test'));assert.ok(e.sequence.every(x=>x.criteria.every(c=>c.status==='UNASSESSED')));
});
test('Direct IPC short command executes shortest path then replay; no model; blocked route fails',async()=>{
 const w=openIpc('bank');try{
 const r=await w.call('fox_command_run',{command:':route '+JSON.stringify(route)});assert.equal(r.decision,'PASS');assert.equal(r.actual_tool_calls,2);assert.equal(r.model_calls,0);assert.equal(r.replay.won,true);assert.equal(r.replay.moves,4);
 const f=await w.call('fox_command_run',{command:':route '+JSON.stringify({...route,blocked:[{x:1,y:0},{x:0,y:1}]})});assert.equal(f.decision,'FAIL');
 await assert.rejects(w.call('fox_command_run',{command:':shell {}'}));
 }finally{w.close();}
});
test('Render timeline flows into render budget, generic reference chain validates and prevents owner-only tools',()=>{
 const b=createRegistry('bank');
 const r=b.call('fox_command_run',{command:':render '+JSON.stringify({fps:'24',shots:[{id:'shot1',scene:'scene1',size:'wide',frames:24}],seconds_per_frame:2,workers:2,efficiency:1})});assert.equal(r.decision,'PASS');assert.equal(r.actual_tool_calls,2);assert.equal(r.outputs[0].output.total_frames,24);assert.equal(r.outputs[1].output.estimated_wall_hours,24/3600);
 assert.throws(()=>b.call('fox_command_run',{command:':chain '+JSON.stringify({steps:[{id:'bad',role:'gaming',tool:'gaming_final_exam',args:{},checks:[{path:['decision'],op:'exists'}]}]})}));
 const broken=b.call('fox_command_run',{command:':chain '+JSON.stringify({steps:[{id:'bad',role:'marketing',tool:'marketing_frequency',args:{impressions:{$ref:['missing','value']},reach:1000,spend_cents:8000},checks:[{path:['frequency'],op:'eq',expected:3}]}]})});assert.equal(broken.decision,'FAIL');assert.equal(broken.actual_tool_calls,0);
});
test('Independent strategy ranks only verified variants by measured tool values and exposes Pareto alternatives',async()=>{
 const spec=JSON.parse(await readFile(new URL('../example-strategy-contract.json',import.meta.url)));const b=createRegistry('bank'),r=b.call('fox_strategy_engine',{contract_json:JSON.stringify(spec)});
 assert.equal(r.decision,'PASS');assert.deepEqual(r.pareto,['3-domains','4-domains']);assert.equal(r.recommendation,'4-domains');assert.equal(r.actual_tool_calls,3);assert.equal(r.model_calls,0);
 const strict=structuredClone(spec);strict.steps[0].checks[0].expected=2000;const fail=b.call('fox_strategy_engine',{contract_json:JSON.stringify(strict)});assert.equal(fail.decision,'FAIL');assert.equal(fail.recommendation,null);
});
test('Two explicit scripted providers both propose; failed phase is repaired, whole phase reexamined, verified memory reuses without any inference',async t=>{
 const d=await dir(t);let n=0;const clients=[{identity:'fixture-a',async json(){n++;return bad;}},{identity:'fixture-b',async json(_s,data){n++;return data.previous?good:bad;}}];
 const opts={contract,directory:d,clients,maxRequests:4,maxParallel:2,approved:true};const r=await runLearningEnsemble(opts);assert.deepEqual(r.attempts.map(a=>a.exam.decision),['FAIL','PASS']);assert.equal(n,4);assert.equal(r.actual_tool_calls,4);
 const replay=await runLearningEnsemble({...opts,maxRequests:0});assert.equal(replay.decision,'PASS');assert.equal(replay.model_calls,0);assert.equal(replay.actual_tool_calls,1);assert.equal(n,4);
});
test('Separate promotion gate rejects tampered report then admits verified strategy and checks fresh replay',async t=>{
 const d=await dir(t),clients=[{identity:'fixture',async json(){return good;}}];const opts={contract,directory:d,clients,maxRequests:1,maxParallel:1,approved:true,promote:false};
 const result=await runLearningEnsemble(opts);assert.equal(result.decision,'PASS');await assert.rejects(readFile(join(d,'ensemble-memory.json')),e=>e.code==='ENOENT');
 await assert.rejects(promoteEnsembleReport({contract,directory:d,report:{...result,model_calls:99}}),/changed/);
 const p=await promoteEnsembleReport({contract,directory:d,report:result});assert.equal(p.promoted,1);
 const replay=await runLearningEnsemble({...opts,maxRequests:0});assert.equal(replay.decision,'PASS');assert.equal(replay.model_calls,0);
});
test('Independent causal chains interlock: full primary phase -> gate promotes -> fresh zero-model regression',async t=>{
 const d=await dir(t);let n=0;const clients=[{identity:'fixture-a',async json(){n++;return bad;}},{identity:'fixture-b',async json(_s,data){n++;return data.previous?good:bad;}}];
 const manifest={project:'metacause',max_cycles:3,contracts:[contract]};
 const r=await runAutonomousLearning({manifest,directory:d,clients,maxRequests:4,maxParallel:2,approved:true});assert.equal(r.decision,'PASS');assert.equal(r.cycles.length,2);assert.deepEqual(r.cycles[0].primary_chain.projects[0].attempts,['FAIL','PASS']);assert.equal(r.cycles[0].improvement_chain.promotions[0].promoted,1);assert.equal(r.cycles[1].improvement_chain.verified_memory_replay,true);assert.equal(r.goal,'FOX-TRANSCENDENCE');assert.equal(r.cycles[0].transcendence_observation.comparison,'BASELINE_RECORDED');assert.equal(r.cycles[1].transcendence_observation.comparison,'OBSERVED_PROGRESS');assert.equal(r.model_calls,4);assert.equal(r.actual_tool_calls,5);assert.equal(n,4);
 const budget=await runAutonomousLearning({manifest,directory:join(d,'budget'),clients,maxRequests:0,maxParallel:2,approved:true});assert.equal(budget.decision,'FAIL');assert.equal(budget.stop_reason,'request_budget_exhausted');assert.equal(budget.model_calls,0);
});
test('Parallel provider profile needs explicit approval and all named keys, never scans environment',async t=>{
 const d=await dir(t),p=join(d,'profile.json');
 const providers=[{provider:'groq',model:'test-groq',token_env:'TEST_GROQ'},{provider:'gemini',model:'test-gemini',token_env:'TEST_GEMINI'}],profile={providers,max_requests:4,max_parallel:2,allow_parallel_learning:true};
 await writeFile(p,JSON.stringify(profile));assert.throws(()=>learningPoolFromEnv({FOX_LEARNING_PROFILE:p,TEST_GROQ:'fixture'}),/token/);
 const pool=learningPoolFromEnv({FOX_LEARNING_PROFILE:p,TEST_GROQ:'fixture1',TEST_GEMINI:'fixture2'});assert.equal(pool.clients.length,2);
 await writeFile(p,JSON.stringify({...profile,allow_parallel_learning:false}));assert.throws(()=>learningPoolFromEnv({FOX_LEARNING_PROFILE:p,TEST_GROQ:'fixture1',TEST_GEMINI:'fixture2'}),/approval/);
});
test('Local chat routes explicit checked command without any configured model',async t=>{
 const app=await startLeitstand(0,{model:null});t.after(app.close);const r=await fetch(app.url+'/api/chat',{method:'POST',headers:{origin:app.url,'content-type':'application/json'},body:JSON.stringify({role:'bank',messages:[{role:'user',text:':route '+JSON.stringify(route)}]})});assert.equal(r.status,200);const data=await r.json();assert.equal(data.model,null);assert.equal(data.evidence[0].result.decision,'PASS');
});
