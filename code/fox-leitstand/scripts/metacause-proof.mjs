// SPDX-License-Identifier: AGPL-3.0-or-later
// Reproducible five-domain acceptance fixture. No live model or external spend.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {runAutonomousLearning} from '../src/autonomy.mjs';
import {openIpc} from '../src/ipc-client.mjs';
import {createRegistry} from '../src/runtime.mjs';
const root=resolve(process.argv[2]??'.test-tmp/metacause-proof-'+Date.now());await mkdir(root,{recursive:true,mode:0o700});
const manifest=JSON.parse(await readFile(new URL('../example-autonomy-manifest.json',import.meta.url)));
const version=JSON.parse(await readFile(new URL('../package.json',import.meta.url))).version;
const wrong={gaming_replay:{actions:['right','right']},marketing_frequency:{impressions:1000},technology_failover_capacity:{domains:1},film_render_budget:{workers:1},series_recap:{maximum:1}};
const right={gaming_replay:{actions:['down','right','right','up']},marketing_frequency:{impressions:3000},technology_failover_capacity:{domains:3},film_render_budget:{workers:4},series_recap:{maximum:2}};
const clients=[{identity:'scripted-fixture-alpha',async json(_s,d){return wrong[d.tool];}},{identity:'scripted-fixture-beta',async json(_s,d){return d.previous?right[d.tool]:wrong[d.tool];}}];
const result=await runAutonomousLearning({manifest,directory:join(root,'autonomy'),clients,maxRequests:20,maxParallel:2,approved:true});
const w=openIpc('bank',{timeout:10000});
try{
 const graph=await w.call('fox_competence_inventory',{}),command={command:':route '+JSON.stringify(manifest.contracts[0].tasks[0].fixed)};
 const times=[],samples=[];for(let i=0;i<20;i++){const start=performance.now(),r=await w.call('fox_command_run',command);times.push(performance.now()-start);samples.push({decision:r.decision,actual_tool_calls:r.actual_tool_calls,model_calls:r.model_calls});}
 const sorted=times.slice(1).sort((a,b)=>a-b),strategy=await w.call('fox_strategy_engine',{contract_json:JSON.stringify(JSON.parse(await readFile(new URL('../example-strategy-contract.json',import.meta.url))))});
 const goal=await w.call('fox_transcendence_goal',{}),frontier=await w.call('fox_transcendence_frontier',{domain:'all',limit:30});
 const acceptance={version,transcendence:{goal:goal.id,axes:goal.target_axes.length,project_signature:goal.project_signature,license:goal.license,frontier},decision:result.decision==='PASS'&&samples.every(s=>s.decision==='PASS')&&strategy.decision==='PASS'?'PASS':'FAIL',complete_graph:graph,registered_bank_tools:createRegistry('bank').list().map(x=>x.name),command:{runs:samples.length,actual_tool_calls:samples.reduce((n,r)=>n+r.actual_tool_calls,0),model_calls:0,first_roundtrip_ms:Math.round(times[0]*1000)/1000,warm_roundtrip_median_ms:Math.round(sorted[Math.floor(sorted.length/2)]*1000)/1000,all_passed:samples.every(s=>s.decision==='PASS'),benchmark_scope:'Local synthetic 3×3 route, warm IPC; not a market or general latency claim.'},strategy,autonomy:result,provider_test:'Two scripted fixture providers, actual IPC specialist tools. No live external inference, no financial claims.'};
 await writeFile(join(root,'acceptance.json'),JSON.stringify(acceptance,null,2)+'\n',{mode:0o600});console.log(JSON.stringify({decision:acceptance.decision,graph,command:acceptance.command,strategy:strategy.recommendation,autonomy:{decision:result.decision,cycles:result.cycles.length,model_calls:result.model_calls,actual_tool_calls:result.actual_tool_calls,phase_decisions:result.cycles.map(c=>c.primary_chain.projects.map(p=>p.attempts))},transcendence:result.cycles.map(c=>c.transcendence_observation),file:join(root,'acceptance.json')},null,2));if(acceptance.decision!=='PASS')process.exitCode=1;
}finally{w.close();}
