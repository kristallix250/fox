// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,chmod} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {compileDesign,calibrateDesign,listDesignProfiles} from '../src/adaptive-design.mjs';
import {SystemLedger} from '../src/system-ledger.mjs';
import {terminalAdapters,probeLanguage,scaffoldLanguage,runBuiltinDemo} from '../src/fox-terminal.mjs';
import {legalReadiness,renderLegal} from '../src/legal-profile.mjs';
import {createMasterKey,signCheckpoint,verifyCheckpointSignature} from '../src/architects-signing.mjs';
import {createRegistry} from '../src/runtime.mjs';
import {openIpc} from '../src/ipc-client.mjs';
async function temp(t){const d=await mkdtemp(join(tmpdir(),'fox-arch-'));t.after(()=>rm(d,{recursive:true,force:true}));return d;}
const spec=JSON.parse(await readFile(new URL('../example-adaptive-design.json',import.meta.url)));
test('Original class-based UI compiler uses bounded structured input, escapes HTML, generates high contrast and all legal links',async()=>{
 for(const v of listDesignProfiles()){const r=compileDesign({...spec,variant:v.id,subtitle:'<script>alert(1)</script>'});assert.match(r.html,/class="fox-card"/);assert.match(r.html,/&lt;script&gt;/);assert.doesNotMatch(r.html,/<script>/);assert.match(r.html,/impressum.html/);assert.match(r.html,/datenschutz.html/);assert.match(r.html,/agb.html/);assert.ok(r.checks.contrast_min>=4.5);assert.equal(r.checks.publication,'BLOCKED_LOCAL_PREVIEW');}
 const w=openIpc('bank');try{const r=await w.call('fox_design_compile',{spec_json:JSON.stringify(spec)});assert.equal(r.variant,'studio');const arch=await w.call('fox_system_architecture',{});assert.equal(arch.language_adapters,24);}finally{w.close();}
});
test('Calibration proposes only comparable measured improvement and rejects weaker or changed workload',()=>{
 const b={variant:'precision',workload:'test-1',source:'fixture test',observed_at:'2026-12-19T00:00:00Z',samples:50,task_success:70,market_fit:70,vitality:60,p95_ms:100};
 const r=calibrateDesign({baseline:b,candidates:[{...b,variant:'studio',task_success:75,p95_ms:90},{...b,variant:'focus',task_success:69,p95_ms:30}]});assert.equal(r.recommended_variant,'studio');assert.equal(r.release_authorized,false);assert.equal(r.checked[1].reason,'REGRESSION_OR_TRADEOFF');
 assert.equal(calibrateDesign({baseline:b,candidates:[{...b,variant:'studio',workload:'different',task_success:99}]}).decision,'KEEP_BASELINE');
});
test('Actual local terminal probes installed Node and writes original code without arbitrary execution',async t=>{
 const d=await temp(t),probe=await probeLanguage('javascript');assert.equal(probe.status,'AVAILABLE');assert.match(probe.version,/v\d+/);const demo=await runBuiltinDemo('javascript');assert.equal(demo.status,'PASS');assert.equal(demo.output,'FOX Architects');assert.equal(terminalAdapters().length,24);const s=await scaffoldLanguage('python',join(d,'scaffold'));assert.match(await readFile(s.file,'utf8'),/FOX Architects/);await assert.rejects(scaffoldLanguage('python',join(d,'scaffold')));assert.throws(()=>probeLanguage('shell-attack'));
});
test('System-wide private checkpoints generate fresh IDs even with identical content, validate chain, restore into separate dir and authenticate via temporary owner key',async t=>{
 const d=await temp(t),ledger=new SystemLedger(join(d,'ledger')),files={'example.txt':'same'};
 const e1=await ledger.checkpoint({scope:'system',label:'baseline',files}),e2=await ledger.checkpoint({scope:'design',label:'new build',files});assert.notEqual(e1.hash,e2.hash);assert.notEqual(e1.nonce,e2.nonce);assert.equal(e2.previous,e1.hash);assert.equal((await ledger.verify()).entries,2);
 const signDir=join(d,'keys'),pin='fixture passphrase not actual owner key',key=await createMasterKey(signDir,pin),record=await signCheckpoint({directory:signDir,pin,entry:e2});assert.equal((await verifyCheckpointSignature({entry:e2,record,publicKeyPath:key.public_key,expectedFingerprint:key.fingerprint})).decision,'PASS');await assert.rejects(verifyCheckpointSignature({entry:e1,record,publicKeyPath:key.public_key,expectedFingerprint:key.fingerprint}));
 const restore=await ledger.restore(e1.hash,join(d,'restored'));assert.equal(restore.restored_from,e1.hash);assert.equal(await readFile(join(d,'restored','example.txt'),'utf8'),'same');assert.equal((await ledger.verify()).entries,3);
 await writeFile(join(d,'ledger','snapshots',e1.hash,'example.txt'),'oops');await assert.rejects(ledger.verify(),/mismatch/);
});
test('Legal templates preserve license and withhold publication until missing registered-company, routing and actual privacy inputs are reviewed',()=>{
 const p={operator:{name:'Example <Owner>',street:'Sample 1',postal_code:'00000',city:'Example',country:'DE'},business:{kind:'registered_company'},contact:{routing:'pending'},approval:{owner_release:true}};
 const r=renderLegal(p);assert.equal(r.state.status,'BLOCKED');assert.ok(r.state.missing.includes('business.register_number'));assert.ok(r.state.missing.includes('contact.routing_verified'));assert.match(r.impressum,/Example &lt;Owner&gt;/);assert.match(r.terms,/AGPL-3.0-or-later/);assert.match(r.privacy,/Speicherdauer/);assert.equal(legalReadiness(p).automatic_publication,false);const released=legalReadiness({...p,approval:{owner_release:true,owner_hold:false},milestone:{first_receipt_status:'recorded',first_receipt_evidence_ref:'fixture evidence',first_receipt_date:'2026-12-19'}});assert.equal(released.owner_gate.status,'OWNER_RELEASE_RECORDED');assert.equal(released.legal_gate.status,'BLOCKED');assert.equal(released.business_milestone.first_receipt,'OWNER_RECORDED');assert.equal(released.status,'BLOCKED');
});
