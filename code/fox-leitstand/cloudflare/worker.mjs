// SPDX-License-Identifier: AGPL-3.0-or-later
import {gaming} from './gaming.mjs';
import {check,Invalid} from './schema.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function auth(req,token){
 if(typeof token!=='string'||token.length<32)return false;
 const a=req.headers.get('authorization')??'',expected='Bearer '+token;
 if(a.length>512)return false;
 const enc=new TextEncoder(),[x,y]=await Promise.all([a,expected].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));
 const u=new Uint8Array(x),v=new Uint8Array(y);let diff=0;for(let i=0;i<u.length;i++)diff|=u[i]^v[i];return diff===0;
}
async function boundedJSON(req){
 if(!req.body)throw new Invalid('Body required.');
 const length=Number(req.headers.get('content-length'));if(length>32768)throw new Invalid('Body too large.');
 const reader=req.body.getReader(),pieces=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>32768){await reader.cancel();throw new Invalid('Body too large.');}pieces.push(value);}
  const data=new Uint8Array(total);let offset=0;for(const p of pieces){data.set(p,offset);offset+=p.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
 }finally{reader.releaseLock();}
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(req.method==='GET'&&path==='/health')return json({service:'FOX Gaming',status:'online',tools_configured:!!env.FOX_GAMING_TOKEN&&env.FOX_GAMING_TOKEN.length>=32});
 if(!await auth(req,env.FOX_GAMING_TOKEN))return json({error:'Unauthorized'},401);
 if(req.method==='GET'&&path==='/tools')return json({tools:Object.entries(gaming).map(([name,t])=>({name,description:t.description,inputSchema:t.inputSchema}))});
 if(req.method!=='POST'||path!=='/run')return json({error:'Not found'},404);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required'},415);
 try{
  const body=await boundedJSON(req);if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['tool','args'].includes(k))||typeof body.tool!=='string'||!Object.hasOwn(gaming,body.tool))throw new Invalid('Unknown tool.');
  const t=gaming[body.tool];return json({result:t.run(check(t.inputSchema,body.args??{}))});
 }catch(e){return json({error:e instanceof Invalid?e.message:e instanceof SyntaxError?'Invalid JSON':'Tool error'},400);}
}};
