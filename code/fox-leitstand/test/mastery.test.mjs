// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';import assert from 'node:assert/strict';
import {createRegistry} from '../src/runtime.mjs';import {specializations} from '../src/specializations.mjs';
import {runLearningPhase} from '../src/learning-phase.mjs';import {runConfiguredPhase} from '../src/configurable-learning.mjs';
import {mkdtemp,readFile,rm,copyFile} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {openIpc} from '../src/ipc-client.mjs';
const domains=['gaming','marketing','technology','film','series'];
const allTools=new Set(['fox',...domains].flatMap(d=>createRegistry(d).list().map(t=>t.name)));
const call=(domain,name,args)=>createRegistry(domain).call(domain+'_'+name,args);
for(const domain of domains)test(domain+' granular specialties, parent links, practice and evidence coverage',()=>{
 const rows=specializations[domain],c=call(domain,'catalog',{}),ids=new Set(c.roles.map(r=>r.id));
 assert.ok(rows.length>=19);assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 for(const s of rows){assert.ok(ids.has(s.parent),s.id+' invalid parent '+s.parent);assert.ok(s.methods.length>=4,s.id);assert.ok(s.acceptance.length>=2,s.id);assert.ok(s.practice_artifact);if(s.tool)assert.ok(allTools.has(s.tool),s.id+' missing '+s.tool);}
 const first=call(domain,'specializations',{limit:5});assert.equal(first.total,rows.length);assert.equal(first.items.length,5);assert.equal(first.next_offset,5);
 const s=call(domain,'specialty',{specialty:rows[0].id});assert.equal(s.method_requirements.length,s.methods.length);
 const p=call(domain,'practice_plan',{specialty:s.id,objective:'Practice',constraints:[]});assert.equal(p.sequence.filter(x=>x.phase==='final_exam').length,1);assert.equal(p.sequence[1].tasks.length,s.methods.length);
 const checks=s.acceptance.map(criterion=>({criterion,passed:true,artifact:'artifact'}));
 const e=call(domain,'final_exam',{specialty:s.id,criteria:checks,method_evidence:[],reviewer:'QA',owner_approved:true});assert.equal(e.decision,'fail');assert.equal(e.method_checks.length,s.methods.length);
 const ok=call(domain,'final_exam',{specialty:s.id,criteria:checks,method_evidence:s.method_requirements.map(m=>({method_id:m.id,passed:true,artifact:'artifact'})),reviewer:'QA',owner_approved:true});assert.equal(ok.decision,'eligible_for_independent_review');assert.equal(ok.verified,false);assert.equal(ok.mastered,false);
 assert.ok(call(domain,'specialty_search',{query:s.title.split(' ')[0],limit:5}).matches.length>0);
 const b=call(domain,'benchmark_evolution',{metric:'latency',direction:'lower',baseline:[9,10,11],candidate:[4,5,6],target:6,critical_regressions:0,minimum_improvement_pct:20});assert.equal(b.eligible_for_review,true);assert.equal(b.verified,false);
});
test('gaming deeper executable methods and maze connectivity',()=>{
 const g=(t,a)=>call('gaming',t,a),m=g('maze',{width:9,height:9,seed:42});assert.deepEqual(m,g('maze',{width:9,height:9,seed:42}));assert.equal(g('pathfinding',{width:m.width,height:m.height,start:m.start,goal:m.goal,blocked:m.blocked}).reachable,true);
 assert.equal(g('camera_projection',{vertical_fov_degrees:90,aspect:1,near:1,far:10,points:[{id:'p',x:0,y:0,z:5},{id:'q',x:10,y:0,z:5}]}).points[1].visible,false);
 assert.equal(g('ballistic',{position:{x:0,y:1},velocity:{x:1,y:0},gravity:10,step_seconds:.1,max_steps:20}).landed,true);
 assert.equal(g('fixed_step',{step_ms:10,max_substeps:2,frames_ms:[35]}).dropped_ms,10);
 assert.deepEqual(g('inventory',{slots:1,stack_limit:10,initial:[{item:'a',quantity:5}],actions:[{item:'a',delta:10},{item:'a',delta:-2}]}).items,{a:3});
 assert.equal(g('network_jitter',{expected_interval_ms:10,arrivals_ms:[0,10,20,40]}).max_jitter_ms,10);
 assert.deepEqual(g('animation_blend',{poses:[{weight:1,channels:[0,2]},{weight:1,channels:[2,4]}]}).channels,[1,3]);
 assert.ok(g('audio_attenuation',{source_db:80,distance_m:2,reference_m:1}).relative_db< -6);
 assert.equal(g('grid_visibility',{start:{x:0,y:0},goal:{x:2,y:2},blocked:[{x:1,y:1}]}).visible,false);
 assert.equal(g('texture_atlas',{width:8,height:8,padding:0,rects:[{id:'a',w:4,h:4},{id:'b',w:4,h:4}]}).placed.length,2);
});
test('marketing deeper measurable tools',()=>{
 const g=(t,a)=>call('marketing',t,a);
 assert.equal(g('rfm',{records:[{id:'a',recency_days:1,frequency:10,monetary_cents:100},{id:'b',recency_days:10,frequency:1,monetary_cents:10}]}).segments[0].R,4);
 assert.ok(g('sample_size',{baseline:.1,minimum_detectable_rate:.12,z_alpha:1.96,z_power:.84}).per_arm>100);
 assert.ok(g('price_elasticity',{price_a:10,price_b:12,quantity_a:100,quantity_b:80}).elasticity<0);
 assert.equal(g('frequency',{impressions:100,reach:50,spend_cents:100}).frequency,2);
 assert.equal(g('creative_compare',{minimum_impressions:10,variants:[{id:'a',impressions:100,clicks:20,conversions:5,spend_cents:50}]}).observed_ranking[0],'a');
 assert.ok(g('seo_audit',{pages:[{id:'p',status:404,index_allowed:false,canonical_present:false,title_present:false,description_present:false,internal_links:0}]}).findings[0].issues.includes('non-200'));
 assert.equal(g('email_metrics',{sent:100,delivered:95,unique_clicks:10,unsubscribes:1}).click_rate,10/95);
 assert.equal(g('budget_allocate',{budget_cents:100,channels:[{id:'a',max_cents:50,contribution_per_cent:2},{id:'b',max_cents:100,contribution_per_cent:1}]}).expected_contribution_cents,150);
});
test('technology deeper measurable tools',()=>{
 const g=(t,a)=>call('technology',t,a);
 assert.equal(g('data_migration',{before:[{id:'a',type:'text',nullable:false}],after:[{id:'b',type:'text',nullable:true}]}).automatic_candidate,false);
 assert.equal(g('retry_schedule',{initial_ms:100,multiplier:2,cap_ms:500,max_attempts:5,total_budget_ms:400}).elapsed_ms,300);
 assert.ok(Math.abs(g('replication',{replicas:3,quorum:2,availability:.9}).quorum_availability-.972)<1e-10);
 assert.equal(g('cache_budget',{requests:100,hits:90,mean_response_bytes:10,window_seconds:1}).origin_rps,10);
 assert.equal(g('data_quality',{required:['name'],rows:[{id:'a',fields:[]}]}).valid,false);
 assert.equal(g('data_classification',{max_retention_days:90,fields:[{id:'a',classification:'secret',purpose:'test',retention_days:100,encrypted:false}]}).findings[0].issues.length,2);
 assert.equal(g('diff_summary',{lines:['+++ b/file','+foo','-bar']}).files[0].added,1);
 assert.equal(g('token_bucket',{capacity:2,refill_per_sec:1,requests:[{at_seconds:0,cost:2},{at_seconds:0,cost:1},{at_seconds:1,cost:1}]}).accepted,2);
 assert.equal(g('retrieval_metrics',{k:2,queries:[{id:'q',relevant:['a','b'],retrieved:['a','c']}]}).mean_recall,.5);
 assert.equal(g('failover_capacity',{peak_rps:240,worker_rps:100,utilization:.5,domains:3,lost_domains:1}).workers_per_domain,3);
});
test('film and series specialized planning calculations',()=>{
 const f=(t,a)=>call('film',t,a),s=(t,a)=>call('series',t,a);
 assert.ok(f('depth_of_field',{focal_mm:50,f_number:4,circle_confusion_mm:.03,focus_distance_mm:3000}).near_mm<3000);
 assert.equal(f('aspect_fit',{source_width:1920,source_height:1080,target_width:1000,target_height:1000}).active_height,563);
 assert.deepEqual(f('shot_coverage',{scenes:[{id:'a',required:['wide','close']}],shots:[{id:'b',scene:'a',size:'wide'}]}).scenes[0].missing,['close']);
 assert.equal(f('render_budget',{frames:3600,seconds_per_frame:1,workers:2,efficiency:.5}).estimated_wall_hours,1);
 assert.deepEqual(f('audio_sync',{fps:25,tolerance_ms:10,shots:[{id:'a',offset_ms:20}]}).out_of_tolerance,['a']);
 assert.equal(s('timeline',{events:[{id:'a',start:0,end:2,depends_on:[]},{id:'b',start:1,end:3,depends_on:['a']}]}).consistent,false);
 assert.equal(s('character_presence',{episodes:1,scenes:[{id:'a',episode:1,seconds:10,characters:['x']}]}).rows[0].characters[0].share,1);
 assert.equal(s('open_threads',{as_of_episode:2,threads:[{id:'a',opened:1,closed:3,description:'thread'}]}).open.length,1);
 assert.equal(s('runtime_balance',{min_minutes:20,max_minutes:40,episodes:[{id:'a',minutes:30}]}).episodes[0].within,true);
 assert.equal(s('localization_matrix',{episodes:1,locales:['de'],assets:[],require_audio:true}).missing[0].fields.length,3);
});
test('one end-of-phase exam, fails, repairs all five, re-examines, learns durably and improves later execution',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'fox-learn-'));t.after(()=>rm(tmp,{recursive:true,force:true}));
 const a=await runLearningPhase({directory:tmp,max_repairs:2});assert.equal(a.attempts.length,2);assert.equal(a.attempts[0].exam.decision,'FAIL');assert.deepEqual(a.attempts[0].exam.failed,domains);assert.equal(a.attempts[1].exam.decision,'PASS');assert.equal(a.corrections.length,5);assert.equal(a.mastery_claim,false);
 assert.ok(a.attempts.every(a=>a.outputs.length===5&&a.exam.results.length===5));
 const memory=JSON.parse(await readFile(join(tmp,'learning-memory.json'),'utf8'));assert.equal(Object.keys(memory.strategies).length,5);
 const b=await runLearningPhase({directory:tmp,max_repairs:2});assert.equal(b.attempts.length,1);assert.equal(b.decision,'PASS');assert.ok(b.plan.every(p=>p.initial_strategy==='repair'));
});
test('configured plans: candidates, final failure, correction, persistent memory, denied shell',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'fox-config-learn-'));t.after(()=>rm(tmp,{recursive:true,force:true}));
 const plan=JSON.parse(await readFile('example-learning-plan.json','utf8'));const a=await runConfiguredPhase({plan,directory:tmp});assert.deepEqual(a.attempts.map(x=>x.exam.decision),['FAIL','PASS']);
 const b=await runConfiguredPhase({plan,directory:tmp});assert.equal(b.decision,'PASS');assert.equal(b.attempts.length,1);
 const bad=structuredClone(plan);bad.tasks[0].tool='shell';await assert.rejects(runConfiguredPhase({plan:bad,directory:tmp}),/forbidden/);
 const impossible=structuredClone(plan);impossible.tasks[0].assertions[0].expected=false;impossible.tasks[0].assertions[1].expected=99;const fail=await runConfiguredPhase({plan:impossible,directory:tmp});assert.equal(fail.decision,'FAIL');assert.equal(fail.mastery_claim,false);
});
test('specialty tools through IPC and Cloudflare contract',async t=>{
 const w=openIpc('gaming');try{assert.ok((await w.call('gaming_specialty',{specialty:'g_nav'})).methods.includes('A Star'));}finally{w.close()}
 const tmp=await mkdtemp(join(tmpdir(),'fox-mastery-edge-'));t.after(()=>rm(tmp,{recursive:true,force:true}));for(const x of ['gaming.mjs','gaming-curriculum.mjs','schema.mjs','gaming-extra.mjs','disciplines.mjs','marketing-specialist.mjs','technology.mjs','film.mjs','series.mjs','specializations.mjs','mastery.mjs','deep-tools.mjs'])await copyFile('src/'+x,join(tmp,x));await copyFile('cloudflare/worker.mjs',join(tmp,'worker.mjs'));await copyFile('cloudflare/mcp-http.mjs',join(tmp,'mcp-http.mjs'));await copyFile('src/capability-bank.mjs',join(tmp,'capability-bank.mjs'));
 const wkr=(await import('file://'+join(tmp,'worker.mjs'))).default,env={FOX_GAMING_TOKEN:'x'.repeat(32)},headers={'Authorization':'Bearer '+env.FOX_GAMING_TOKEN,'Content-Type':'application/json'};
 const r=await wkr.fetch(new Request('https://fox.test/run',{method:'POST',headers,body:JSON.stringify({role:'gaming',tool:'gaming_specialty',args:{specialty:'g_nav'}})}),env);assert.equal(r.status,200);assert.equal((await r.json()).result.id,'g_nav');
});
