// SPDX-License-Identifier: AGPL-3.0-or-later
import {createInterface} from 'node:readline/promises';
import {homedir} from 'node:os';
import {resolve,join,relative,isAbsolute,dirname} from 'node:path';
import {readFile,mkdir,writeFile,realpath} from 'node:fs/promises';
import {terminalAdapters,probeLanguage,scaffoldLanguage,runBuiltinDemo} from '../src/fox-terminal.mjs';
import {compileDesign,calibrateDesign} from '../src/adaptive-design.mjs';
import {renderLegal,readPrivateLegalProfile,legalReadiness} from '../src/legal-profile.mjs';
import {SystemLedger} from '../src/system-ledger.mjs';
import {runSystemMonitor} from '../src/system-monitor.mjs';
import {openIpc} from '../src/ipc-client.mjs';
import {checkSignableManifest,signCheckpoint,verifyCheckpointSignature} from '../src/architects-signing.mjs';
import {promptSecret} from './private-prompt.mjs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url)),ledgerDir=process.env.FOX_SYSTEM_LEDGER??join(homedir(),'.fox-system'),keyDir=process.env.FOX_KEYMASTER_DIR??join(homedir(),'.config','fox-architects'),ledger=new SystemLedger(ledgerDir);
const say=x=>console.log(JSON.stringify(x,null,2));
async function json(path){const b=await readFile(path);if(b.length>100000)throw Error('Input budget exceeded.');return JSON.parse(b);}
async function build(spec,out,calibration=null){
 if(calibration)spec={...spec,variant:calibration.recommended_variant};const design=compileDesign(spec),profile=await readPrivateLegalProfile(process.env.FOX_LEGAL_PROFILE??null),legal=renderLegal(profile);
 // Personal legal data is never copied into generated files in the public source tree. Private preview destination only.
 const output=resolve(out),repo=resolve(root,"../.."),parent=await realpath(dirname(output)),actual=join(parent,output.split("/").at(-1)),rel=relative(repo,actual);if(process.env.FOX_LEGAL_PROFILE&&(rel===""||rel!==".."&&!rel.startsWith("../")&&!isAbsolute(rel)))throw Error("Private legal preview must be outside the repository.");await mkdir(output,{mode:0o700});
 const files={'index.html':design.html,'style.css':design.css,'impressum.html':legal.impressum,'datenschutz.html':legal.privacy,'agb.html':legal.terms,'design-record.json':JSON.stringify({variant:design.variant,checks:design.checks,publication:legal.state,calibration},null,2)+'\n'};
 const snapshot=await ledger.checkpoint({scope:'design',label:'Generated original '+design.variant+' local UI preview',files});
 for(const [name,value] of Object.entries(files))await writeFile(join(output,name),value,{mode:0o600,flag:'wx'});
 return {decision:'BUILT_LOCAL_PREVIEW',output,variant:design.variant,checks:design.checks,publication:legal.state,checkpoint:snapshot.hash,calibration};
}
async function exec(args){
 const [cmd,...a]=args;
 if(!cmd||cmd==='help')return {commands:['languages','probe <language>','probe-all','demo <language>','scaffold <language> <new-directory>','design <spec.json> <new-directory>','calibrate <evidence.json> <spec.json> <new-directory> --approve-preview','legal','journal','monitor <runs> <cycles> <interval-seconds> --approve','checkpoint-release','restore <checkpoint-hash> <new-directory>','sign-checkpoint <hash>','verify-checkpoint <hash> <signature.json> <public-key.der> <trusted-fingerprint>','run <FOX short command>','quit'],scope:'No arbitrary shell evaluation; manual installation and external action require explicit owner approval.'};
 if(cmd==='languages'&&!a.length)return terminalAdapters();
 if(cmd==='probe'&&a.length===1){const result=await probeLanguage(a[0]);const entry=await ledger.checkpoint({scope:'terminal',label:'Toolchain version probe '+a[0],files:{'probe.json':JSON.stringify(result,null,2)}});return {...result,checkpoint:entry.hash};}
 if(cmd==='probe-all'&&!a.length){const ads=terminalAdapters(),rows=[];for(let i=0;i<ads.length;i+=4)rows.push(...await Promise.all(ads.slice(i,i+4).map(a=>probeLanguage(a.language))));const e=await ledger.checkpoint({scope:'terminal',label:'Local toolchain inventory',files:{'toolchains.json':JSON.stringify(rows,null,2)}});return {available:rows.filter(r=>r.status==='AVAILABLE').length,adapters:rows.length,rows,checkpoint:e.hash};}
 if(cmd==='demo'&&a.length===1){const result=await runBuiltinDemo(a[0]),entry=await ledger.checkpoint({scope:'terminal',label:'Fixed original program execution '+a[0],files:{'demo.json':JSON.stringify(result,null,2)}});return {...result,checkpoint:entry.hash};}
 if(cmd==='scaffold'&&a.length===2){const r=await scaffoldLanguage(a[0],a[1]);const name=r.file.split('/').at(-1);const entry=await ledger.checkpoint({scope:'terminal',label:'Generated original '+a[0]+' code template',files:{[name]:await readFile(r.file)}});return {...r,checkpoint:entry.hash};}
 if(cmd==='design'&&a.length===2)return build(await json(a[0]),a[1]);
 if(cmd==='calibrate'&&a.length===4&&a[3]==='--approve-preview'){const comparison=calibrateDesign(await json(a[0]));return build(await json(a[1]),a[2],comparison);}
 if(cmd==='legal'&&!a.length)return legalReadiness(await readPrivateLegalProfile(process.env.FOX_LEGAL_PROFILE??null));
 if(cmd==='journal'&&!a.length)return ledger.verify();
 if(cmd==='monitor'&&a.length===4&&a[3]==='--approve'){const r=await runSystemMonitor({ledgerDirectory:ledgerDir,manifestPath:join(root,'FOX-ARCHITECTS-SIGNABLE.json'),runs:Number(a[0]),maxCycles:Number(a[1]),intervalMs:Number(a[2])*1000,approved:true});return {...r,reports:r.reports.map(({observations,...summary})=>summary)};}
 if(cmd==='checkpoint-release'&&!a.length){const path=join(root,'FOX-ARCHITECTS-SIGNABLE.json'),r=await checkSignableManifest(path),files=Object.fromEntries(await Promise.all(r.m.files.map(async f=>[f.path,await readFile(join(root,f.path))])));files['FOX-ARCHITECTS-SIGNABLE.json']=r.bytes;return ledger.checkpoint({scope:'system',label:'Full checked FOX release '+r.m.version,files});}
 if(cmd==='restore'&&a.length===2)return ledger.restore(a[0],a[1]);
 if(cmd==='sign-checkpoint'&&a.length===1){const entry=await ledger.entry(a[0]),pin=await promptSecret('Owner unlock code: '),record=await signCheckpoint({directory:keyDir,pin,entry}),path=join(resolve(ledgerDir),'signatures');await mkdir(path,{mode:0o700,recursive:true});const file=join(path,a[0]+'.json');await writeFile(file,JSON.stringify(record,null,2)+'\n',{mode:0o600,flag:'wx'});return {checkpoint_hash:a[0],signed:true,public_fingerprint:record.fingerprint,signature_file:file};}
 if(cmd==='verify-checkpoint'&&a.length===4)return verifyCheckpointSignature({entry:await ledger.entry(a[0]),record:await json(a[1]),publicKeyPath:a[2],expectedFingerprint:a[3]});
 if(cmd==='run'&&a.length){const worker=openIpc('bank',{timeout:10000});try{const result=await worker.call('fox_command_run',{command:a.join(' ')}),entry=await ledger.checkpoint({scope:'production',label:'FOX checked command result',files:{'command-result.json':JSON.stringify(result,null,2)}});return {result,checkpoint:entry.hash};}finally{worker.close();}}
 throw Error('Unsupported or invalid command; use help.');
}
try{
 if(process.argv.length>2){say(await exec(process.argv.slice(2)));}
 else{const rl=createInterface({input:process.stdin,output:process.stdout});console.log('FOX Architects Terminal — type help or quit.');try{while(true){let line;try{line=await rl.question('fox> ');}catch{break;}if(!line||line.trim()==='quit')break;const trimmed=line.trim();if(trimmed.startsWith('run ')){try{say(await exec(['run',trimmed.slice(4)]));}catch(e){console.error(e.message);}continue;}const args=(trimmed.match(/"[^"]*"|[^\s]+/g)??[]).map(x=>x.startsWith('"')&&x.endsWith('"')?x.slice(1,-1):x);try{say(await exec(args));}catch(e){console.error(e.message);}}}finally{rl.close();}}
}catch(e){console.error(e.message);process.exitCode=1;}
