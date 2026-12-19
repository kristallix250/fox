// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {assessMarket,analyzeBottlenecks,runReleaseChain} from '../src/eminence.mjs';
import {createRegistry} from '../src/runtime.mjs';
const fixture=()=>readFile(new URL('../example-market-review.json',import.meta.url),'utf8').then(JSON.parse);
test('Eminence links six independent chains, ranks measured cases and refuses latency regression',()=>{
 const r=createRegistry('bank'),g=r.call('fox_eminence_chains',{});assert.equal(g.chains.length,6);assert.ok(g.chains.find(c=>c.id==='user'));
 const report={decision:'PASS',stop_reason:'approved_budget_completed',reports:[{quality:'PASS',metrics:{p95_ms:2,cases:[{case:'route',p95_ms:8},{case:'design',p95_ms:1}]}}]};
 assert.equal(analyzeBottlenecks(report,10).decision,'PASS');assert.equal(analyzeBottlenecks(report,5).decision,'REVIEW');assert.equal(analyzeBottlenecks(report,5).ranking[0].case,'route');assert.equal(analyzeBottlenecks({...report,stop_reason:'performance_review_required'},10).decision,'REVIEW');
});
test('Actual local marketing/design chain computes four tool outputs and preserves synthetic evidence hold',async()=>{
 const contract=await fixture();await assert.rejects(assessMarket({contract}),/approval/);
 const r=await assessMarket({contract,approved:true});assert.equal(r.actual_tool_calls,4);assert.equal(r.decision,'REVIEW');assert.equal(r.published,false);assert.equal(r.kpi.roas,3);assert.equal(r.kpi.conversion_rate,.1);assert.equal(r.largest_funnel_loss.id,'interest');assert.equal(r.checks.find(c=>c.id==='non_fixture_evidence').pass,false);assert.ok(r.design.html.includes('fox-card'));
});
test('Real release monitor and evidence gate block where real provider, legal and owner signature are absent',async t=>{
 const d=await mkdtemp(join(tmpdir(),'fox-eminence-'));t.after(()=>rm(d,{recursive:true,force:true}));
 const hash=x=>createHash('sha256').update(x).digest('hex'),manifestPath=join(d,'manifest.json'),files=[['FOX-ARCHITECTS-EULA.md','fixture terms'],['FOX-ARCHITECTS-RELEASE.json','fixture prior']];
 for(const [name,value] of files)await writeFile(join(d,name),value);
 await writeFile(manifestPath,JSON.stringify({version:'0.14.0',license:'AGPL-3.0-or-later',project_signature:'Fox Architects',files:files.map(([path,value])=>({path,sha256:hash(value)}))}));
 let saved=false;const memory={async verify(){return {decision:'PASS'};},async remember(e){assert.equal(e.approved,true);saved=true;return {ids:['fixture-id']};}};
 const r=await runReleaseChain({memory,manifestPath,ledgerDirectory:join(d,'ledger'),fullRegression:async()=>({decision:'PASS',tests:1,pass:1}),runs:2,maxCycles:1,budgetMs:1000,marketContract:await fixture(),approved:true});
 assert.equal(r.decision,'BLOCKED');assert.equal(r.performance.requests,16);assert.equal(r.gates.find(g=>g.id==='grok_live').pass,false);assert.equal(r.gates.find(g=>g.id==='legal_and_owner_hold').pass,false);assert.equal(r.gates.find(g=>g.id==='owner_release_signature').pass,false);assert.equal(r.automatic_publication,false);assert.equal(saved,true);
});
