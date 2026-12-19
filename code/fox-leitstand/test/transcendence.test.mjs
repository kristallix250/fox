// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegistry} from '../src/runtime.mjs';
import {openIpc} from '../src/ipc-client.mjs';
import {compareCycles,transcendenceGoal} from '../src/transcendence.mjs';
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
const cycle=(pass,models,tools,contract=a)=>({primary_chain:{all_passed:pass,model_calls:models,actual_tool_calls:tools,projects:[{project:'demo',contract_hash:contract,report_hash:b,decision:pass?'PASS':'FAIL',model_calls:models,actual_tool_calls:tools}]}});
test('FOX Architects persistent mission exposes twelve axes, both causal chains and existing license over real IPC',async()=>{
 const w=openIpc('bank');try{const g=await w.call('fox_transcendence_goal',{});assert.equal(g.id,'FOX-TRANSCENDENCE');assert.equal(g.target_axes.length,12);assert.equal(g.causal_chains.length,2);assert.equal(g.project_signature,'Fox Architects');assert.match(g.license,/AGPL-3\.0-or-later/);assert.match(g.scope,/Does not change FOX constitution/);assert.equal(Object.isFrozen(transcendenceGoal.target_axes[0]),true);}finally{w.close();}
});
test('Frontier is computed from actual competence bank; missing links honestly identified, pagination and scope',()=>{
 const r=createRegistry('bank'),f=r.call('fox_transcendence_frontier',{domain:'all',limit:30});assert.equal(f.total_gaps,38);assert.equal(f.domains.reduce((n,x)=>n+x.direct_tool_gap,0),38);assert.equal(f.priorities.length,30);assert.equal(f.next_offset,30);
 const remaining=r.call('fox_transcendence_frontier',{domain:'all',limit:30,offset:30});assert.equal(remaining.priorities.length,8);assert.equal(remaining.next_offset,null);assert.equal(new Set([...f.priorities,...remaining.priorities].map(x=>x.id)).size,38);
 for(const p of f.priorities){const d=r.call('fox_competence_describe',{id:p.id});assert.equal(d.node.assessment,'independent_review_required');assert.ok(p.artifact);}
 const g=r.call('fox_transcendence_frontier',{domain:'gaming',limit:30});assert.equal(g.total_gaps,15);assert.ok(g.priorities.every(p=>p.domain==='gaming'));
});
test('Transcendence distinguishes progress, quality recovery, tradeoff, regression and incomparable contracts',()=>{
 assert.equal(compareCycles(cycle(true,20,20),cycle(true,0,5)).comparison,'OBSERVED_PROGRESS');
 assert.equal(compareCycles(cycle(false,20,20),cycle(true,0,5)).comparison,'QUALITY_RECOVERY');
 assert.equal(compareCycles(cycle(true,20,20),cycle(false,0,5)).comparison,'NO_PROMOTION');
 assert.equal(compareCycles(cycle(true,20,20),cycle(true,20,20)).comparison,'STABLE');
 assert.equal(compareCycles(cycle(true,20,20),cycle(true,0,21)).comparison,'RESOURCE_TRADEOFF');
 assert.equal(compareCycles(cycle(true,20,20),cycle(true,0,5,c)).comparison,'NOT_COMPARABLE');
 const wrong=cycle(true,20,20);wrong.primary_chain.model_calls=1;assert.throws(()=>compareCycles(wrong,cycle(true,0,5)),/Inconsistent/);
 const r=createRegistry('bank').call('fox_transcendence_compare',{before_json:JSON.stringify(cycle(true,20,20)),after_json:JSON.stringify(cycle(true,0,5))});assert.match(r.source,/caller-supplied/);assert.equal(r.mastery_claim,false);
});
