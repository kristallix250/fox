// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegistry} from '../src/runtime.mjs';
import {openIpc} from '../src/ipc-client.mjs';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm,copyFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {runStudio} from '../src/gaming-studio.mjs';
import {runSandbox} from '../src/gaming-sandbox.mjs';
const r=createRegistry('gaming'),call=(t,a={})=>r.call('gaming_'+t,a);
test('hierarchy, all 18 phases, unique roles and valid dependencies',()=>{
 const c=call('catalog');assert.equal(c.phases.length,18);assert.equal(c.roles.length,34);assert.equal(c.levels.length,7);
 const ids=new Set(c.roles.map(x=>x.id));assert.equal(ids.size,c.roles.length);
 for(const role of c.roles){let seen=new Set(),current=role;while(current?.reports_to){assert.ok(!seen.has(current.id));seen.add(current.id);assert.ok(ids.has(current.reports_to));current=c.roles.find(x=>x.id===current.reports_to)}}
 const done=new Set();for(const p of c.phases){assert.ok(ids.has(p.owner));assert.ok(p.depends_on.every(x=>done.has(x)));done.add(p.id);}
 assert.equal(call('role',{role:'tech'}).role.title,'Technical Director');
});
test('production plan / gates do not assert completion or release',()=>{
 const a=call('plan',{project:'P',genre:'Puzzle',platform:'web',engine:'web',core_loop:'solve',team_size:2});assert.equal(a.phases.length,18);assert.ok(a.phases.every(x=>x.state==='pending'));
 const p=a.phases[15],checks=p.acceptance.map(criterion=>({criterion,passed:true,evidence:'artifact'}));
 assert.equal(call('gate',{phase:p.id,completed:p.depends_on,checks,reviewer:'QA',owner_approved:false}).eligible_for_review,false);
 assert.equal(call('gate',{phase:p.id,completed:p.depends_on,checks,reviewer:'QA',owner_approved:true}).verified,false);
 assert.equal(call('competence',{role:'tech',proofs:[]}).proposed_level.id,'L0');
});
test('economy, probability and balance calculations',()=>{
 assert.equal(call('economy',{initial:10,turns:4,sources:[1],sinks:[4]}).first_shortfall_turn,4);
 assert.equal(call('probability',{probability:.5,attempts:2}).at_least_one,.75);
 assert.equal(call('balance',{hp:100,damage:10,armor:0,crit_chance:0,crit_multiplier:2,attacks_per_second:2}).continuous_ttk_seconds,5);
});
test('pathfinding and projectile calculations',()=>{
 const a={width:3,height:3,start:{x:0,y:0},goal:{x:2,y:2},blocked:[{x:1,y:0}]};assert.equal(call('pathfinding',a).cost,4);
 assert.equal(call('pathfinding',{...a,blocked:[{x:1,y:0},{x:0,y:1}]}).reachable,false);
 assert.throws(()=>call('pathfinding',{...a,goal:{x:5,y:5}}),/außerhalb/);
 assert.ok(Math.abs(call('physics',{speed:10,angle_degrees:45,gravity:10,start_height:0}).range_m-10)<1e-10);
});
test('profiling, memory, assets, audio, animation, networking',()=>{
 assert.equal(call('graphics_budget',{target_fps:60,samples:[{cpu_ms:5,gpu_ms:12,frame_ms:18}]}).over_budget,1);
 assert.equal(call('texture_memory',{width:4,height:4,layers:1,format:'bc1',mipmaps:true}).bytes,24);
 assert.equal(call('texture_memory',{width:2,height:2,layers:1,format:'rgba8',mipmaps:true}).bytes,20);
 assert.equal(call('asset_review',{triangle_budget:3,texture_budget_mib:1,assets:[{id:'a',triangles:2,texture_mib:.5,license:'original',rights_confirmed:false}]}).eligible_for_review,false);
 assert.equal(call('audio_memory',{seconds:1,sample_rate:48000,channels:2,bits_per_sample:'16'}).bytes,192000);
 assert.equal(call('animation_timing',{fps:60,clips:[{id:'a',frames:30,distance_m:2}]}).total_s,.5);
 assert.equal(call('net_budget',{players:10,tick_hz:20,bytes_per_update:10,recipients_per_player:5,rtt_ms:20}).egress_bytes_per_sec,10000);
});
test('QA matrix, critical bugs, retention and DAG',()=>{
 assert.equal(call('qa_matrix',{platforms:['a','b'],inputs:['mouse'],locales:['de','en'],scenarios:['x']}).total,4);
 assert.equal(call('bug_triage',{bugs:[{id:'x',severity:'critical',reproducible:true,frequency:1,status:'fixed'}]}).release_candidate,false);
 assert.equal(call('retention',{cohort_size:100,returned:50,day:7}).retention,.5);
 assert.throws(()=>call('retention',{cohort_size:1,returned:2,day:7}),/Kohorte/);
 assert.equal(call('schedule',{tasks:[{id:'A',role:'qa',days:2,depends_on:[]},{id:'B',role:'tech',days:3,depends_on:['A']}]}).critical_days,5);
 assert.throws(()=>call('schedule',{tasks:[{id:'A',role:'qa',days:2,depends_on:['A']}]}),/Zyklus/);
});
test('IPC gaming role executes tools and prevents cross-role calls',async()=>{
 const x=openIpc('gaming');try{assert.equal((await x.list()).tools.length,Object.keys(r.list()).length);assert.equal((await x.call('gaming_catalog',{})).phases.length,18);await assert.rejects(x.call('shell',{}),/nicht verfügbar/);await assert.rejects(x.call('fox_readiness_export',{}),/nicht verfügbar/);}finally{x.close()}
});
test('MCP real stdio negotiation and gaming tools',async()=>{
 const p=spawn(process.execPath,['src/entry.mjs','gaming','mcp'],{stdio:['pipe','pipe','pipe']});let out='';p.stdout.on('data',x=>out+=x);
 const req=[{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'fox-test',version:'1'}}},{jsonrpc:'2.0',method:'notifications/initialized'},{jsonrpc:'2.0',id:2,method:'tools/list'},{jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'gaming_probability',arguments:{probability:.5,attempts:2}}},{jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'gaming_probability',arguments:{probability:2,attempts:2}}}];
 p.stdin.end(req.map(x=>JSON.stringify(x)).join('\n')+'\n');const [code]=await once(p,'close');assert.equal(code,0);
 const rows=out.trim().split('\n').map(JSON.parse);assert.equal(rows[0].result.serverInfo.name,'gaming-local-tools');assert.equal(rows[1].result.tools.length,r.list().length);assert.equal(rows[2].result.structuredContent.at_least_one,.75);assert.equal(rows[3].result.isError,true);
});
test('studio: actual subprocess collaboration, generated game executed, no overwrite',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'fox-studio-'));t.after(()=>rm(tmp,{recursive:true,force:true}));const out=join(tmp,'new-project');
 const a={project:'Original',width:4,height:4,goal:{x:3,y:3},outDir:out};const result=await runStudio(a);assert.equal(result.released,false);assert.equal(result.design.shortest_path.cost,6);
 const run=spawnSync(process.execPath,['--test','game.test.mjs'],{cwd:out,encoding:'utf8'});assert.equal(run.status,0,run.stdout+run.stderr);assert.ok(JSON.parse(await readFile(join(out,'studio-report.json'),'utf8')).qa.total>=3);
 await assert.rejects(runStudio(a),/EEXIST/);
});
test('sandbox adapter fails closed without explicit approval and pinned image',async()=>{
 await assert.rejects(runSandbox({dir:'.',image:'node:latest'}),/Freigabe/);
 await assert.rejects(runSandbox({dir:'.',image:'node:latest',approved:true}),/Image-ID/);
});
test('Cloudflare Worker local contract: unauthorized, bounded and valid tools',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'fox-worker-'));t.after(()=>rm(tmp,{recursive:true,force:true}));for(const x of ['gaming.mjs','gaming-curriculum.mjs','schema.mjs','gaming-extra.mjs','disciplines.mjs','marketing-specialist.mjs','technology.mjs','film.mjs','series.mjs','specializations.mjs','mastery.mjs','deep-tools.mjs'])await copyFile('src/'+x,join(tmp,x));await copyFile('cloudflare/worker.mjs',join(tmp,'worker.mjs'));await copyFile('cloudflare/mcp-http.mjs',join(tmp,'mcp-http.mjs'));await copyFile('src/capability-bank.mjs',join(tmp,'capability-bank.mjs'));
 const w=(await import('file://'+join(tmp,'worker.mjs'))).default,env={FOX_GAMING_TOKEN:'x'.repeat(32)},headers={'Authorization':'Bearer '+env.FOX_GAMING_TOKEN,'Content-Type':'application/json'};
 assert.equal((await w.fetch(new Request('https://fox.test/health'),{})).status,200);
 assert.equal((await w.fetch(new Request('https://fox.test/tools'),env)).status,401);
 assert.equal((await w.fetch(new Request('https://fox.test/tools',{headers}),{})).status,401);
 assert.equal((await w.fetch(new Request('https://fox.test/tools',{headers}),env)).status,200);
 const post=(body)=>w.fetch(new Request('https://fox.test/run',{method:'POST',headers,body:JSON.stringify(body)}),env);
 assert.equal((await (await post({tool:'gaming_probability',args:{probability:.5,attempts:2}})).json()).result.at_least_one,.75);
 assert.equal((await post({tool:'shell',args:{}})).status,400);
 assert.equal((await post({tool:'gaming_catalog',args:{x:'z'.repeat(34000)}})).status,400);
});
