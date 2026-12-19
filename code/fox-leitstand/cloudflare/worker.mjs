// SPDX-License-Identifier: AGPL-3.0-or-later
import {gaming} from './gaming.mjs';
import {gamingExtra} from './gaming-extra.mjs';
import {marketingSpecialist} from './marketing-specialist.mjs';
import {technology} from './technology.mjs';
import {film} from './film.mjs';
import {series} from './series.mjs';
import {check,Invalid} from './schema.mjs';
import {gamingDeep,marketingDeep,technologyDeep,filmDeep,seriesDeep} from './deep-tools.mjs';
import {masteryTools} from './mastery.mjs';
import {remoteMcp} from './mcp-http.mjs';
import {bankTools} from './capability-bank.mjs';
const specialists=Object.freeze({gaming:{...gaming,...gamingExtra,...gamingDeep,...masteryTools('gaming')},marketing:{...marketingSpecialist,...marketingDeep,...masteryTools('marketing')},technology:{...technology,...technologyDeep,...masteryTools('technology')},film:{...film,...filmDeep,...masteryTools('film')},series:{...series,...seriesDeep,...masteryTools('series')}});
const edgeRegistry=role=>({list:()=>Object.entries(specialists[role]??{}).map(([name,t])=>({name,description:t.description,inputSchema:t.inputSchema})),call:(name,args)=>{const t=specialists[role]?.[name];if(!t||!Object.hasOwn(specialists[role],name))throw new Invalid('Unknown specialist tool.');return t.run(check(t.inputSchema,args));}});
const domains=Object.freeze({...specialists,bank:bankTools(edgeRegistry,Object.keys(specialists))});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function auth(req,token){
 if(typeof token!=='string'||token.length<32)return false;
 const a=req.headers.get('authorization')??'',expected='Bearer '+token;if(a.length>512)return false;
 const enc=new TextEncoder(),[x,y]=await Promise.all([a,expected].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));
 const u=new Uint8Array(x),v=new Uint8Array(y);let diff=0;for(let i=0;i<u.length;i++)diff|=u[i]^v[i];return diff===0;
}
async function boundedJSON(req){
 if(!req.body)throw new Invalid('Body required.');const length=Number(req.headers.get('content-length'));if(length>32768)throw new Invalid('Body too large.');
 const reader=req.body.getReader(),pieces=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>32768){await reader.cancel();throw new Invalid('Body too large.');}pieces.push(value);}
  const data=new Uint8Array(total);let offset=0;for(const p of pieces){data.set(p,offset);offset+=p.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
 }finally{reader.releaseLock();}
}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(req.method==='GET'&&path==='/health')return json({service:'FOX Studio',status:'online',domains:Object.keys(specialists),bank_available:true,mcp_protocol:'2025-11-25',tools_configured:!!env.FOX_GAMING_TOKEN&&env.FOX_GAMING_TOKEN.length>=32});
 if(!await auth(req,env.FOX_GAMING_TOKEN))return json({error:'Unauthorized'},401);
 if(path==='/mcp')return remoteMcp(req,domains,boundedJSON);
 if(req.method==='GET'&&path==='/tools'){
  const role=url.searchParams.get('role')??'gaming';if(!Object.hasOwn(domains,role))return json({error:'Unknown role'},400);
  return json({role,tools:Object.entries(domains[role]).map(([name,t])=>({name,description:t.description,inputSchema:t.inputSchema}))});
 }
 if(req.method!=='POST'||path!=='/run')return json({error:'Not found'},404);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required'},415);
 try{
  const body=await boundedJSON(req);if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['role','tool','args'].includes(k))||typeof body.tool!=='string')throw new Invalid('Unknown tool.');
  const role=body.role??'gaming';if(typeof role!=='string'||!Object.hasOwn(domains,role)||!Object.hasOwn(domains[role],body.tool))throw new Invalid('Unknown tool.');
  const t=domains[role][body.tool];return json({result:t.run(check(t.inputSchema,body.args??{}))});
 }catch(e){return json({error:e instanceof Invalid?e.message:e instanceof SyntaxError?'Invalid JSON':'Tool error'},400);}
}};
