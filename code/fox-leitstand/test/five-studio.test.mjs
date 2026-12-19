// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegistry} from '../src/runtime.mjs';
import {openIpc} from '../src/ipc-client.mjs';
import {buildFive,domainOrder} from '../src/five-studio.mjs';
import {mkdtemp,readFile,rm,copyFile} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {spawn,spawnSync} from 'node:child_process';import {once} from 'node:events';import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
const reg=Object.fromEntries(domainOrder.map(d=>[d,createRegistry(d)])),call=(d,t,a={})=>reg[d].call(d+'_'+t,a);
for(const d of domainOrder){
 test(d+' hierarchy, phases and competency levels',()=>{
  const c=call(d,'catalog');assert.ok(c.roles.length>=10);assert.ok(c.phases.length>=14);assert.equal(c.levels.length,7);
  const roles=new Map(c.roles.map(r=>[r.id,r]));assert.equal(roles.size,c.roles.length);
  for(const role of c.roles){let p=role,seen=new Set();while(p.reports_to){assert.ok(!seen.has(p.id));seen.add(p.id);assert.ok(roles.has(p.reports_to));p=roles.get(p.reports_to);}}
  const ph=new Set();for(const p of c.phases){assert.ok(roles.has(p.owner));assert.ok(p.depends_on.every(x=>ph.has(x)));ph.add(p.id);}
  assert.equal(call(d,'competence',{role:c.roles[0].id,proofs:[]}).proposed_level.id,'L0');
  if(d!=='gaming'){const p=c.phases[1];const r=call(d,'gate',{phase:p.id,completed:[],checks:[],reviewer:'QA',owner_approved:false});assert.equal(r.eligible_for_review,false);assert.equal(r.verified,false);}
 });
 test(d+' IPC and MCP isolated role',async()=>{
  const w=openIpc(d);try{const list=await w.list();assert.equal(list.tools.length,reg[d].list().length);assert.deepEqual((await w.call(d+'_catalog',{})).levels.length,7);await assert.rejects(w.call('shell',{}));}finally{w.close()}
  const p=spawn(process.execPath,['src/entry.mjs',d,'mcp'],{stdio:['pipe','pipe','pipe']});let out='';p.stdout.on('data',x=>out+=x);
  const req=[{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'five-test',version:'1'}}},{jsonrpc:'2.0',method:'notifications/initialized'},{jsonrpc:'2.0',id:2,method:'tools/list'},{jsonrpc:'2.0',id:3,method:'tools/call',params:{name:d+'_catalog',arguments:{}}}];
  p.stdin.end(req.map(x=>JSON.stringify(x)).join('\n')+'\n');const [code]=await once(p,'close');assert.equal(code,0);const rows=out.trim().split('\n').map(JSON.parse);assert.equal(rows[0].result.serverInfo.name,d+'-local-tools');assert.equal(rows[1].result.tools.length,reg[d].list().length);assert.equal(rows[2].result.structuredContent.levels.length,7);
 });
}
test('gaming extra analyses and original playable code',()=>{
 const g=(t,a)=>call('gaming',t,a);
 assert.deepEqual(g('state_graph',{states:['A','B','C'],initial:'A',transitions:[{from:'A',event:'go',to:'B'}]}).unreachable,['C']);
 assert.equal(g('replay',{width:3,height:3,start:{x:0,y:0},goal:{x:2,y:0},blocked:[],actions:['right','right']}).won,true);
 assert.equal(g('collision',{boxes:[{id:'a',x:0,y:0,w:2,h:2},{id:'b',x:1,y:1,w:2,h:2}]}).pairs[0].overlap_area,1);
 assert.equal(g('lod_budget',{budget:5,groups:[{id:'a',instances:2,triangles_per_instance:4,lod_multiplier:.5}]}).total,4);
 const html=g('playable_web',{width:3,height:3,goal:{x:2,y:2}}).files[0].content;
 assert.match(html,/FOX Trail/);assert.doesNotThrow(()=>new Script(html.match(/<script type="module">([\s\S]+)<\/script>/)[1]));assert.throws(()=>g('playable_web',{width:3,height:3,goal:{x:3,y:0}}));
});
test('marketing calculations, attribution, experiment and safe URL',()=>{
 const g=(t,a)=>call('marketing',t,a);
 assert.equal(g('funnel',{stages:[{id:'a',people:100},{id:'b',people:25}]}).overall,.25);
 const k=g('kpi',{impressions:1000,clicks:100,conversions:10,new_customers:5,spend_cents:1000,revenue_cents:5000});assert.equal(k.roas,5);assert.equal(k.cac_cents,200);
 assert.equal(g('budget_pacing',{budget_cents:10000,spent_cents:3000,total_days:10,elapsed_days:5}).remaining_daily_cents,1400);
 assert.equal(g('ab_test',{control:{visitors:1000,conversions:100},variant:{visitors:1000,conversions:150},alpha:.05}).significant,true);
 assert.equal(g('ltv',{monthly_revenue_cents:100,monthly_cost_cents:20,retention:[1,.5],monthly_discount_rate:0,cac_cents:20}).net_after_acquisition_cents,100);
 assert.equal(g('keyword_priority',{keywords:[{id:'a',monthly_searches:100,relevance:1,difficulty:0,intent:'commercial'},{id:'b',monthly_searches:100,relevance:.1,difficulty:0,intent:'informational'}]}).ranking[0].id,'a');
 assert.match(g('utm',{url:'https://example.test/a',source:'fox',medium:'social',campaign:'x'}).url,/utm_source=fox/);assert.throws(()=>g('utm',{url:'http://example.test',source:'fox',medium:'social',campaign:'x'}));
 assert.equal(g('attribution',{journeys:[{touches:['a','b'],revenue_cents:100}]}).channels[0].linear,50);
 assert.equal(g('content_brief',{product:'X',audience:'A',pain_point:'P',benefit:'B',proof:'review',channel:'email',cta:'Review'}).published,false);
 assert.equal(g('scenarios',{scenarios:[{id:'a',impressions:100,ctr:.1,conversion_rate:.5,price_cents:100,cost_per_conversion_cents:20,spend_cents:100}]}).scenarios[0].contribution_cents,300);
});
test('technology engineering tools and contract',()=>{
 const g=(t,a)=>call('technology',t,a);
 assert.ok(g('slo',{target:.99,window_minutes:1000,downtime_minutes:10}).meets_slo);
 assert.equal(g('capacity',{peak_rps:100,rps_per_worker:50,target_utilization:.5,regions:2,failover_workers:1}).provisioned_workers,5);
 assert.equal(g('queue',{arrival_per_sec:10,service_per_sec:20,backlog:100,mean_time_sec:2}).drain_seconds,10);
 assert.equal(g('storage',{events_per_day:100,bytes_per_event:10,retention_days:2,compression_ratio:.5,index_overhead:0,replicas:2}).estimated_stored_bytes,2000);
 assert.equal(g('api_contract',{title:'A',version:'1',endpoints:[{path:'/api/{id}',method:'get',summary:'Get',authenticated:true}]}).paths['/api/{id}'].get.parameters[0].name,'id');
 assert.equal(g('access_review',{roles:[{id:'reader',allowed:['read']}],assignments:[{principal:'a',role:'reader',requested:['write']}]}).assignments[0].allowed,false);
 assert.equal(g('threat_review',{assets:['a'],risks:[{id:'r',asset:'a',impact:5,likelihood:4,mitigation_effectiveness:.5,owner:'security'}]}).risks[0].residual,10);
 assert.equal(g('dependency_graph',{tasks:[{id:'a',duration:2,depends_on:[]},{id:'b',duration:3,depends_on:['a']}]}).critical_duration,5);
 assert.equal(g('latency',{samples_ms:[1,2,3],target_ms:2}).over_target,1);
 assert.equal(g('backup',{data_loss_minutes:2,recovery_minutes:10,rpo_target_minutes:1,rto_target_minutes:10}).rpo_met,false);
});
test('film production math and editorial formats',()=>{
 const g=(t,a)=>call('film',t,a);
 const b=g('beat_sheet',{runtime_minutes:100,act1_fraction:.25,act2_fraction:.5,beats:[{id:'a',act:1,description:'A',weight:1},{id:'b',act:2,description:'B',weight:1},{id:'c',act:3,description:'C',weight:1}]});assert.equal(b.beats.at(-1).end_seconds,6000);
 const scenes=[{id:'a',location:'house',cast:['hero'],props:['key'],minutes:20,day:'day',vfx:false},{id:'b',location:'house',cast:['hero'],props:['key'],minutes:30,day:'day',vfx:true}];
 assert.deepEqual(g('script_breakdown',{scenes}).cast.hero,['a','b']);assert.equal(g('schedule',{scenes,max_minutes:60,setup_minutes:10}).shooting_days,1);
 assert.equal(g('shot_timeline',{fps:'24',shots:[{id:'a',scene:'intro',size:'wide',frames:24}]}).shots[0].out,'00:00:01:00');
 assert.ok(Math.abs(g('lens_fov',{sensor_width_mm:36,sensor_height_mm:24,focal_length_mm:18,distance_m:2}).horizontal_degrees-90)<1e-8);
 assert.equal(g('exposure',{fps:24,shutter_angle:180,aperture:4,iso:200,reference:{fps:24,shutter_angle:180,aperture:4,iso:100}}).relative_stops,1);
 assert.equal(g('budget',{budget_cents:1000,contingency_rate:.1,lines:[{id:'x',quantity:1,unit_cents:100,category:'crew'}]}).total_cents,110);
 assert.equal(g('continuity',{initial:[{key:'key',value:'closed'}],scenes:[{id:'a',needs:[{key:'key',value:'open'}],changes:[]}]}).conflicts.length,1);
 assert.match(g('subtitles',{cues:[{start_ms:0,end_ms:1000,text:'Hello'}],max_chars_per_second:20}).content,/00:00:01,000/);
 assert.equal(g('media_storage',{mbps:8,hours:1,cameras:1,copies:1}).gb,3.6);
 assert.equal(g('delivery_qc',{spec:{width:1920,height:1080,fps:'24',required:['master']},actual:{width:1920,height:1080,fps:'24',files:[],audio_sync:true,rights_confirmed:true}}).eligible_for_review,false);
 assert.match(g('edl',{fps:'24',clips:[{reel:'A001',source_start_frame:0,length_frames:24}]}).content,/00:00:01:00/);
});
test('series continuity, arc planning and delivery gate',()=>{
 const g=(t,a)=>call('series',t,a);
 assert.equal(g('bible',{title:'A',premise:'B',tone:'C',story_engine:'D',world_rules:['E'],characters:[{id:'a',name:'A',goal:'B',flaw:'C',voice:'D'}]}).canon_status,'draft');
 assert.deepEqual(g('arc_map',{episodes:3,arcs:[{id:'a',setup_episode:1,payoff_episode:3,description:'Arc'}]}).episodes[1].active,['a']);
 assert.equal(g('episode_beats',{minutes:10,beats:[{id:'a',story:'A',function:'hook',weight:1,description:'a'},{id:'b',story:'A',function:'turn',weight:1,description:'b'},{id:'c',story:'B',function:'climax',weight:1,description:'c'}]}).missing_functions.length,0);
 assert.equal(g('knowledge_continuity',{initial:[],events:[{episode:1,order:1,character:'a',learns:[],uses:['secret']}]}).consistent,false);
 assert.equal(g('canon_review',{initial:[{key:'a',value:'x'}],statements:[{episode:1,key:'a',value:'y',type:'assert'}]}).conflicts.length,1);
 assert.equal(g('release_calendar',{start:'2028-02-28',episodes:2,cadence_days:1}).rows[1].date,'2028-02-29');
 assert.equal(g('budget',{budget_cents:300,shared_cents:50,contingency_rate:0,episodes:[{id:'a',cost_cents:100,minutes:10}]}).remaining_cents,150);
 assert.equal(g('block_schedule',{max_minutes:60,setup_minutes:10,scenes:[{id:'a',episode:1,set:'x',minutes:20},{id:'b',episode:2,set:'x',minutes:20}]}).shooting_days,1);
 assert.equal(g('retention',{started:100,completed:[80,60]}).final_completion,.6);
 assert.equal(g('recap',{target_episode:2,maximum:3,events:[{episode:1,order:1,text:'past',essential:true},{episode:2,order:1,text:'spoiler',essential:true}]}).recap,'past');
 assert.equal(g('delivery_manifest',{expected_episodes:2,episodes:[]}).eligible_for_review,false);
});
test('five-domain process collaboration, writes and executes original code without overwrite',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'fox-five-'));t.after(()=>rm(tmp,{recursive:true,force:true}));const out=join(tmp,'studio');
 const params={project:'Original',objective:'Original exploration',outDir:out,calendarStart:'2027-01-01'};const r=await buildFive(params);
 assert.deepEqual(r.order,domainOrder);assert.equal(r.records.length,5);assert.equal(r.released,false);assert.ok(r.artifacts.length>=10);
 for(const a of r.artifacts){const data=await readFile(join(out,a.path));assert.equal(createHash('sha256').update(data).digest('hex'),a.sha256);}
 for(const [area,file] of [['gaming','game.test.mjs'],['technology','service.test.mjs']]){const p=spawnSync(process.execPath,['--test',file],{cwd:join(out,area),encoding:'utf8'});assert.equal(p.status,0,p.stdout+p.stderr);}
 await assert.rejects(buildFive(params),/EEXIST/);
});
test('cloud gateway local authentication, domain dispatch and cross-role rejection',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'fox-five-edge-'));t.after(()=>rm(tmp,{recursive:true,force:true}));for(const x of ['gaming.mjs','gaming-curriculum.mjs','schema.mjs','gaming-extra.mjs','disciplines.mjs','marketing-specialist.mjs','technology.mjs','film.mjs','series.mjs','specializations.mjs','mastery.mjs','deep-tools.mjs'])await copyFile('src/'+x,join(tmp,x));await copyFile('cloudflare/worker.mjs',join(tmp,'worker.mjs'));await copyFile('cloudflare/mcp-http.mjs',join(tmp,'mcp-http.mjs'));await copyFile('src/capability-bank.mjs',join(tmp,'capability-bank.mjs'));
 const w=(await import('file://'+join(tmp,'worker.mjs'))).default,env={FOX_GAMING_TOKEN:'x'.repeat(32)},headers={'Authorization':'Bearer '+env.FOX_GAMING_TOKEN,'Content-Type':'application/json'};
 const health=await (await w.fetch(new Request('https://fox.test/health'),{})).json();assert.deepEqual(health.domains,domainOrder);
 for(const role of domainOrder){const res=await w.fetch(new Request('https://fox.test/tools?role='+role,{headers}),env);assert.equal(res.status,200);assert.ok((await res.json()).tools.length>=15);}
 const post=(body,e=env)=>w.fetch(new Request('https://fox.test/run',{method:'POST',headers,body:JSON.stringify(body)}),e);
 assert.equal((await post({role:'technology',tool:'technology_catalog'})).status,200);
 assert.equal((await post({role:'film',tool:'series_catalog'})).status,400);
 assert.equal((await post({role:'film',tool:'film_catalog'},{})).status,401);
});
