// SPDX-License-Identifier: AGPL-3.0-or-later
// Explicit operator-selected inference providers; no credential storage or implicit purchases.
import {readFileSync,lstatSync,openSync,fstatSync,closeSync,constants} from 'node:fs';
import {resolve} from 'node:path';
export class ProviderError extends Error{
 constructor(message,{status=null,transient=false}={}){super(message);this.name='ProviderError';this.status=status;this.transient=transient;}
}
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validName=x=>typeof x==='string'&&x.trim()&&x.length<=200&&!/[\x00-\x1f]/.test(x);
function tokenCheck(t,required=false){
 if(t===undefined&&!required)return undefined;
 if(typeof t!=='string'||!t.trim()||t.length>8192||/[\x00-\x20\x7f]/.test(t))throw Error('Missing or invalid provider token. Set the designated environment variable or private token file.');
 return t;
}
export function readSecretFile(path){
 const p=resolve(path),s=lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>8192||(s.mode&0o077)!==0||(typeof process.getuid==='function'&&s.uid!==process.getuid()))throw Error('Token file must be a private regular file owned by the operator (chmod 600).');
 const fd=openSync(p,constants.O_RDONLY|constants.O_NOFOLLOW);try{const current=fstatSync(fd);if(!current.isFile()||current.ino!==s.ino||current.dev!==s.dev||current.size>8192||(current.mode&0o077)!==0)throw Error('Token file changed during open.');return tokenCheck(readFileSync(fd,'utf8').trim(),true);}finally{closeSync(fd);}
}
function secret(env,name,fileName){
 const direct=env[name],file=env[fileName];if(direct&&file)throw Error('Choose exactly one secret source for '+name+'.');return file?readSecretFile(file):direct;
}
function validateOptions(name,timeout,maxTokens){if(!validName(name))throw Error('Set FOX_MODEL_NAME to an installed or authorized model.');if(!Number.isSafeInteger(timeout)||timeout<1000||timeout>120000)throw Error('Invalid inference timeout.');if(!Number.isSafeInteger(maxTokens)||maxTokens<64||maxTokens>8192)throw Error('Invalid output token budget.');}
async function requestJson(fetchImpl,url,options,timeout,maxBytes=256000){
 let response;
 try{response=await fetchImpl(url,{...options,redirect:'error',signal:AbortSignal.timeout(timeout)});}
 catch(e){throw new ProviderError('Inference transport failed.',{transient:['TimeoutError','AbortError'].includes(e?.name)});}
 if(!response.ok){await response.body?.cancel();throw new ProviderError('Inference HTTP '+response.status,{status:response.status,transient:[408,429,502,503,504].includes(response.status)});}
 if(!response.body)throw new ProviderError('Empty inference response.');
 const parts=[];let size=0;try{for await(const part of response.body){size+=part.byteLength;if(size>maxBytes)throw new ProviderError('Inference response exceeds limit.');parts.push(Buffer.from(part));}}catch(e){if(e instanceof ProviderError)throw e;throw new ProviderError('Inference response transport interrupted.',{transient:['TimeoutError','AbortError'].includes(e?.name)});}
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw new ProviderError('Provider returned invalid JSON.');}
}
function modelObject(text){
 if(typeof text!=='string'||!text.trim()||text.length>64000)throw new ProviderError('Missing or oversized model response.');
 try{const parsed=JSON.parse(text);if(!plain(parsed))throw Error();return parsed;}catch{throw new ProviderError('Model did not return a JSON object.');}
}
function payloadLimit(body){const s=JSON.stringify(body);if(Buffer.byteLength(s)>240000)throw Error('Model request exceeds limit.');return s;}
function urlCheck(url){const endpoint=new URL(url);if(endpoint.username||endpoint.password||endpoint.hash||endpoint.search||!(endpoint.protocol==='https:'||endpoint.protocol==='http:'&&['127.0.0.1','[::1]','localhost'].includes(endpoint.hostname)))throw Error('Use HTTPS or a loopback HTTP endpoint without credentials in URL.');return endpoint;}
export function createModelClient({url='http://127.0.0.1:11434/v1/chat/completions',name,token,timeout=30000,maxTokens=4096,provider='openai-compatible',jsonMode=false,fetchImpl=fetch}={}){
 const endpoint=urlCheck(url);validateOptions(name,timeout,maxTokens);token=tokenCheck(token,provider==='groq'||provider==='cloudflare');if(provider==='groq'&&endpoint.href!=='https://api.groq.com/openai/v1/chat/completions')throw Error('Groq token must only be sent to api.groq.com.');
 const identity=endpoint.origin+endpoint.pathname+'#'+name;
 return Object.freeze({identity,provider,name,async json(system,data){
  const payload=payloadLimit({model:name,messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(data)}],stream:false,temperature:0,...(provider==='groq'?{max_completion_tokens:maxTokens,reasoning_effort:name.startsWith('openai/gpt-oss-')?'low':undefined}:{max_tokens:maxTokens}),...(jsonMode?{response_format:{type:'json_object'}}:{})});
  const result=await requestJson(fetchImpl,endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:payload},timeout);
  const c=result.choices?.[0];if(c?.finish_reason==='length')throw new ProviderError('Model output token limit reached.');
  return modelObject(c?.message?.content);
 }});
}
export function createGroqClient({name='openai/gpt-oss-20b',token,timeout=30000,maxTokens=4096,fetchImpl=fetch}={}){
 const api='https://api.groq.com/openai/v1';token=tokenCheck(token,true);
 const client=createModelClient({url:api+'/chat/completions',name,token,timeout,maxTokens,provider:'groq',jsonMode:true,fetchImpl});
 return Object.freeze({...client,async complete({messages,tools=[]}){
  if(!Array.isArray(messages)||messages.length<1||messages.length>36||!Array.isArray(tools)||tools.length>60)throw Error('Invalid bounded native tool request.');
  const payload=payloadLimit({model:name,messages,stream:false,temperature:0,max_completion_tokens:maxTokens,...(name.startsWith('openai/gpt-oss-')?{reasoning_effort:'low'}:{}),...(tools.length?{tools,tool_choice:'auto'}:{})});
  const result=await requestJson(fetchImpl,new URL(api+'/chat/completions'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:payload},timeout);
  const c=result.choices?.[0],m=c?.message;if(!m||c.finish_reason==='length')throw new ProviderError('Native tool response did not complete.');
  const calls=m.tool_calls??[];if(!Array.isArray(calls)||calls.length>6)throw new ProviderError('Invalid native tool calls.');
  const seen=new Set(),tool_calls=calls.map(call=>{
   if(!plain(call)||call.type!=='function'||typeof call.id!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(call.id)||seen.has(call.id)||!plain(call.function)||!validName(call.function.name)||typeof call.function.arguments!=='string'||call.function.arguments.length>64000)throw new ProviderError('Invalid native function call.');
   seen.add(call.id);return {id:call.id,type:'function',function:{name:call.function.name,arguments:call.function.arguments}};
  });
  const content=m.content??null;if(content!==null&&(typeof content!=='string'||content.length>24000))throw new ProviderError('Invalid native content.');
  if(!tool_calls.length&&(!content||!content.trim()))throw new ProviderError('Empty native response.');
  return {role:'assistant',content,...(tool_calls.length?{tool_calls}:{})};
 },async models(){
  const data=await requestJson(fetchImpl,new URL(api+'/models'),{method:'GET',headers:{Authorization:'Bearer '+token}},timeout,512000);
  if(!Array.isArray(data.data))throw new ProviderError('Unexpected Groq model list.');
  return data.data.filter(m=>validName(m.id)&&m.active!==false).map(m=>({id:m.id,active:m.active!==false})).sort((a,b)=>a.id.localeCompare(b.id));
 }});
}
// xAI/Grok is distinct from Groq; use the official stateless Responses interface.
export function createGrokClient({name='grok-4.7',token,timeout=30000,maxTokens=4096,fetchImpl=fetch}={}){
 validateOptions(name,timeout,maxTokens);token=tokenCheck(token,true);
 const endpoint=new URL('https://api.x.ai/v1/responses');
 return Object.freeze({identity:endpoint.href+'#'+name,provider:'xai',name,async json(system,data){
  const payload=payloadLimit({model:name,input:[{role:'system',content:system+' Return exactly one JSON object.'},{role:'user',content:JSON.stringify(data)}],store:false,stream:false,max_output_tokens:maxTokens,text:{format:{type:'json_object'}}});
  const result=await requestJson(fetchImpl,endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:payload},timeout,1000000);
  if(result.status!=='completed'||result.error||!Array.isArray(result.output))throw new ProviderError('Grok did not complete the response.');
  const output=result.output.filter(x=>x.type==='message'&&x.role==='assistant'&&x.status==='completed').flatMap(x=>Array.isArray(x.content)?x.content:[]).filter(x=>x.type==='output_text'&&typeof x.text==='string').map(x=>x.text).join('');
  return modelObject(output);
 }});
}
export function createGeminiClient({name,token,timeout=30000,maxTokens=4096,fetchImpl=fetch}={}){
 validateOptions(name,timeout,maxTokens);token=tokenCheck(token,true);const model=name.replace(/^models\//,'');if(!/^[A-Za-z0-9._-]{1,160}$/.test(model))throw Error('Invalid Gemini model ID.');
 const endpoint=new URL('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent');
 return Object.freeze({identity:endpoint.origin+endpoint.pathname,provider:'gemini',name:model,async json(system,data){
  const payload=payloadLimit({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:JSON.stringify(data)}]}],generationConfig:{temperature:0,maxOutputTokens:maxTokens,responseMimeType:'application/json'}});
  const r=await requestJson(fetchImpl,endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':token},body:payload},timeout);
  const c=r.candidates?.[0];if(c?.finishReason&&c.finishReason!=='STOP')throw new ProviderError('Gemini did not complete the response.');
  return modelObject(c?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join(''));
 }});
}
export function createCloudflareClient({account,name,token,timeout=30000,maxTokens=4096,fetchImpl=fetch}={}){
 if(typeof account!=='string'||!/^[a-f0-9]{32}$/i.test(account))throw Error('Set a valid Cloudflare account ID.');
 return createModelClient({url:'https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/v1/chat/completions',name,token,timeout,maxTokens,provider:'cloudflare',fetchImpl});
}
export function createProviderRouter(clients){
 if(!Array.isArray(clients)||clients.length<1||clients.length>5||clients.some(c=>!c||typeof c.json!=='function'||!validName(c.identity)))throw Error('Invalid provider route.');
 const ids=clients.map(c=>c.identity);if(new Set(ids).size!==ids.length)throw Error('Duplicate provider.');
 return Object.freeze({identity:'route:'+ids.join('|'),provider:'explicit-fallback',async json(system,data){
  let last;for(const c of clients){try{return await c.json(system,data);}catch(e){last=e;if(!(e instanceof ProviderError&&e.transient))throw e;}}throw last;
 }});
}
function fromProfile(p,env,fetchImpl,keymaster=null){
 if(!plain(p)||Object.keys(p).some(k=>!['provider','model','url','account','token_env','token_file_env','timeout_ms','max_tokens'].includes(k)))throw Error('Invalid provider profile.');
 const key=p.token_env,file=p.token_file_env;if(key!==undefined&&!/^[A-Z][A-Z0-9_]{0,80}$/.test(key)||file!==undefined&&!/^[A-Z][A-Z0-9_]{0,80}$/.test(file))throw Error('Invalid secret reference.');
 const endpoints={xai:'https://api.x.ai',groq:'https://api.groq.com',gemini:'https://generativelanguage.googleapis.com',cloudflare:'https://api.cloudflare.com','openai-compatible':p.url??'http://127.0.0.1:11434/v1/chat/completions'};
 const defaultRefs={xai:'XAI_API_KEY',groq:'GROQ_API_KEY',gemini:'GEMINI_API_KEY',cloudflare:'CLOUDFLARE_API_TOKEN','openai-compatible':'FOX_MODEL_TOKEN'};
 const token=keymaster?keymaster.resolve(p.provider,key??defaultRefs[p.provider],endpoints[p.provider]):secret(env,key??'FOX_PROFILE_UNUSED_TOKEN',file??'FOX_PROFILE_UNUSED_FILE'),opts={name:p.model,token,timeout:p.timeout_ms??30000,maxTokens:p.max_tokens??4096,fetchImpl};
 if(p.provider==='xai')return createGrokClient(opts);
 if(p.provider==='groq')return createGroqClient(opts);
 if(p.provider==='gemini')return createGeminiClient(opts);
 if(p.provider==='cloudflare')return createCloudflareClient({...opts,account:p.account});
 if(p.provider==='openai-compatible')return createModelClient({...opts,url:p.url});
 throw Error('Unknown provider profile.');
}
export function modelConfigured(env=process.env){return Boolean(env.FOX_MODEL_PROFILE||env.FOX_MODEL_PROVIDER||env.FOX_MODEL_NAME||env.GROQ_API_KEY||env.GROQ_API_KEY_FILE||env.XAI_API_KEY||env.XAI_API_KEY_FILE);}
export function modelFromEnv(env=process.env,{fetchImpl=fetch,keymaster=null}={}){
 if(env.FOX_MODEL_PROFILE){const path=resolve(env.FOX_MODEL_PROFILE),s=lstatSync(path);if(!s.isFile()||s.size>32000)throw Error('Invalid model profile file.');const p=JSON.parse(readFileSync(path,'utf8'));if(!plain(p)||Object.keys(p).some(k=>!['providers','allow_cross_provider_fallback'].includes(k))||!Array.isArray(p.providers)||p.providers.length<1||p.providers.length>5)throw Error('Invalid model routing configuration.');if(p.providers.length>1&&p.allow_cross_provider_fallback!==true)throw Error('Explicit cross-provider data sharing approval is required.');const clients=p.providers.map(x=>fromProfile(x,env,fetchImpl,keymaster));return clients.length>1?createProviderRouter(clients):clients[0];}
 const provider=env.FOX_MODEL_PROVIDER??(keymaster||env.GROQ_API_KEY||env.GROQ_API_KEY_FILE?'groq':env.XAI_API_KEY||env.XAI_API_KEY_FILE?'xai':'openai-compatible'),opts={name:env.FOX_MODEL_NAME,timeout:env.FOX_MODEL_TIMEOUT?Number(env.FOX_MODEL_TIMEOUT):30000,maxTokens:env.FOX_MODEL_MAX_TOKENS?Number(env.FOX_MODEL_MAX_TOKENS):4096,fetchImpl};
 if(provider==='xai')return createGrokClient({...opts,token:keymaster?keymaster.resolve(provider,'XAI_API_KEY','https://api.x.ai'):secret(env,'XAI_API_KEY','XAI_API_KEY_FILE')});
 if(provider==='groq')return createGroqClient({...opts,token:keymaster?keymaster.resolve(provider,'GROQ_API_KEY','https://api.groq.com'):secret(env,'GROQ_API_KEY','GROQ_API_KEY_FILE')});
 if(provider==='gemini')return createGeminiClient({...opts,token:keymaster?keymaster.resolve(provider,'GEMINI_API_KEY','https://generativelanguage.googleapis.com'):secret(env,'GEMINI_API_KEY','GEMINI_API_KEY_FILE')});
 if(provider==='cloudflare')return createCloudflareClient({...opts,account:env.FOX_CF_ACCOUNT_ID,token:keymaster?keymaster.resolve(provider,'CLOUDFLARE_API_TOKEN','https://api.cloudflare.com'):secret(env,'CLOUDFLARE_API_TOKEN','CLOUDFLARE_API_TOKEN_FILE')});
 if(provider==='openai-compatible')return createModelClient({...opts,url:env.FOX_MODEL_URL,token:keymaster?keymaster.resolve(provider,'FOX_MODEL_TOKEN',env.FOX_MODEL_URL??'http://127.0.0.1:11434/v1/chat/completions'):secret(env,'FOX_MODEL_TOKEN','FOX_MODEL_TOKEN_FILE')});
 throw Error('Unknown FOX_MODEL_PROVIDER.');
}

