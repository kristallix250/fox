// SPDX-License-Identifier: AGPL-3.0-or-later
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
import {promptSecret} from './private-prompt.mjs';
import {initializeKeymaster,providerOnboarding,storeCredential,importExistingCredentials,removeCredential,unlockKeymaster,provisionCloudflareWorkersAI} from '../src/keymaster.mjs';
import {modelFromEnv,learningPoolFromEnv} from '../src/model-client.mjs';
import {startLeitstand} from '../src/leitstand.mjs';
import {runLearningEnsemble} from '../src/learning-ensemble.mjs';
import {runAutonomousLearning} from '../src/autonomy.mjs';
const dir=resolve(process.env.FOX_KEYMASTER_DIR??join(homedir(),'.config','fox-architects'));
const [cmd,...args]=process.argv.slice(2);
const emit=x=>console.log(JSON.stringify(x,null,2));
async function getPin(){return promptSecret('Private owner unlock code: ');}
function usage(){emit({commands:['providers','init <owner-label>','import <groq|xai|gemini|cloudflare|openai-compatible> ... --approve','add <provider> <reference> [https-origin] --approve','remove <reference> --approve','issue-cloudflare <account-id> <hours:1-72> --approve','list','chat','ensemble <contract.json> <workspace>','autonomous <manifest.json> <workspace>'],vault_location:dir,note:'Only the local terminal prompts for keys and PIN. No key values in command arguments. Store a separate permitted Cloudflare issuer under CLOUDFLARE_ISSUER_TOKEN to use issue-cloudflare.'});}
try{
 if(!cmd||cmd==='--help'){usage();}
 else if(cmd==='providers'&&!args.length)emit(providerOnboarding());
 else if(cmd==='init'&&args.length===1){const pin=await promptSecret('Private owner unlock code (16+ random digits or 20+ character passphrase): '),again=await promptSecret('Confirm: ');if(pin!==again)throw Error('Unlock codes do not match.');emit(await initializeKeymaster({directory:dir,pin,owner:args[0]}));}
 else if(cmd==='import'&&args.at(-1)==='--approve'){const pin=await getPin();emit(await importExistingCredentials({directory:dir,pin,providers:args.slice(0,-1),approved:true}));}
 else if(cmd==='add'&&args.at(-1)==='--approve'&&[3,4].includes(args.length)){const pin=await getPin(),token=await promptSecret('Provider credential (hidden, never printed): ',8192);emit(await storeCredential({directory:dir,pin,provider:args[0],name:args[1],origin:args.length===4?args[2]:undefined,token,approved:true}));}
 else if(cmd==='remove'&&args.length===2&&args[1]==='--approve')emit(await removeCredential({directory:dir,pin:await getPin(),name:args[0],approved:true}));
 else if(cmd==='issue-cloudflare'&&args.length===3&&args[2]==='--approve')emit(await provisionCloudflareWorkersAI({directory:dir,pin:await getPin(),account:args[0],hours:Number(args[1]),approved:true}));
 else if(['list','chat','ensemble','autonomous'].includes(cmd)){
  if((['list','chat'].includes(cmd)&&args.length)||(['ensemble','autonomous'].includes(cmd)&&args.length!==2))throw Error('Invalid command arguments.');
  const session=await unlockKeymaster(dir,await getPin(),{approved:true,expectedFingerprint:process.env.FOX_KEYMASTER_FINGERPRINT??null,expectedOwner:process.env.FOX_KEYMASTER_OWNER??null});
  try{
   if(cmd==='list')emit({owner:session.owner,fingerprint:session.fingerprint,credentials:session.list()});
   else if(cmd==='chat'){
    const model=modelFromEnv(process.env,{keymaster:session}),app=await startLeitstand(process.env.PORT===undefined?4173:Number(process.env.PORT),{model});console.log(app.url);
    // Session and model clients remain only in the local process until the owner stops it.
    await new Promise(ok=>{for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>app.close().then(ok));});
   }else{
    const data=await readFile(args[0]);if(data.length>500000)throw Error('Contract too large.');
    const config=learningPoolFromEnv(process.env,{keymaster:session}),runner=cmd==='ensemble'?runLearningEnsemble:runAutonomousLearning;
    const r=await runner({[cmd==='ensemble'?'contract':'manifest']:JSON.parse(data),directory:args[1],...config});emit({decision:r.decision,run_id:r.run_id,model_calls:r.model_calls,actual_tool_calls:r.actual_tool_calls});if(r.decision!=='PASS')process.exitCode=1;
   }
  }finally{session.close();}
 }else{usage();process.exitCode=2;}
}catch(e){console.error(e.message);process.exitCode=1;}
