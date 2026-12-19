// SPDX-License-Identifier: AGPL-3.0-or-later
// Explicit operator-selected inference endpoint. No implicit API or billing.
export function createModelClient({url,name,token,timeout=30000}={}){
 const endpoint=new URL(url??'http://127.0.0.1:11434/v1/chat/completions');
 if(endpoint.username||endpoint.password||endpoint.hash||endpoint.search||!(endpoint.protocol==='https:'||endpoint.protocol==='http:'&&['127.0.0.1','[::1]','localhost'].includes(endpoint.hostname)))throw Error('Use HTTPS or a loopback HTTP endpoint without credentials in URL.');
 if(typeof name!=='string'||!name.trim()||name.length>200)throw Error('Set FOX_MODEL_NAME to an installed or authorized model.');
 if(!Number.isSafeInteger(timeout)||timeout<1000||timeout>120000)throw Error('Invalid inference timeout.');
 if(token!==undefined&&(typeof token!=='string'||token.length>8192||/[\r\n]/.test(token)))throw Error('Invalid token.');
 return Object.freeze({identity:endpoint.origin+endpoint.pathname+'#'+name,async json(system,data){
  const payload=JSON.stringify({model:name,messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(data)}],stream:false,temperature:0,max_tokens:4096});
  if(Buffer.byteLength(payload)>240000)throw Error('Model request exceeds limit.');
  const response=await fetch(endpoint,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:payload,signal:AbortSignal.timeout(timeout)});
  if(!response.ok){await response.body?.cancel();throw Error('Inference HTTP '+response.status);}
  if(!response.body)throw Error('Empty inference response.');
  const parts=[];let size=0;
  for await(const part of response.body){size+=part.byteLength;if(size>256000)throw Error('Inference response exceeds limit.');parts.push(Buffer.from(part));}
  const parsed=JSON.parse(Buffer.concat(parts).toString('utf8')),message=parsed.choices?.[0]?.message?.content;
  if(typeof message!=='string'||message.length>64000)throw Error('Invalid model message.');
  return JSON.parse(message);
 }});
}
export function modelFromEnv(env=process.env){return createModelClient({url:env.FOX_MODEL_URL,name:env.FOX_MODEL_NAME,token:env.FOX_MODEL_TOKEN});}
