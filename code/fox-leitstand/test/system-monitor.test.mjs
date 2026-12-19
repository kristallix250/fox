// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {runSystemMonitor,performanceContract} from '../src/system-monitor.mjs';
import {SystemLedger} from '../src/system-ledger.mjs';
import {createRegistry} from '../src/runtime.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
test('Owner-approved monitor runs real cross-domain IPC, records one end exam and fresh baseline comparisons, saves and verifies every checkpoint',async t=>{
 const d=await mkdtemp(join(tmpdir(),'fox-monitor-'));t.after(()=>rm(d,{recursive:true,force:true}));const manifest=join(d,'manifest.json'),ledgerDirectory=join(d,'ledger'),eula='fixture terms',prev='fixture prior release';
 await writeFile(join(d,'FOX-ARCHITECTS-EULA.md'),eula);await writeFile(join(d,'FOX-ARCHITECTS-RELEASE.json'),prev);
 await writeFile(manifest,JSON.stringify({version:'0.13.0',license:'AGPL-3.0-or-later',project_signature:'Fox Architects',files:[{path:'FOX-ARCHITECTS-EULA.md',sha256:hash(eula)},{path:'FOX-ARCHITECTS-RELEASE.json',sha256:hash(prev)}]}));
 const opts={ledgerDirectory,manifestPath:manifest,runs:2,maxCycles:2,intervalMs:0,approved:true};await assert.rejects(runSystemMonitor({...opts,approved:false}),/approval/);await assert.rejects(runSystemMonitor({...opts,runs:50,maxCycles:5}),/budget/);
 const r=await runSystemMonitor(opts);assert.equal(r.decision,'PASS');assert.equal(r.cycles,2);assert.equal(r.warmup_ipc_requests,8);assert.equal(r.measured_ipc_requests,32);assert.equal(r.model_calls,0);assert.ok(r.reports.every(q=>q.observations.length===16&&q.observations.every(v=>v.passed)));assert.equal(r.reports[0].comparison,'BASELINE_RECORDED');assert.notEqual(r.reports[1].comparison,'BASELINE_RECORDED');
 const l=new SystemLedger(ledgerDirectory);assert.equal((await l.verify()).entries,2);const checkpoint=await l.latest('performance');assert.equal(checkpoint.entry.hash,r.reports[1].checkpoint);assert.equal(JSON.parse(checkpoint.files['performance.json']).quality,'PASS');
 const p=await runSystemMonitor({...opts,maxCycles:1});assert.notEqual(p.reports[0].comparison,'BASELINE_RECORDED');assert.equal(p.final_integrity,'PASS');
});
test('Actual monitor contract is discoverable in MCP bank; no benchmark or external account action performed by listing',()=>{
 const b=createRegistry('bank'),r=b.call('fox_system_performance_contract',{});assert.equal(r.checks.length,8);assert.equal(r.workload_hash,performanceContract().workload_hash);
});
