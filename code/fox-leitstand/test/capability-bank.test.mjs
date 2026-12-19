// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {createRegistry,createMcp} from '../src/runtime.mjs';import {openIpc} from '../src/ipc-client.mjs';import {baseRoles,multiplierPlan} from '../src/capability-bank.mjs';import {runBankBatch,makeBankBenchmark} from '../src/bank-batch.mjs';
async function dir(t){const d=await mkdtemp(join(tmpdir(),'fox-bank-'));t.after(()=>rm(d,{recursive:true,force:true}));return d;}
test('bank inventories every real domain, search results resolve to exact tool schemas, kit steps are known',()=>{
 const b=createRegistry('bank'),i=b.call('fox_bank_inventory',{});assert.equal(i.total_specialist_tools,baseRoles.reduce((n,r)=>n+createRegistry(r).list().length,0));
 for(const role of baseRoles)assert.ok(i.domains.find(x=>x.role===role).tools>0);
 const s=b.call('fox_bank_search',{query:'gaming pfad spiel',role:'all',limit:8});assert.ok(s.matches.some(t=>t.name==='gaming_pathfinding'||t.name==='gaming_replay'));for(const m of s.matches){assert.deepEqual(m.inputSchema,createRegistry(m.role).list().find(t=>t.name===m.name).inputSchema);}
 for(const k of i.kits){const r=b.call('fox_bank_kit',{kit:k.id});assert.ok(r.steps.every(s=>s.available),JSON.stringify(r.steps));assert.ok(r.tips.length>=3);}
});
test('bank actual MCP/IPC call executes registered tool; shell, nested bank and certification denied',async()=>{
 const w=openIpc('bank');try{
 const r=await w.call('fox_bank_execute',{role:'marketing',name:'marketing_frequency',args_json:'{"impressions":3000,"reach":1000,"spend_cents":9000}'});assert.equal(r.result.frequency,3);
 await assert.rejects(w.call('fox_bank_execute',{role:'gaming',name:'shell',args_json:'{}'}));
 await assert.rejects(w.call('fox_bank_execute',{role:'bank',name:'fox_bank_execute',args_json:'{}'}));
 await assert.rejects(w.call('fox_bank_execute',{role:'gaming',name:'gaming_final_exam',args_json:'{}'}));
 }finally{w.close();}
 const m=createMcp('bank');m({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'exam',version:'1'}}});m({jsonrpc:'2.0',method:'notifications/initialized'});
 const r=m({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'fox_bank_inventory',arguments:{}}});assert.equal(r.result.isError,false);assert.ok(r.result.structuredContent.total_specialist_tools>=160);
});
test('finite multiplier budgets include full re-examinations and pi never means unlimited',()=>{
 const p=multiplierPlan({stage:'100',items:60,tools_per_item:1,max_repairs:1,approved_limit:100,concurrency:4});assert.equal(p.admitted,false);assert.equal(p.maximum_calls,120);
 const pi=multiplierPlan({stage:'pi',items:100,tools_per_item:2,max_repairs:1,approved_limit:400,concurrency:8});assert.equal(pi.admitted,true);assert.equal(pi.maximum_calls,400);assert.equal(pi.executes_nothing,true);
});
test('batch 100 actual IPC calls and one exam, rejected excessive budget and no implicit approval',async t=>{
 const d=await dir(t),contract=makeBankBenchmark(100),r=await runBankBatch({contract,directory:d,approved:true});assert.equal(r.decision,'PASS');assert.equal(r.actual_tool_calls,100);assert.equal(r.attempts[0].passed,100);
 await assert.rejects(runBankBatch({contract,directory:d}),/approval/);await assert.rejects(runBankBatch({contract:{...contract,max_repairs:1},directory:d,approved:true}),/budget/);
 const n=(await readFile(join(r.directory,'evidence-1.jsonl'),'utf8')).trim().split('\n').length;assert.equal(n,100);
});
test('batch repair re-executes whole phase, including tasks that passed the first exam',async t=>{
 const d=await dir(t),first=makeBankBenchmark(100).tasks[0],second=makeBankBenchmark(100).tasks[1];
 first.candidates.unshift({...first.candidates[0],actions:['right','right']});
 const r=await runBankBatch({contract:{project:'repair',stage:'100',approved_limit:100,concurrency:2,max_repairs:1,tasks:[first,second]},directory:d,approved:true});assert.deepEqual(r.attempts.map(a=>a.decision),['FAIL','PASS']);assert.equal(r.actual_tool_calls,4);
});
