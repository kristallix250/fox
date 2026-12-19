// SPDX-License-Identifier: AGPL-3.0-or-later
// Owner-only local credential broker. No secrets are exposed as MCP or model functions.
import {createMasterKey,proveMasterIdentity,protectCredentialBytes,openCredentialBytes,ownerKeyDirectory,readOwnerFile} from './architects-signing.mjs';
import {writeFile,rename,unlink,open} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {readSecretFile} from './model-client.mjs';
const VAULT='fox-credentials.bin';
const presets=Object.freeze({
 xai:{variable:'XAI_API_KEY',origin:'https://api.x.ai',onboarding:'https://console.x.ai/'},
 groq:{variable:'GROQ_API_KEY',origin:'https://api.groq.com',onboarding:'https://console.groq.com/keys'},
 gemini:{variable:'GEMINI_API_KEY',origin:'https://generativelanguage.googleapis.com',onboarding:'https://aistudio.google.com/apikey'},
 cloudflare:{variable:'CLOUDFLARE_API_TOKEN',origin:'https://api.cloudflare.com',onboarding:'https://dash.cloudflare.com/profile/api-tokens'},
 'openai-compatible':{variable:'FOX_MODEL_TOKEN',origin:'https://api.openai.com',onboarding:'https://platform.openai.com/api-keys'}
});
const validName=s=>typeof s==='string'&&/^[A-Z][A-Z0-9_]{0,80}$/.test(s);
const validToken=s=>typeof s==='string'&&s.length>0&&s.length<=8192&&!/[\x00-\x20\x7f]/.test(s);
const validLabel=s=>typeof s==='string'&&s.length>=1&&s.length<=80&&!/[\x00-\x1f\x7f]/.test(s);
const own=(o,k)=>Object.hasOwn(o,k);
function binding(provider,origin){
 if(!own(presets,provider))throw Error('Unsupported provider. Add an explicitly approved local adapter.');
 const p=presets[provider];if(provider!=='openai-compatible'){if(origin!==undefined&&origin!==p.origin)throw Error('Provider endpoint differs from approved origin.');return p.origin;}
 const url=new URL(origin??p.origin);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('OpenAI-compatible origin must be an explicit HTTPS origin without path or credentials.');return url.origin;
}
async function writeStore(dir,data,pin,initial=false){
 const plaintext=Buffer.from(JSON.stringify(data),'utf8'),file=join(dir,VAULT),tmp=join(dir,'.fox-vault-'+randomUUID());
 let sealed;try{if(plaintext.length>400000)throw Error('Vault exceeds safe size.');sealed=protectCredentialBytes(plaintext,pin);}finally{plaintext.fill(0);}
 if(initial){await writeFile(file,sealed,{mode:0o600,flag:'wx'});return;}
 try{await writeFile(tmp,sealed,{mode:0o600,flag:'wx'});await rename(tmp,file);}finally{await unlink(tmp).catch(()=>{});}
}
async function locked(dir,fn){const path=join(dir,'.keymaster.lock'),lock=await open(path,'wx',0o600);try{return await fn();}finally{await lock.close();await unlink(path);}}
async function readStore(dir,pin){
 const bytes=await readOwnerFile(join(dir,VAULT),{max:512000,privateFile:true}),plain=openCredentialBytes(bytes,pin);
 try{const data=JSON.parse(plain.toString('utf8'));if(data.version!==1||!validLabel(data.owner)||!(/^[a-f0-9]{64}$/).test(data.fingerprint)||!Array.isArray(data.entries)||data.entries.length>32)throw Error('Vault format invalid.');
 const ids=new Set();for(const e of data.entries){if(!validName(e.name)||ids.has(e.name)||!validToken(e.token)||binding(e.provider,e.origin)!==e.origin||!['inference','issuer'].includes(e.purpose??'inference')||(e.purpose==='issuer'&&(e.provider!=='cloudflare'||e.name!=='CLOUDFLARE_ISSUER_TOKEN')))throw Error('Vault credential binding invalid.');ids.add(e.name);}
 const proof=await proveMasterIdentity(dir,pin,data.fingerprint);return {data,proof};}finally{plain.fill(0);}
}
export async function initializeKeymaster({directory,pin,owner}){
 if(!validLabel(owner))throw Error('Choose a local owner identity label (1–80 characters).');
 let dir,identity;try{dir=await ownerKeyDirectory(directory);identity=await proveMasterIdentity(dir,pin);}catch(e){if(e.code!=='ENOENT')throw e;const key=await createMasterKey(directory,pin);dir=await ownerKeyDirectory(directory);identity={fingerprint:key.fingerprint};}
 await locked(dir,()=>writeStore(dir,{version:1,owner,fingerprint:identity.fingerprint,entries:[]},pin,true));
 return {decision:'READY',owner,fingerprint:identity.fingerprint,directory:dir,note:'Self-issued local identity. Provider authorization is separate.'};
}
export function providerOnboarding(){return Object.entries(presets).map(([provider,p])=>({provider,reference:p.variable,authorized_origin:p.origin,official_onboarding:p.onboarding,acquisition:'import already-authorized credential; provider account issuance requires its own consent and supported API/flow',status:'adapter ready'}));}
export async function storeCredential({directory,pin,provider,name,token,origin,approved=false,replace=false}){
 if(approved!==true||!validName(name)||!validToken(token))throw Error('Explicit owner approval, credential reference and valid token required.');
 const bound=binding(provider,origin),dir=await ownerKeyDirectory(directory);
 return locked(dir,async()=>{const {data}=await readStore(dir,pin),index=data.entries.findIndex(e=>e.name===name);
  if(index>=0&&replace!==true)throw Error('Credential reference already exists. Explicit replacement approval required.');
  if(index>=0&&(data.entries[index].provider!==provider||data.entries[index].origin!==bound))throw Error('Revocation and new reference are required to change a credential destination.');
  if(index<0&&data.entries.length>=32)throw Error('Vault credential count limit.');
  const purpose=name==='CLOUDFLARE_ISSUER_TOKEN'?'issuer':'inference';if(purpose==='issuer'&&provider!=='cloudflare')throw Error('Issuer token must be Cloudflare.');
  const entry={provider,name,origin:bound,token,purpose};if(index>=0)data.entries[index]=entry;else data.entries.push(entry);await writeStore(dir,data,pin);
  return {decision:'STORED',provider,name,origin:bound,owner:data.owner};});
}
export async function importExistingCredentials({directory,pin,providers,env=process.env,approved=false}){
 if(approved!==true||!Array.isArray(providers)||providers.length<1||providers.length>5||new Set(providers).size!==providers.length||providers.some(p=>!own(presets,p)))throw Error('Select and approve explicit provider references.');
 const dir=await ownerKeyDirectory(directory);
 // Only provider-specific declared references; no scanning environment names, accounts or arbitrary paths.
 return locked(dir,async()=>{const {data}=await readStore(dir,pin),results=[];
  for(const provider of providers){const p=presets[provider],direct=env[p.variable],file=env[p.variable+'_FILE'];if(direct&&file)throw Error('Choose exactly one source: '+p.variable);if(!direct&&!file){results.push({provider,status:'OWNER_ONBOARDING_REQUIRED',url:p.onboarding});continue;}
   const token=file?readSecretFile(file):direct;if(!validToken(token))throw Error('Invalid configured credential for '+provider);
   if(data.entries.some(e=>e.name===p.variable)){results.push({provider,status:'ALREADY_STORED'});continue;}
   if(data.entries.length>=32)throw Error('Vault credential count limit.');
   let origin=p.origin;if(provider==='openai-compatible'&&env.FOX_MODEL_URL)origin=binding(provider,new URL(env.FOX_MODEL_URL).origin);
   data.entries.push({provider,name:p.variable,origin,token,purpose:'inference'});results.push({provider,status:'IMPORTED',reference:p.variable});
  }
  if(results.some(r=>r.status==='IMPORTED'))await writeStore(dir,data,pin);return {owner:data.owner,results,note:'No credential values returned.'};});
}
export async function removeCredential({directory,pin,name,approved=false}){
 if(approved!==true||!validName(name))throw Error('Explicit approval required.');const dir=await ownerKeyDirectory(directory);
 return locked(dir,async()=>{const {data}=await readStore(dir,pin),before=data.entries.length;data.entries=data.entries.filter(e=>e.name!==name);if(before===data.entries.length)throw Error('Credential not found.');await writeStore(dir,data,pin);return {decision:'REMOVED_FROM_VAULT',name,note:'Revoke the actual token at its provider separately.'};});
}
export async function unlockKeymaster(directory,pin,{approved=false,expectedFingerprint=null,expectedOwner=null}={}){
 if(approved!==true)throw Error('Owner authorization required.');
 const dir=await ownerKeyDirectory(directory),{data}=await readStore(dir,pin);
 if(expectedFingerprint!==null&&expectedFingerprint!==data.fingerprint||expectedOwner!==null&&expectedOwner!==data.owner)throw Error('Trusted owner identity does not match the unlocked vault.');
 const entries=new Map(data.entries.map(x=>[x.name,x]));let closed=false;
 // The only credential release is into the trusted local provider adapter, bound to its destination.
 return Object.freeze({owner:data.owner,fingerprint:data.fingerprint,list(){if(closed)throw Error('Vault closed.');return [...entries.values()].map(({provider,name,origin,purpose,expires_on})=>({provider,name,origin,purpose:purpose??'inference',expires_on:expires_on??null}));},
  resolve(provider,name,endpoint){if(closed)throw Error('Vault closed.');const e=entries.get(name);if(!e||e.purpose==='issuer')throw Error('No approved inference credential in Key Master for '+name);if(e.expires_on&&Date.parse(e.expires_on)<=Date.now())throw Error('Credential expired; renew under owner approval.');const url=new URL(endpoint);if(url.username||url.password||url.protocol!=='https:'||url.origin!==e.origin||provider!==e.provider)throw Error('Credential destination mismatch.');return e.token;},
  close(){closed=true;entries.clear();data.entries.length=0;}
 });
}

