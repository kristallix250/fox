// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createModelClient} from '../src/model-client.mjs';
import {runAgentPhase} from '../src/agent-learning.mjs';
import {startLeitstand} from '../src/leitstand.mjs';
import {runProduction,demoLevel} from '../src/production-runtime.mjs';
const contract=JSON.parse(await readFile(new URL('../example-agent-contract.json',import.meta.url),'utf8'));
const wrong={gaming_replay:{actions:['right','right']},marketing_frequency:{impressions:1000},technology_failover_capacity:{domains:1},film_render_budget:{workers:1},series_recap:{maximum:1}};
const right={gaming_replay:{actions:['down','right','right','up']},marketing_frequency:{impressions:3000},technology_failover_capacity:{domains:3},film_render_budget:{workers:4},series_recap:{maximum:2}};
async function mock(t,respond){
 let count=0;const server=createServer(async(req,res)=>{try{
  let body='';for await(const part of req)body+=part;const request=JSON.parse(body);
  assert.equal(req.method,'POST');assert.equal(request.model,'fox-fixture');assert.equal(request.stream,false);
  const input=JSON.parse(request.messages[1].content);count++;
  res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({choices:[{message:{content:JSON.stringify(respond(input,count))}}]}));
 }catch(e){res.writeHead(500).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 return {model:createModelClient({url:'http://127.0.0.1:'+server.address().port+'/v1/chat/completions',name:'fox-fixture'}),count:()=>count};
}
async function workspace(t){const dir=await mkdtemp(join(tmpdir(),'fox-model-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));return dir;}
test('five-domain model plan, real IPC, final FAIL → repair → PASS, persistent verified memory',async t=>{
 const fixture=await mock(t,input=>input.previous?right[input.tool]:wrong[input.tool]),directory=await workspace(t);
 const first=await runAgentPhase({contract,directory,model:fixture.model});
 assert.deepEqual(first.attempts.map(a=>a.exam.decision),['FAIL','PASS']);
 assert.equal(first.attempts[0].exam.failed.length,5);assert.equal(fixture.count(),10);
 for(const a of first.attempts)assert.equal(a.outputs.length,5);
 const second=await runAgentPhase({contract,directory,model:fixture.model});
 assert.deepEqual(second.attempts.map(a=>a.exam.decision),['PASS']);assert.equal(fixture.count(),10);assert.ok(second.attempts[0].outputs.every(o=>o.source==='memory'));
 const memory=JSON.parse(await readFile(join(directory,'agent-memory.json'),'utf8'));assert.equal(Object.keys(memory.learned).length,5);
});
test('model cannot change fixed inputs or certify impossible contract; no learning on FAIL',async t=>{
 const fixture=await mock(t,()=>({actions:['right','right'],blocked:[]})),directory=await workspace(t),c={...contract,tasks:[contract.tasks[0]],max_repairs:1};
 const r=await runAgentPhase({contract:c,directory,model:fixture.model});
 assert.equal(r.decision,'FAIL');assert.ok(r.attempts.every(a=>a.outputs[0].error&&!a.outputs[0].result));assert.equal(fixture.count(),2);
 const m=JSON.parse(await readFile(join(directory,'agent-memory.json'),'utf8'));assert.equal(Object.keys(m.learned).length,0);
});
test('chat calls real specialist tool via IPC and returns visible evidence; outsider blocked',async t=>{
 const fixture=await mock(t,input=>input.evidence.length?{kind:'answer',text:'Fachwerkzeug ausgeführt.'}:{kind:'tool',tool:'gaming_replay',args:{...contract.tasks[0].fixed,...right.gaming_replay}});
 const app=await startLeitstand(0,{model:fixture.model});t.after(app.close);
 const post=(body,origin=app.url)=>fetch(app.url+'/api/chat',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
 const body={role:'gaming',messages:[{role:'user',text:'Prüfe den Weg.'}]};
 const r=await post(body);assert.equal(r.status,200);const payload=await r.json();assert.equal(payload.evidence[0].result.won,true);assert.equal(fixture.count(),2);
 assert.equal((await post(body,'https://evil.example')).status,403);assert.equal(fixture.count(),2);
});
test('production rejects unplayable route before invoking any external program',async t=>{
 const directory=await workspace(t);
 await assert.rejects(runProduction({level:{...demoLevel,actions:['right']},directory,blender:'does-not-exist'}),/verified playable route/);
});
test('model endpoint refuses plaintext remote transport and embedded credentials',()=>{
 assert.throws(()=>createModelClient({name:'x',url:'http://example.test/v1/chat/completions'}));
 assert.throws(()=>createModelClient({name:'x',url:'https://user:pass@example.test/v1/chat/completions'}));
});
