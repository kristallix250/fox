// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,chmod,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createMasterKey,signRelease,verifyRelease} from '../src/architects-signing.mjs';
import {initializeKeymaster,importExistingCredentials,storeCredential,unlockKeymaster,provisionCloudflareWorkersAI,removeCredential} from '../src/keymaster.mjs';
import {modelFromEnv,learningPoolFromEnv} from '../src/model-client.mjs';
const PIN='test fixture only A7B8C9 not a real PIN';
const hash=x=>createHash('sha256').update(x).digest('hex');
async function tmp(t){const d=await mkdtemp(join(tmpdir(),'fox-keymaster-test-'));t.after(()=>rm(d,{recursive:true,force:true}));return d;}
test('Actual binary encrypted Ed25519 key: unique identity, wrong PIN rejected, manifest and EULA tampering fail closed',async t=>{
 const d=await tmp(t),keys=join(d,'keys');await assert.rejects(createMasterKey(join(d,'bad'),'1234'),/16/);
 const k=await createMasterKey(keys,PIN),blob=await readFile(k.encrypted_key);assert.equal(blob.subarray(0,8).toString(),'FOXKEY01');assert.equal((await stat(k.encrypted_key)).mode&0o077,0);assert.equal(k.fingerprint.length,64);
 await assert.rejects(createMasterKey(keys,PIN),/exist/i);
 const other=await createMasterKey(join(d,'other'),PIN);assert.notEqual(k.fingerprint,other.fingerprint);
 const eula=join(d,'FOX-ARCHITECTS-EULA.md'),prior=join(d,'FOX-ARCHITECTS-RELEASE.json');await writeFile(eula,'fixture terms');await writeFile(prior,'fixture prior release');const manifestPath=join(d,'manifest.json'),sig=join(d,'release.sig');
 const manifest={version:'0.11.0',license:'AGPL-3.0-or-later',project_signature:'Fox Architects',files:[{path:'FOX-ARCHITECTS-EULA.md',sha256:hash('fixture terms')},{path:'FOX-ARCHITECTS-RELEASE.json',sha256:hash('fixture prior release')}]};await writeFile(manifestPath,JSON.stringify(manifest));
 await assert.rejects(signRelease({directory:keys,pin:'incorrect fixture not the real PIN',manifestPath,signaturePath:sig}),/Unlock failed/);
 const r=await signRelease({directory:keys,pin:PIN,manifestPath,signaturePath:sig});assert.equal(r.signature_bytes,64);
 const verifyArgs={publicKeyPath:k.public_key,expectedFingerprint:k.fingerprint,manifestPath,signaturePath:sig};
 assert.equal((await verifyRelease(verifyArgs)).decision,'PASS');await assert.rejects(verifyRelease({...verifyArgs,expectedFingerprint:other.fingerprint}),/fingerprint mismatch/);
 await writeFile(eula,'changed');await assert.rejects(verifyRelease(verifyArgs),/integrity mismatch/);await writeFile(eula,'fixture terms');
 const signature=await readFile(sig);signature[0]^=1;await writeFile(sig,signature);await assert.rejects(verifyRelease(verifyArgs),/signature invalid/);
 await chmod(k.encrypted_key,0o644);await assert.rejects(signRelease({directory:keys,pin:PIN,manifestPath,signaturePath:join(d,'second.sig')}),/not private/);
});
test('Key Master import, self-issued identity, local provider routing, scoped Cloudflare issuance and revocation without exposure',async t=>{
 const d=await tmp(t),directory=join(d,'vault'),key=await initializeKeymaster({directory,pin:PIN,owner:'Fixture Fox Owner'});assert.equal(key.decision,'READY');
 await assert.rejects(unlockKeymaster(directory,PIN),/authorization/);
 const env={GROQ_API_KEY:'fixture-groq-secret-not-real',GEMINI_API_KEY:'fixture-gemini-secret-not-real',UNRELATED_API_KEY:'unrelated-secret'};
 const imported=await importExistingCredentials({directory,pin:PIN,providers:['groq','gemini'],env,approved:true});assert.equal(imported.results.filter(r=>r.status==='IMPORTED').length,2);assert.ok(!JSON.stringify(imported).includes('fixture-groq'));
 await assert.rejects(unlockKeymaster(directory,PIN,{approved:true,expectedFingerprint:'0'.repeat(64)}),/identity does not match/);
 const session=await unlockKeymaster(directory,PIN,{approved:true,expectedFingerprint:key.fingerprint,expectedOwner:'Fixture Fox Owner'});assert.equal(session.owner,'Fixture Fox Owner');assert.equal(session.list().length,2);assert.ok(!JSON.stringify(session.list()).includes('fixture-groq'));assert.throws(()=>session.resolve('groq','GROQ_API_KEY','https://other.invalid'),/destination/);assert.throws(()=>session.resolve('gemini','GROQ_API_KEY','https://api.groq.com'),/destination/);
 const response=await modelFromEnv({FOX_MODEL_PROVIDER:'groq',FOX_MODEL_NAME:'test-model'},{keymaster:session,fetchImpl:async(url,options)=>{assert.equal(new URL(url).origin,'https://api.groq.com');assert.equal(options.headers.Authorization,'Bearer '+env.GROQ_API_KEY);return new Response(JSON.stringify({choices:[{message:{content:'{"ok":true}'},finish_reason:'stop'}]}),{status:200});}}).json('fixture',{});
 assert.deepEqual(response,{ok:true});
 const profile=join(d,'learning.json');await writeFile(profile,JSON.stringify({allow_parallel_learning:true,max_requests:2,max_parallel:2,providers:[{provider:'groq',model:'test-groq',token_env:'GROQ_API_KEY'},{provider:'gemini',model:'test-gemini',token_env:'GEMINI_API_KEY'}]}));
 const pool=learningPoolFromEnv({FOX_LEARNING_PROFILE:profile},{keymaster:session});assert.equal(pool.clients.length,2);session.close();assert.throws(()=>session.resolve('groq','GROQ_API_KEY','https://api.groq.com'),/closed/);
 await storeCredential({directory,pin:PIN,provider:'cloudflare',name:'CLOUDFLARE_ISSUER_TOKEN',token:'fixture-issuer-not-real',approved:true});
 const issuerSession=await unlockKeymaster(directory,PIN,{approved:true});assert.throws(()=>issuerSession.resolve('cloudflare','CLOUDFLARE_ISSUER_TOKEN','https://api.cloudflare.com'),/No approved inference/);issuerSession.close();
 const account='a'.repeat(32),group='b'.repeat(32),tokenId='c'.repeat(32);let calls=0;
 const issued=await provisionCloudflareWorkersAI({directory,pin:PIN,account,hours:2,approved:true,fetchImpl:async(url,opts)=>{calls++;assert.ok(url.startsWith('https://api.cloudflare.com/client/v4/accounts/'+account+'/tokens'));assert.equal(opts.headers.Authorization,'Bearer fixture-issuer-not-real');if(opts.method==='GET')return Response.json({success:true,result:[{id:group,name:'Workers AI Read'},{id:'d'.repeat(32),name:'Account API Tokens Write'}]});
 const b=JSON.parse(opts.body);assert.deepEqual(b.policies,[{effect:'allow',resources:{['com.cloudflare.api.account.'+account]:'*'},permission_groups:[{id:group}]}]);assert.ok(new Date(b.expires_on)>new Date());return Response.json({success:true,result:{id:tokenId,value:'fixture-cloudflare-runtime-not-real'}});}});
 assert.equal(calls,2);assert.equal(issued.decision,'ISSUED_AND_VAULTED');assert.ok(!JSON.stringify(issued).includes('fixture-cloudflare'));
 const final=await unlockKeymaster(directory,PIN,{approved:true});assert.equal(final.resolve('cloudflare','CLOUDFLARE_API_TOKEN','https://api.cloudflare.com'),'fixture-cloudflare-runtime-not-real');final.close();
 const blob=await readFile(join(directory,'fox-credentials.bin'));assert.equal(blob.subarray(0,8).toString(),'FOXVAULT');assert.ok(!blob.includes(Buffer.from(env.GROQ_API_KEY)));assert.equal((await stat(join(directory,'fox-credentials.bin'))).mode&0o077,0);
 await removeCredential({directory,pin:PIN,name:'GROQ_API_KEY',approved:true});const removed=await unlockKeymaster(directory,PIN,{approved:true});assert.throws(()=>removed.resolve('groq','GROQ_API_KEY','https://api.groq.com'),/No approved/);removed.close();
});