// Separate approval for parallel learning: no automatic scanning of credentials.
export function learningPoolFromEnv(env=process.env,{fetchImpl=fetch,keymaster=null}={}){
 const path=env.FOX_LEARNING_PROFILE;if(!path)throw Error('Set FOX_LEARNING_PROFILE to an explicitly approved non-secret provider configuration.');
 const s=lstatSync(resolve(path));if(!s.isFile()||s.size>32000)throw Error('Invalid learning profile file.');
 const p=JSON.parse(readFileSync(resolve(path),'utf8'));
 if(!plain(p)||Object.keys(p).some(k=>!['providers','allow_parallel_learning','max_requests','max_parallel'].includes(k))||p.allow_parallel_learning!==true||!Array.isArray(p.providers)||p.providers.length<1||p.providers.length>5||!Number.isSafeInteger(p.max_requests)||p.max_requests<1||p.max_requests>200||!Number.isSafeInteger(p.max_parallel)||p.max_parallel<1||p.max_parallel>4)throw Error('Explicit parallel learning approval and finite request limits required.');
 const clients=p.providers.map(x=>fromProfile(x,env,fetchImpl,keymaster));
 if(new Set(clients.map(c=>c.identity)).size!==clients.length)throw Error('Duplicate learning provider/model.');
 return {clients,maxRequests:p.max_requests,maxParallel:p.max_parallel,approved:true};
}
