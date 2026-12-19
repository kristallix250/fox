// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {createMasterKey} from '../src/architects-signing.mjs';
import {initializeMemory,openMemory,restoreMemory,practiceQuest,runNerveChain,reasonWithMemory,watchMemory} from '../src/nervous-system.mjs';
import {createGrokClient,modelFromEnv,learningPoolFromEnv} from '../src/model-client.mjs';
import {initializeKeymaster,importExistingCredentials,unlockKeymaster} from '../src/keymaster.mjs';
import {startLeitstand} from '../src/leitstand.mjs';
const PIN='test fixture only A7B8C9 not a real PIN';
const TOKEN='fixture-not-a-real-xai-token';
const route={width:3,height:3,start:{x:0,y:0},goal:{x:2,y:0},blocked:[{x:1,y:0}]};
const reply={answer:'Check the planned route.',checks:['Replay'],uncertainties:['External assumptions']};
const completion=(value=reply)=>({status:'completed',output:[{type:'reasoning',summary:[]},{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
const response=x=>new Response(JSON.stringify(x));
async function tmp(t){const d=await mkdtemp(join(tmpdir(),'fox-nerve-'));t.after(()=>rm(d,{recursive:true,force:true}));return d;}
test('Grok uses separate xAI stateless Responses endpoint; JSON and completion are enforced',async()=>{
 let calls=0;
 const model=modelFromEnv({FOX_MODEL_PROVIDER:'xai',XAI_API_KEY:TOKEN},{fetchImpl:async(url,opts)=>{
  calls++;assert.equal(url.href,'https://api.x.ai/v1/responses');assert.equal(opts.headers.Authorization,'Bearer '+TOKEN);assert.equal(opts.redirect,'error');
  const body=JSON.parse(opts.body);assert.equal(body.model,'grok-4.7');assert.equal(body.store,false);assert.equal(body.max_output_tokens,4096);assert.equal(body.text.format.type,'json_object');return response(completion());
 }});
 assert.equal(model.provider,'xai');assert.deepEqual(await model.json('test',{test:true}),reply);assert.equal(calls,1);
 await assert.rejects(createGrokClient({token:TOKEN,fetchImpl:async()=>response({...completion(),status:'incomplete'})}).json('x',{}),/not complete/);
 await assert.rejects(createGrokClient({token:TOKEN,fetchImpl:async()=>response({status:'completed',output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:'not JSON'}]}]})}).json('x',{}),/JSON/);
});
test('xAI Keymaster import and permitted origin; approved Groq and Grok learning pool',async t=>{
 const d=await tmp(t),keys=join(d,'keys');await createMasterKey(keys,PIN);await initializeKeymaster({directory:keys,pin:PIN,owner:'fixture-owner'});
 await importExistingCredentials({directory:keys,pin:PIN,providers:['xai','groq'],env:{XAI_API_KEY:TOKEN,GROQ_API_KEY:'fixture-not-a-real-groq-token'},approved:true});
 const vault=await unlockKeymaster(keys,PIN,{approved:true});t.after(()=>vault.close());
 assert.equal(vault.resolve('xai','XAI_API_KEY','https://api.x.ai'),TOKEN);assert.throws(()=>vault.resolve('xai','XAI_API_KEY','https://api.groq.com'));
 const config=learningPoolFromEnv({FOX_LEARNING_PROFILE:new URL('../example-grok-learning-profile.json',import.meta.url).pathname},{keymaster:vault,fetchImpl:async()=>response(completion())});
 assert.deepEqual(config.clients.map(x=>x.provider),['groq','xai']);assert.equal(config.approved,true);
});
test('Authenticated multi-stream nervous system, short-term, IPC, explicit model sharing, protected UI, signed recovery and rollback checks',async t=>{
 const d=await tmp(t),keys=join(d,'keys'),directory=join(d,'memory'),backup=join(d,'backup'),restored=join(d,'restore');
 const owner=await createMasterKey(keys,PIN);await assert.rejects(initializeMemory({directory,keyDirectory:keys,pin:PIN}),/approval/);
 await initializeMemory({directory,keyDirectory:keys,pin:PIN,approved:true});
 const start=()=>openMemory({directory,keyDirectory:keys,pin:PIN,approved:true,expectedFingerprint:owner.fingerprint});
 const memory=await start();t.after(()=>memory.close());assert.equal((await memory.verify()).count,0);
 const old=await readFile(join(directory,'journal.json'));
 const k=await memory.remember({scope:'knowledge',kind:'fact',text:'Route knowledge fixture',source:'owner fixture',tags:['route'],approved:true});
 const u=await memory.remember({scope:'ui',kind:'preference',text:'Route simple controls fixture',source:'owner fixture',links:k.ids,approved:true});
 assert.equal((await memory.trace(u.ids[0])).global_prev,k.ids[0]);assert.equal((await memory.trace(u.ids[0])).stream_prev,'0'.repeat(64));
 const bytes=await readFile(join(directory,'journal.json'),'utf8');assert.ok(!bytes.includes('Route knowledge fixture'));assert.ok(!bytes.includes('owner fixture'));
 assert.equal((await stat(join(directory,'journal.json'))).mode&0o077,0);assert.equal((await readFile(join(directory,'memory-key.bin'))).subarray(0,8).toString(),'FOXMEM01');
 await assert.rejects(memory.remember({scope:'knowledge',text:'Unauthorized',source:'test'}),/approval/);
 await assert.rejects(memory.remember({scope:'knowledge',text:'-----BEGIN PRIVATE KEY-----',source:'test',approved:true}),/credentials/);
 await memory.shortTerm({text:'Route scratch fixture',approved:true,ttlMs:1000});assert.ok((await memory.recall({query:'route'})).some(x=>x.scope==='short_term'));memory.clearShort();assert.equal((await memory.recall({scopes:['short_term']})).length,0);
 const c=await memory.remember({scope:'knowledge',kind:'correction',text:'Route corrected fixture',source:'owner fixture',target:k.ids[0],approved:true});assert.equal((await memory.trace(k.ids[0])).active,false);
 assert.equal((await memory.recall({query:'knowledge'})).length,0);
 await assert.rejects(memory.remember({scope:'ui',kind:'forget',text:'wrong scope',source:'owner fixture',target:c.ids[0],approved:true}),/References/);
 const runner=await runNerveChain({memory,command:':route '+JSON.stringify(route),query:'route',approved:true});assert.equal(runner.decision,'PASS');assert.equal(runner.result.actual_tool_calls,2);assert.equal(runner.result.model_calls,0);assert.ok(runner.linked_memories.includes(c.ids[0]));
 const quest=await practiceQuest({memory,competence:'g_release',approved:true});assert.equal(quest.decision,'PLAN_ONLY');assert.equal(quest.plan.decision,'UNASSESSED');assert.ok(quest.plan.sequence.length>1);
 let modelCalls=0;const model=createGrokClient({token:TOKEN,fetchImpl:async(url,opts)=>{
  modelCalls++;const data=JSON.parse(JSON.parse(opts.body).input[1].content);assert.deepEqual(data.notes.map(n=>n.id),c.ids);assert.ok(!JSON.stringify(data).includes('simple controls fixture'));return response(completion());
 }});
 await assert.rejects(reasonWithMemory({memory,model,question:'Plan route?',ids:c.ids,approved:true}),/approval/);assert.equal(modelCalls,0);
 const proposal=await reasonWithMemory({memory,model,question:'Plan route?',ids:c.ids,approved:true,externalApproved:true});assert.equal(proposal.decision,'PROPOSAL_ONLY');assert.equal(proposal.saved,false);assert.equal(modelCalls,1);
 const token=randomBytes(32).toString('hex'),app=await startLeitstand(0,{model,memory,memoryAccessToken:token});
 try{
  const post=(path,body,access,origin=app.url)=>fetch(app.url+'/api/memory/'+path,{method:'POST',headers:{origin,'Content-Type':'application/json','X-FOX-Memory-Token':access},body:JSON.stringify(body)});
  assert.equal((await post('recall',{query:'route'},'a'.repeat(64))).status,403);
  assert.equal((await post('recall',{query:'route'},token,'https://foreign.invalid')).status,403);
  assert.equal((await post('save',{scope:'ui',text:'Unapproved',source:'owner'},token)).status,400);
  const rec=await post('recall',{query:'route'},token);assert.equal(rec.status,200);assert.ok((await rec.json()).some(e=>e.id===c.ids[0]));
  assert.match(await (await fetch(app.url)).text(),/id="nerve-panel"/);
  assert.equal((await post('reason',{question:'Plan route?',ids:c.ids,approved:true,externalApproved:true},token)).status,200);assert.equal(modelCalls,2);
 }finally{await app.close();}
 await memory.remember({scope:'ui',kind:'forget',text:'Do not use this preference',source:'owner fixture',target:u.ids[0],approved:true});
 assert.ok(!(await memory.recall({query:'controls'})).length);
 assert.deepEqual(await watchMemory({memory,checks:2,intervalMs:100,approved:true}),{decision:'PASS',checks:2});
 const anchor=await memory.anchor({pin:PIN,approved:true}),verified=await memory.verify();
 assert.equal((await memory.verifyAnchor(anchor)).decision,'PASS');assert.equal((await memory.backup({destination:backup,approved:true})).head,verified.head);
 await assert.rejects(restoreMemory({backup,destination:restored,keyDirectory:keys,pin:PIN,approved:true}),/anchor/);
 assert.equal((await restoreMemory({backup,destination:restored,keyDirectory:keys,pin:PIN,approved:true,anchor})).head,verified.head);
 const reloaded=await openMemory({directory:restored,keyDirectory:keys,pin:PIN,approved:true,anchor});assert.equal((await reloaded.verify()).head,verified.head);
 const lockToken=randomBytes(32).toString('hex'),lockedApp=await startLeitstand(0,{model:null,memory:reloaded,memoryAccessToken:lockToken});
 try{const p=path=>fetch(lockedApp.url+'/api/memory/'+path,{method:'POST',headers:{origin:lockedApp.url,'Content-Type':'application/json','X-FOX-Memory-Token':lockToken},body:JSON.stringify({approved:true})});assert.equal((await p('lock')).status,200);assert.equal((await p('verify')).status,403);await assert.rejects(reloaded.verify(),/closed/);}finally{await lockedApp.close();}
 // A full valid old snapshot is rejected while unlocked and after restart with an independent anchor.
 await writeFile(join(directory,'journal.json'),old);await assert.rejects(memory.verify(),/integrity failed/);await assert.rejects(memory.recall({query:'route'}),/integrity failed/);assert.equal((await watchMemory({memory,checks:1,intervalMs:100,approved:true})).decision,'ISOLATED');
 await assert.rejects(openMemory({directory,keyDirectory:keys,pin:PIN,approved:true,anchor}),/anchor/i);
 // Modification to ciphertext / chain content fails before anyone can use it.
 const original=JSON.parse(await readFile(join(backup,'journal.json'),'utf8'));original.records[0].enc.ciphertext='AAAA';await writeFile(join(directory,'journal.json'),JSON.stringify(original));
 await assert.rejects(start(),/integrity failed/);
});
