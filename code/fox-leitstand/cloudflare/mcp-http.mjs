// SPDX-License-Identifier: AGPL-3.0-or-later
// Stateless JSON-response MCP HTTP 2025-11-25 adapter. Authentication and bounded body are handled by Worker.
import {check,Invalid} from './schema.mjs';
const versions=new Set(['2025-11-25','2025-06-18','2025-03-26']),latest='2025-11-25';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeId=x=>typeof x==='string'&&x.length<=128||Number.isSafeInteger(x);
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
const fail=(id,code,message,status=200)=>json({jsonrpc:'2.0',id,error:{code,message}},status);
const reply=(id,result)=>json({jsonrpc:'2.0',id,result});
export async function remoteMcp(req,domains,readBody){
 // Browser clients are deliberately disabled. Native clients do not send Origin.
 if(req.headers.has('origin'))return fail(null,-32600,'Browser origin not authorized.',403);
 if(req.method==='GET'||req.method==='DELETE')return new Response(null,{status:405,headers:{Allow:'POST','Cache-Control':'no-store'}});
 if(req.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST','Cache-Control':'no-store'}});
 const accept=(req.headers.get('accept')??'').toLowerCase().split(',').map(s=>s.trim().split(';')[0]);
 if(!accept.includes('application/json')||!accept.includes('text/event-stream'))return fail(null,-32600,'MCP Accept header required.',406);
 if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail(null,-32600,'JSON content type required.',415);
 const protocol=req.headers.get('mcp-protocol-version');
 if(protocol!==null&&!versions.has(protocol))return fail(null,-32600,'Unsupported protocol version.',400);
 let m;try{m=await readBody(req);}catch{return fail(null,-32700,'Invalid or oversized JSON.',400);}
 if(!plain(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string'||(Object.hasOwn(m,'id')&&!safeId(m.id)))return fail(null,-32600,'Invalid request.',400);
 const notification=!Object.hasOwn(m,'id'),id=notification?null:m.id;
 if(notification){if(m.method==='notifications/initialized'||m.method==='notifications/cancelled')return new Response(null,{status:202,headers:{'Cache-Control':'no-store'}});return fail(null,-32600,'Notification not accepted.',400);}
 if(m.method==='initialize'){
  const p=m.params;if(!plain(p)||typeof p.protocolVersion!=='string'||!plain(p.capabilities)||!plain(p.clientInfo)||typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string')return fail(id,-32602,'Invalid initialization parameters.');
  return reply(id,{protocolVersion:versions.has(p.protocolVersion)?p.protocolVersion:latest,capabilities:{tools:{listChanged:false}},serverInfo:{name:'fox-studio-edge',version:'0.8.0'}});
 }
 if(m.method==='ping')return reply(id,{});
 const named=Object.values(domains).flatMap(d=>Object.entries(d)).sort(([a],[b])=>a.localeCompare(b)),lookup=new Map(named);
 if(m.method==='tools/list'){
  const p=m.params??{};if(!plain(p)||Object.keys(p).some(k=>!['cursor','_meta'].includes(k)))return fail(id,-32602,'Invalid list parameters.');
  const raw=p.cursor;let offset=0;if(raw!==undefined){if(typeof raw!=='string'||!/^p:[0-9]{1,4}$/.test(raw))return fail(id,-32602,'Invalid cursor.');offset=Number(raw.slice(2));if(offset<25||offset%25||offset>=named.length)return fail(id,-32602,'Invalid cursor.');}
  const page=named.slice(offset,offset+25).map(([name,t])=>({name,description:t.description,inputSchema:t.inputSchema,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}));
  return reply(id,{tools:page,...(offset+25<named.length?{nextCursor:'p:'+(offset+25)}:{})});
 }
 if(m.method==='tools/call'){
  const p=m.params;if(!plain(p)||typeof p.name!=='string'||Object.keys(p).some(k=>!['name','arguments','_meta'].includes(k))||p.arguments!==undefined&&!plain(p.arguments))return fail(id,-32602,'Invalid call parameters.');
  const t=lookup.get(p.name);if(!t)return fail(id,-32602,'Unknown tool.');
  try{const data=t.run(check(t.inputSchema,p.arguments??{})),text=JSON.stringify(data);if(new TextEncoder().encode(text).length>128000)throw new Invalid('Tool output too large.');
   return reply(id,{content:[{type:'text',text}],...(plain(data)?{structuredContent:data}:{}),isError:false});}
  catch(e){return reply(id,{content:[{type:'text',text:e instanceof Invalid?e.message:'Tool execution failed.'}],isError:true});}
 }
 return fail(id,-32601,'Method not found.');
}
