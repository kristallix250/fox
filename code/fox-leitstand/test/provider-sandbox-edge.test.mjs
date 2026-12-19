// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,readFile,writeFile,chmod,copyFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {createGroqClient,createGeminiClient,createCloudflareClient,createProviderRouter,ProviderError,modelFromEnv,readSecretFile} from '../src/model-client.mjs';
import {toolChat} from '../src/tool-chat.mjs';import {openIpc} from '../src/ipc-client.mjs';import {verifyProvider} from '../src/provider-check.mjs';
import {runWasm} from '../src/wasm-sandbox.mjs';import {addModule,loopModule,importModule,hugeMemoryModule} from '../sandbox/fixtures.mjs';
import {trainPolicy} from '../src/gaming-policy.mjs';
const token='test-fixture-not-a-production-key';
const completion=(content)=>Response.json({choices:[{finish_reason:'stop',message:{content}}]});
const hash=b=>createHash('sha256').update(b).digest('hex');
async function directory(t){const d=await mkdtemp(join(tmpdir(),'fox-07-'));t.after(()=>rm(d,{recursive:true,force:true}));return d;}
test('Groq provider fixed endpoint, account model list, JSON inference and actual FOX IPC probe',async()=>{
 const requests=[];
 const model=createGroqClient({token,fetchImpl:async(url,opts)=>{requests.push({url:String(url),opts});assert.equal(opts.headers.Authorization,'Bearer '+token);assert.equal(opts.redirect,'error');if(opts.method==='GET')return Response.json({data:[{id:'openai/gpt-oss-20b',active:true}]});
  const body=JSON.parse(opts.body);assert.equal(body.model,'openai/gpt-oss-20b');assert.equal(body.response_format.type,'json_object');assert.ok(body.max_completion_tokens<=4096);return completion(JSON.stringify({actions:['down','right','right','up']}));}});
 const report=await verifyProvider(model);assert.equal(report.decision,'PASS');assert.equal(report.model_list_confirmed,true);assert.equal(requests.length,2);assert.equal(requests[0].url,'https://api.groq.com/openai/v1/models');assert.equal(requests[1].url,'https://api.groq.com/openai/v1/chat/completions');
});
test('native Groq tool request executes real FOX IPC then returns tool evidence to provider',async()=>{
 let count=0;const level={width:3,height:3,start:{x:0,y:0},goal:{x:2,y:0},blocked:[{x:1,y:0}],actions:['down','right','right','up']};
 const model=createGroqClient({token,fetchImpl:async(url,opts)=>{
  const body=JSON.parse(opts.body);count++;
  if(count===1){assert.ok(body.tools.some(t=>t.function.name==='gaming_replay'));return Response.json({choices:[{finish_reason:'tool_calls',message:{content:null,tool_calls:[{id:'call_01',type:'function',function:{name:'gaming_replay',arguments:JSON.stringify(level)}}]}}]});}
  const msg=body.messages.at(-1);assert.equal(msg.role,'tool');assert.equal(msg.tool_call_id,'call_01');assert.equal(JSON.parse(msg.content).result.won,true);return completion('Die Route wurde geprüft.');
 }});
 const w=openIpc('gaming');try{const r=await toolChat({model,role:'gaming',messages:[{role:'user',text:'Finde den Weg.'}],worker:w});assert.equal(r.transport,'groq-native-functions');assert.equal(r.evidence[0].result.moves,4);assert.equal(count,2);}finally{w.close();}
});
test('native tool batch rejects unknown actions without executing any of them',async()=>{
 let called=0;const model=createGroqClient({token,fetchImpl:async()=>Response.json({choices:[{message:{tool_calls:[{id:'call_a',type:'function',function:{name:'gaming_replay',arguments:'{}'}},{id:'call_b',type:'function',function:{name:'shell',arguments:'{}'}}]}}]})});
 await assert.rejects(toolChat({model,role:'gaming',messages:[{role:'user',text:'Run tools.'}],worker:{call(){called++;}},maxCalls:4}),/Unapproved/);assert.equal(called,0);
});
test('secret references are private, providers keep credentials on their own endpoints',async t=>{
 const d=await directory(t),p=join(d,'secret');await writeFile(p,token+'\n',{mode:0o600});assert.equal(readSecretFile(p),token);
 const m=modelFromEnv({FOX_MODEL_PROVIDER:'groq',GROQ_API_KEY_FILE:p},{fetchImpl:async(u,o)=>{assert.equal(String(u),'https://api.groq.com/openai/v1/chat/completions');assert.equal(o.headers.Authorization,'Bearer '+token);return completion('{"ok":true}');}});assert.deepEqual(await m.json('Return JSON',{}),{ok:true});
 await chmod(p,0o644);assert.throws(()=>readSecretFile(p),/private/);assert.throws(()=>modelFromEnv({FOX_MODEL_PROVIDER:'groq'}),/token/);
 const g=createGeminiClient({name:'actual-model',token,fetchImpl:async(u,o)=>{assert.equal(new URL(u).hostname,'generativelanguage.googleapis.com');assert.equal(o.headers['x-goog-api-key'],token);return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'{"ok":true}'}]}}]});}});assert.deepEqual(await g.json('JSON',{}),{ok:true});
 const cf=createCloudflareClient({account:'a'.repeat(32),name:'actual-model',token,fetchImpl:async(u,o)=>{assert.equal(new URL(u).hostname,'api.cloudflare.com');assert.equal(o.headers.Authorization,'Bearer '+token);return completion('{"ok":true}');}});assert.deepEqual(await cf.json('JSON',{}),{ok:true});
});
test('failover is limited to transient failures, never wrong credentials or invalid JSON',async()=>{
 let fallback=0;const b={identity:'b',json:async()=>{fallback++;return {ok:true};}};
 const temp={identity:'a',json:async()=>{throw new ProviderError('429',{status:429,transient:true});}};assert.deepEqual(await createProviderRouter([temp,b]).json('',{}),{ok:true});assert.equal(fallback,1);
 const denied={identity:'a',json:async()=>{throw new ProviderError('401',{status:401});}};await assert.rejects(createProviderRouter([denied,b]).json('',{}),/401/);assert.equal(fallback,1);
});
test('actual WASM child computes, blocks imports/memory, and terminates infinite loop',async()=>{
 const run=(bytes,args=[],timeout=1200)=>runWasm({bytes,args,timeout,sha256:hash(bytes),approved:true});
 const r=await run(addModule,[20,22]);assert.equal(r.decision,'PASS');assert.equal(r.value,42);
 await assert.rejects(run(importModule),/forbidden/);await assert.rejects(run(hugeMemoryModule),/memory exceeds/);
 await assert.rejects(runWasm({bytes:addModule,sha256:'bad',approved:true}),/digest/);
 const l=await run(loopModule,[],350);assert.equal(l.decision,'FAIL');assert.equal(l.error,'timeout');
});
test('stateless HTTP MCP initializes, paginates all domains, executes real specialist and fails closed',async t=>{
 const d=await directory(t);for(const n of ['gaming.mjs','gaming-curriculum.mjs','schema.mjs','gaming-extra.mjs','disciplines.mjs','marketing-specialist.mjs','technology.mjs','film.mjs','series.mjs','specializations.mjs','mastery.mjs','deep-tools.mjs'])await copyFile('src/'+n,join(d,n));
 for(const n of ['worker.mjs','mcp-http.mjs'])await copyFile('cloudflare/'+n,join(d,n));await copyFile('src/capability-bank.mjs',join(d,'capability-bank.mjs'));
 const worker=(await import('file://'+join(d,'worker.mjs'))).default,env={FOX_GAMING_TOKEN:'a'.repeat(32)};
 const headers={Authorization:'Bearer '+env.FOX_GAMING_TOKEN,'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-11-25'};
 const req=(m,extra={},auth=headers,method='POST')=>worker.fetch(new Request('https://fox.test/mcp',{method,headers:{...auth,...extra},...(method==='POST'?{body:JSON.stringify(m)}:{})}),env);
 const rpc=(method,params={},id=1)=>({jsonrpc:'2.0',id,method,params});
 let r=await req(rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'exam',version:'1'}}));assert.equal((await r.json()).result.protocolVersion,'2025-11-25');
 assert.equal((await req({jsonrpc:'2.0',method:'notifications/initialized'})).status,202);
 let names=[],cursor;do{r=await req(rpc('tools/list',cursor?{cursor}:{}));const x=(await r.json()).result;names.push(...x.tools.map(t=>t.name));cursor=x.nextCursor;}while(cursor);assert.ok(names.length>=150);assert.equal(new Set(names).size,names.length);
 r=await req(rpc('tools/call',{name:'gaming_replay',arguments:{width:3,height:3,start:{x:0,y:0},goal:{x:2,y:0},blocked:[{x:1,y:0}],actions:['down','right','right','up']}}));assert.equal((await r.json()).result.structuredContent.won,true);
 assert.equal((await req(rpc('tools/list'),{Origin:'https://evil.test'})).status,403);assert.equal((await req(rpc('tools/list'),{},{})).status,401);assert.equal((await req(rpc('tools/list'),{'MCP-Protocol-Version':'wrong'})).status,400);
 assert.equal((await req(null,{},headers,'GET')).status,405);assert.equal((await (await req(rpc('tools/call',{name:'shell',arguments:{}}))).json()).error.code,-32602);
});
test('actual gaming policy weight training and independent held-out acceptance',async t=>{
 const d=await directory(t),r=await trainPolicy({directory:join(d,'trained')});assert.equal(r.decision,'PASS');assert.ok(r.learned.success_rate>=r.baseline.success_rate+.10);assert.ok(r.heldout_levels>=36);const weights=JSON.parse(await readFile(join(d,'trained','gaming-policy-weights.json'),'utf8'));assert.ok(weights.weights.some(w=>w!==0));
});
