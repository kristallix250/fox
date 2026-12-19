// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {check,Invalid,obj} from "./schema.mjs";
import {fox} from "./fox.mjs";
import {marketing} from "./marketing.mjs";
import {gaming} from "./gaming.mjs";
import {gamingExtra} from "./gaming-extra.mjs";
import {marketingSpecialist} from "./marketing-specialist.mjs";
import {technology} from "./technology.mjs";
import {film} from "./film.mjs";
import {series} from "./series.mjs";
import {gamingDeep,marketingDeep,technologyDeep,filmDeep,seriesDeep} from "./deep-tools.mjs";
import {masteryTools} from "./mastery.mjs";
import {bankTools} from "./capability-bank.mjs";
import {competenceTools} from "./competence-bank.mjs";
import {commandTools} from "./command-engine.mjs";
import {transcendenceTools} from "./transcendence.mjs";
import {designTools} from "./adaptive-design.mjs";
import {eminenceTools} from "./eminence.mjs";
import {systemArchitectureTools} from "./system-architecture.mjs";
let bankTable;
const roles=Object.freeze({fox:Object.freeze(fox),marketing:Object.freeze({...marketing,...marketingSpecialist,...marketingDeep,...masteryTools("marketing")}),gaming:Object.freeze({...gaming,...gamingExtra,...gamingDeep,...masteryTools("gaming")}),technology:Object.freeze({...technology,...technologyDeep,...masteryTools("technology")}),film:Object.freeze({...film,...filmDeep,...masteryTools("film")}),series:Object.freeze({...series,...seriesDeep,...masteryTools("series")})});
export const LINE_MAX=128*1024;
const own=(o,k)=>Object.hasOwn(o,k);
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const safeId=x=>typeof x==="string"&&x.length<=128||Number.isSafeInteger(x);
const protocols=new Set(["2025-11-25","2025-06-18","2025-03-26"]);
const annotations=Object.freeze({readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false});
export function createRegistry(role){
 if(role!=="bank"&&!own(roles,role))throw new Error("Unbekannte Rolle.");
 const table=role==="bank"?(bankTable??=Object.freeze({...bankTools(createRegistry),...competenceTools(createRegistry),...commandTools(createRegistry),...transcendenceTools(createRegistry),...designTools(),...systemArchitectureTools(),...eminenceTools()})):roles[role];
 return Object.freeze({
  list:()=>Object.entries(table).map(([name,t])=>({name,description:t.description,inputSchema:t.inputSchema,annotations})),
  call(name,args){
    if(typeof name!=="string"||!own(table,name))throw new Invalid("Werkzeug auf diesem Server nicht verfügbar.");
    const t=table[name];return t.run(check(t.inputSchema,args));
  }
 });
}
export function createMcp(role){
 const reg=createRegistry(role);let phase="new";
 const reply=(id,result)=>({jsonrpc:"2.0",id,result});
 const fail=(id,code,message)=>({jsonrpc:"2.0",id,error:{code,message}});
 return msg=>{
  if(!plain(msg)||msg.jsonrpc!=="2.0"||typeof msg.method!=="string"||
     (own(msg,"id")&&!safeId(msg.id)))return fail(null,-32600,"Invalid Request");
  const isNotification=!own(msg,"id");
  const {id,method}=msg;
  if(isNotification){
    if(method==="notifications/initialized"&&phase==="starting")phase="ready";
    return undefined;
  }
  if(method==="ping")return reply(id,{});
  if(method==="initialize"){
    const p=msg.params;
    if(phase!=="new")return fail(id,-32600,"Session already initialized.");
    if(!plain(p)||typeof p.protocolVersion!=="string"||!plain(p.capabilities)||!plain(p.clientInfo)||typeof p.clientInfo.name!=="string"||typeof p.clientInfo.version!=="string")return fail(id,-32602,"Invalid initialization parameters.");
    const version=protocols.has(p.protocolVersion)?p.protocolVersion:"2025-11-25";
    phase="starting";
    return reply(id,{protocolVersion:version,capabilities:{tools:{}},serverInfo:{name:role+"-local-tools",version:"0.1.0"}});
  }
  if(phase!=="ready")return fail(id,-32002,"Session not initialized.");
  if(method==="tools/list"){
    if(msg.params?.cursor!==undefined)return fail(id,-32602,"Unknown cursor.");
    return reply(id,{tools:reg.list()});
  }
  if(method==="tools/call"){
    const p=msg.params;
    if(!plain(p)||typeof p.name!=="string"||(p.arguments!==undefined&&!plain(p.arguments)))return fail(id,-32602,"Invalid tool call.");
    if(!reg.list().some(t=>t.name===p.name))return fail(id,-32602,"Unknown tool.");
    try{
      const data=reg.call(p.name,p.arguments??{});
      return reply(id,{content:[{type:"text",text:JSON.stringify(data)}],structuredContent:data,isError:false});
    }catch(e){return reply(id,{content:[{type:"text",text:e instanceof Invalid?e.message:"Interner Werkzeugfehler."}],isError:true});}
  }
  return fail(id,-32601,"Method not found.");
 };
}
export function createIpc(role){
 const reg=createRegistry(role);
 return msg=>{
  const id=plain(msg)&&safeId(msg.id)?msg.id:null;
  try{
    if(id===null||msg.v!==1)throw new Invalid("Ungültige IPC-Nachricht.");
    if(msg.op==="list"&&Object.keys(msg).every(k=>["id","v","op"].includes(k)))return {v:1,id,ok:true,result:{role,tools:reg.list()}};
    if(msg.op==="call"&&Object.keys(msg).every(k=>["id","v","op","tool","args"].includes(k)))return {v:1,id,ok:true,result:reg.call(msg.tool,msg.args)};
    throw new Invalid("IPC-Aktion nicht zugelassen.");
  }catch(e){return {v:1,id,ok:false,error:e instanceof Invalid?e.message:"Interner Werkzeugfehler."};}
 };
}