// Real provider issuance adapter: only one account, one least-privilege Workers AI Read group, short expiry.
// The issuer credential is never available to inference, model tools, or chat. No live issuance in tests.
export async function provisionCloudflareWorkersAI({directory,pin,account,hours=24,approved=false,fetchImpl=fetch}){
 if(approved!==true||typeof account!=='string'||!/^[a-f0-9]{32}$/i.test(account)||!Number.isSafeInteger(hours)||hours<1||hours>72)throw Error('Explicit approval, Cloudflare account ID and 1–72 hour expiry required.');
 const dir=await ownerKeyDirectory(directory);
 return locked(dir,async()=>{const {data}=await readStore(dir,pin),issuer=data.entries.find(e=>e.provider==='cloudflare'&&e.name==='CLOUDFLARE_ISSUER_TOKEN'&&e.purpose==='issuer');
  if(!issuer)throw Error('Owner-authorized Cloudflare account token issuer required.');if(data.entries.some(e=>e.name==='CLOUDFLARE_API_TOKEN'))throw Error('Existing runtime token must be reviewed and removed before issuing another; no automatic replacement.');
  if(data.entries.length>=32)throw Error('Vault credential count limit.');
  const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/tokens';
  async function request(url,options){let r;try{r=await fetchImpl(url,{...options,headers:{Authorization:'Bearer '+issuer.token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw Error('Cloudflare issuance request failed; do not retry an uncertain create without checking provider account.');}
   if(!r.ok||!r.body)throw Error('Cloudflare denied issuance request (HTTP '+r.status+').');
   const reader=r.body.getReader(),pieces=[];let total=0;try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>1000000){await reader.cancel();throw Error('Cloudflare response size limit.');}pieces.push(Buffer.from(value));}}finally{reader.releaseLock();}
   let result;try{result=JSON.parse(Buffer.concat(pieces).toString('utf8'));}catch{throw Error('Cloudflare response invalid.');}if(result.success!==true)throw Error('Cloudflare denied request.');return result.result;
  }
  const groups=await request(base+'/permission_groups',{method:'GET'}),matches=Array.isArray(groups)?groups.filter(g=>g.name==='Workers AI Read'&&/^[a-f0-9]{32}$/i.test(g.id)):[];
  if(matches.length!==1)throw Error('Unambiguous Workers AI Read permission group unavailable. No token issued.');
  const expires=new Date(Date.now()+hours*3600000).toISOString();
  const result=await request(base,{method:'POST',body:JSON.stringify({name:'FOX-Keymaster-Workers-AI-'+randomUUID().slice(0,8),expires_on:expires,policies:[{effect:'allow',resources:{['com.cloudflare.api.account.'+account]:'*'},permission_groups:[{id:matches[0].id}]}]})});
  if(!result||!validToken(result.value)||typeof result.id!=='string'||!/^[a-f0-9]{32}$/i.test(result.id))throw Error('Provider did not return valid token metadata; inspect Cloudflare account before retry.');
  data.entries.push({provider:'cloudflare',name:'CLOUDFLARE_API_TOKEN',origin:'https://api.cloudflare.com',token:result.value,purpose:'inference',provider_id:result.id,expires_on:expires});
  try{await writeStore(dir,data,pin);}catch{throw Error('Token was issued but vault save failed. Revoke token ID '+result.id+' at Cloudflare before retrying.');}
  return {decision:'ISSUED_AND_VAULTED',provider:'cloudflare',reference:'CLOUDFLARE_API_TOKEN',scope:'Workers AI Read on one approved account',expires_on:expires,provider_token_id:result.id};
 });
}
