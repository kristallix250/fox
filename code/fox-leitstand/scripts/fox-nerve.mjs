// SPDX-License-Identifier: AGPL-3.0-or-later
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {randomBytes,createHash} from 'node:crypto';
import {promptSecret} from './private-prompt.mjs';
import {readOwnerFile} from '../src/architects-signing.mjs';
import {initializeMemory,openMemory,restoreMemory,practiceQuest,runNerveChain,reasonWithMemory,watchMemory} from '../src/nervous-system.mjs';
import {unlockKeymaster} from '../src/keymaster.mjs';
import {modelConfigured,modelFromEnv,learningPoolFromEnv} from '../src/model-client.mjs';
import {startLeitstand} from '../src/leitstand.mjs';
import {runReleaseChain,assessMarket} from '../src/eminence.mjs';
import {readPrivateLegalProfile} from '../src/legal-profile.mjs';
import {verifyProvider} from '../src/provider-check.mjs';
import {runAutonomousLearning} from '../src/autonomy.mjs';
const dir=process.env.FOX_NERVE_DIR??join(homedir(),'.fox-nerve'),keyDirectory=process.env.FOX_KEYMASTER_DIR??join(homedir(),'.config','fox-architects'),expectedFingerprint=process.env.FOX_KEYMASTER_FINGERPRINT??null;
const argv=process.argv.slice(2),cmd=argv.shift(),approved=argv.includes('--approve'),externalApproved=argv.includes('--external-approve'),useKeymaster=argv.includes('--keymaster');
const args=argv.filter(x=>!['--approve','--external-approve','--keymaster'].includes(x));
const packageRoot=fileURLToPath(new URL('../',import.meta.url));
function fixedRegression(){
 return new Promise(ok=>{const start=performance.now(),env={PATH:process.env.PATH??'',HOME:homedir(),TMPDIR:process.env.TMPDIR??'',LANG:'C',LC_ALL:'C'},child=spawn(process.execPath,['--test'],{cwd:packageRoot,env,stdio:['ignore','pipe','pipe'],shell:false});let output='',done=false;
 const finish=(code)=>{if(done)return;done=true;clearTimeout(timer);const tests=Number(/(?:ℹ|#) tests (\d+)/.exec(output)?.[1]??0),pass=Number(/(?:ℹ|#) pass (\d+)/.exec(output)?.[1]??0),fail=Number(/(?:ℹ|#) fail (\d+)/.exec(output)?.[1]??0);ok({decision:code===0&&tests>0&&pass===tests&&fail===0?'PASS':'FAIL',tests,pass,fail,exit_code:code,elapsed_ms:Math.round(performance.now()-start),output_sha256:createHash('sha256').update(output).digest('hex')});};
 const timer=setTimeout(()=>{child.kill('SIGKILL');finish(null);},180000);
 for(const stream of [child.stdout,child.stderr])stream.on('data',c=>{output+=c.toString();if(output.length>1000000){child.kill('SIGKILL');finish(null);}});
 child.on('error',()=>finish(null));child.on('close',finish);
 });
}
const emit=x=>console.log(JSON.stringify(x,null,2));
const read=async(path,max=128000)=>JSON.parse((await readOwnerFile(resolve(path),{max})).toString('utf8'));
const usage=()=>console.log('FOX Nerve (owner-only; no PIN in args)\ninit --approve | import FILE --approve | recall QUERY | verify | trace ID\nchain COMMAND QUERY --approve | practice COMPETENCE [relaxed|normal|challenge] --approve\ncheck-grok --approve --external-approve [--keymaster] | release REVIEW_CONFIG LEDGER --approve [--external-approve --keymaster] | market CONTRACT --approve | watch [CHECKS] [INTERVAL_MS] --approve | anchor FILE --approve | backup NEWDIR --approve | restore BACKUP NEWDIR ANCHOR --approve\nchat --approve [--keymaster] | reason QUESTION_FILE IDS_FILE --approve --external-approve [--keymaster]\nautonomous MANIFEST WORKDIR --approve --external-approve [--keymaster]\nSet FOX_NERVE_ANCHOR to an independently kept signed anchor for rollback detection.');
const arity=(min,max=min)=>{if(args.length<min||args.length>max)throw Error('Invalid command arguments.');};
let mem,vault;
try{
 if(!cmd||['help','--help'].includes(cmd)){usage();}
 else{
  if(!['init','import','recall','verify','trace','chain','practice','watch','anchor','backup','restore','chat','reason','autonomous','check-grok','release','market'].includes(cmd))throw Error('Unknown command.');
  if(!approved&&!['recall','verify','trace'].includes(cmd))throw Error('Use --approve for this owner action.');
  if(['reason','autonomous','check-grok'].includes(cmd)&&!externalApproved)throw Error('External data sharing requires --external-approve.');
  const pin=await promptSecret('FOX Master-PIN / passphrase: ');
  const anchor=process.env.FOX_NERVE_ANCHOR?await read(process.env.FOX_NERVE_ANCHOR,16000):null;
  if(cmd==='init'){arity(0);emit(await initializeMemory({directory:dir,keyDirectory,pin,approved}));}
  else if(cmd==='restore'){arity(3);emit(await restoreMemory({backup:args[0],destination:args[1],keyDirectory,pin,approved,anchor:await read(args[2],16000),expectedFingerprint}));}
  else{
   mem=await openMemory({directory:dir,keyDirectory,pin,approved:true,expectedFingerprint,anchor});
   if(cmd==='verify'){arity(0);emit(await mem.verify());}
   else if(cmd==='recall'){arity(0,1);emit(await mem.recall({query:args[0]??''}));}
   else if(cmd==='trace'){arity(1);emit(await mem.trace(args[0]));}
   else if(cmd==='import'){arity(1);const events=await read(args[0]);if(!Array.isArray(events))throw Error('Expected array of memory events.');emit(await mem.appendMany(events.map(e=>({...e,approved:true}))));}
   else if(cmd==='chain'){arity(1,2);const r=await runNerveChain({memory:mem,command:args[0],query:args[1]??'',approved});emit(r);if(r.decision==='FAIL')process.exitCode=1;}
   else if(cmd==='market'){arity(1);const result=await assessMarket({contract:await read(args[0],128000),approved});const event=await mem.remember({scope:'automation',kind:'result',text:'Market and user review '+result.decision+'; contract '+result.contract_hash,source:'FOX market calculations on owner-supplied evidence',tags:['market','design','user'],approved:true});emit({...result,memory_event:event.ids[0]});if(result.decision!=='PASS_SUPPLIED_EVIDENCE')process.exitCode=1;}
   else if(cmd==='practice'){arity(1,2);emit(await practiceQuest({memory:mem,competence:args[0],pace:args[1],approved}));}
   else if(cmd==='watch'){arity(0,2);const controller=new AbortController(),stop=()=>controller.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);try{const r=await watchMemory({memory:mem,checks:args[0]===undefined?12:Number(args[0]),intervalMs:args[1]===undefined?5000:Number(args[1]),approved,signal:controller.signal,onCheck:emit});emit(r);if(r.decision==='ISOLATED')process.exitCode=1;}finally{process.off('SIGINT',stop);process.off('SIGTERM',stop);}}
   else if(cmd==='anchor'){arity(1);const a=await mem.anchor({pin,approved});await writeFile(resolve(args[0]),JSON.stringify(a,null,2)+'\n',{mode:0o600,flag:'wx'});emit({decision:'SIGNED',count:a.entry.count,head:a.entry.head,note:'Retain independently of the memory and its backups.'});}
   else if(cmd==='backup'){arity(1);emit(await mem.backup({destination:args[0],approved}));}
   else{
    if(useKeymaster)vault=await unlockKeymaster(keyDirectory,pin,{approved:true,expectedFingerprint});
    if(cmd==='chat'){
     arity(0);const model=useKeymaster||modelConfigured()?modelFromEnv(process.env,{keymaster:vault??null}):null;
     const memoryAccessToken=randomBytes(32).toString('hex'),app=await startLeitstand(process.env.PORT===undefined?4173:Number(process.env.PORT),{model,memory:mem,memoryAccessToken});
     console.log(app.url+'\nEinmaliger Gedächtniszugang (nur lokal, nicht teilen): '+memoryAccessToken);
     await new Promise(ok=>{for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close().then(ok));});
    }else if(cmd==='release'){arity(2);const cfg=await read(args[0],32000);if(!cfg||typeof cfg!=='object'||Array.isArray(cfg)||Object.keys(cfg).some(k=>!['market_contract','legal_profile','signature','owner_reviewed','runs','max_cycles','budget_ms'].includes(k)))throw Error('Invalid release review configuration.');
     const marketContract=cfg.market_contract?await read(cfg.market_contract,128000):null,legalProfile=cfg.legal_profile?await readPrivateLegalProfile(cfg.legal_profile):{};
     const model=externalApproved?modelFromEnv({...process.env,FOX_MODEL_PROFILE:'',FOX_MODEL_PROVIDER:'xai',FOX_MODEL_NAME:process.env.FOX_GROK_MODEL??'grok-4.7'},{keymaster:vault??null}):null;
     const r=await runReleaseChain({memory:mem,manifestPath:join(packageRoot,'FOX-ARCHITECTS-SIGNABLE.json'),ledgerDirectory:args[1],fullRegression:fixedRegression,marketContract,legalProfile,signature:cfg.signature,model,grokApproved:externalApproved,ownerReviewed:cfg.owner_reviewed===true,approved,runs:cfg.runs??10,maxCycles:cfg.max_cycles??2,budgetMs:cfg.budget_ms??10});emit(r);if(r.decision!=='READY_FOR_MANUAL_RELEASE_REVIEW')process.exitCode=1;
    }else if(cmd==='check-grok'){arity(0);const model=modelFromEnv({...process.env,FOX_MODEL_PROFILE:'',FOX_MODEL_PROVIDER:'xai',FOX_MODEL_NAME:process.env.FOX_GROK_MODEL??'grok-4.7'},{keymaster:vault??null});const r=await verifyProvider(model);const event=await mem.remember({scope:'automation',kind:'result',text:'Grok provider live replay check: '+r.decision+'; result SHA-256 '+createHash('sha256').update(JSON.stringify(r)).digest('hex'),source:'FOX live provider check',tags:['grok','provider','verification'],approved:true});emit({...r,memory_event:event.ids[0]});if(r.decision!=='PASS')process.exitCode=1;}
    else if(cmd==='reason'){arity(2);const q=await read(args[0],12000),ids=await read(args[1],12000),model=modelFromEnv(process.env,{keymaster:vault??null});emit(await reasonWithMemory({memory:mem,model,question:q.question,ids,approved,externalApproved}));}
    else if(cmd==='autonomous'){
     arity(2);const manifest=await read(args[0],500000),config=learningPoolFromEnv(process.env,{keymaster:vault??null}),start=await mem.verify();
     const r=await runAutonomousLearning({manifest,directory:args[1],...config});const digest=createHash('sha256').update(JSON.stringify(r)).digest('hex');
     const e=await mem.remember({scope:'automation',kind:'result',text:'Approved autonomous exam '+r.decision+'; '+r.actual_tool_calls+' actual tool calls, '+r.model_calls+' model calls; report SHA-256 '+digest,source:'FOX autonomous learning examination',tags:['learning','exam','autonomy'],approved:true});
     emit({decision:r.decision,run_id:r.run_id,model_calls:r.model_calls,actual_tool_calls:r.actual_tool_calls,previous_head:start.head,memory_event:e.ids[0]});if(r.decision!=='PASS')process.exitCode=1;
    }
   }
  }
 }
}catch(e){console.error(e.message);process.exitCode=1;}finally{mem?.close();vault?.close();}
