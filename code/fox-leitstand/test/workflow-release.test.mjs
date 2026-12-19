// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {generateCampaign,solve,replay,initial,step} from '../campaign/core.mjs';
import {executeWorkflow} from '../src/workflow.mjs';import {buildRelease,verifyReleaseManifest} from '../src/studio-release.mjs';
const contract=JSON.parse(await readFile(new URL('../example-workflow.json',import.meta.url),'utf8'));
async function dir(t){const d=await mkdtemp(join(tmpdir(),'fox-studio-'));t.after(()=>rm(d,{recursive:true,force:true}));return d;}
test('deterministic campaign generation with valid six-sector signal collection and exact par',()=>{
 for(const seed of [0,1,7,20261219,0xffffffff]){const a=generateCampaign(seed);assert.deepEqual(a,generateCampaign(seed));assert.equal(a.levels.length,6);
  for(const l of a.levels){const route=solve(l),result=replay(l,route);assert.ok(result.won);assert.equal(result.moves,l.par);assert.equal(result.rating,'gold');assert.ok(!replay(l,[]).won);const s=step(l,initial(l),'up');assert.equal(s.collisions,1);assert.equal(s.moves,0);assert.throws(()=>replay(l,['teleport']));}}
 assert.notDeepEqual(generateCampaign(1),generateCampaign(2));
});
test('cross-domain DAG fails at end, repairs upstream, re-executes all and learns durable strategy',async t=>{
 const directory=await dir(t),r=await executeWorkflow({contract,directory});assert.deepEqual(r.attempts.map(a=>a.exam.decision),['FAIL','PASS']);
 const a=r.attempts[1].rows,by=id=>a.find(x=>x.task===id);assert.equal(by('marketing').result.claims_from_supplied_evidence.length,1);assert.equal(by('marketing').result.held.length,1);assert.equal(by('film').args.shots[1].frames,by('game').result.moves*4);assert.equal(by('proof').parents[0].sha256,by('game').sha256);
 assert.deepEqual(a.map(x=>x.task),['game','proof','marketing','technology','film','series']);const repeat=await executeWorkflow({contract,directory});assert.deepEqual(repeat.attempts.map(x=>x.exam.decision),['PASS']);assert.equal(repeat.attempts[0].rows[0].source,'memory');
});
test('DAG rejects cycles, unknown references and model/owner tries to change fixed inputs',async t=>{
 const directory=await dir(t);const cycle=structuredClone(contract);cycle.tasks[0].depends_on=['series'];await assert.rejects(executeWorkflow({contract:cycle,directory}),/Cycle/);
 const missing=structuredClone(contract);missing.tasks[1].fixed.areas[0].verified={$ref:['unknown','won']};await assert.rejects(executeWorkflow({contract:missing,directory}),/Unknown/);
 const tampered=structuredClone(contract);tampered.tasks[0].candidates=[{actions:['right','right'],blocked:[]}];await assert.rejects(executeWorkflow({contract:tampered,directory}),/exactly mutable/);
});
test('model proposes newly corrected upstream candidate with immutable contract',async t=>{
 const directory=await dir(t),c=structuredClone(contract);c.tasks[0].candidates=[];let calls=0;
 const model={identity:'test-double',json:async(_,x)=>{calls++;return x.previous?{actions:['down','right','right','up']}:{actions:['right','right']};}};
 const r=await executeWorkflow({contract:c,directory,model});assert.equal(calls,2);assert.deepEqual(r.attempts.map(a=>a.exam.decision),['FAIL','PASS']);
});
test('unrendered vertical slice fails combined exam; actual HTTP and series pass, unsupported claims held, manifest detects tampering',async t=>{
 const directory=await dir(t),r=await buildRelease({directory,render:false}),a=r.attempts[0];assert.equal(r.decision,'FAIL');const checks=new Map(a.checks.map(c=>[c.name,c.passed]));
 assert.equal(checks.get('actual-http-replays'),true);assert.equal(checks.get('untrusted-http-rejected'),true);assert.equal(checks.get('six-episode-canon'),true);assert.equal(checks.get('actual-video-and-animation'),false);
 const gate=JSON.parse(await readFile(join(a.directory,'marketing','claim-gate.json'),'utf8'));assert.equal(gate.claims.find(c=>c.id==='trailer').accepted,false);assert.equal(gate.claims.find(c=>c.id==='performance').accepted,false);
 assert.equal((await verifyReleaseManifest(a.directory)).passed,true);await writeFile(join(a.directory,'gaming','style.css'),'tampered');assert.equal((await verifyReleaseManifest(a.directory)).passed,false);
});
