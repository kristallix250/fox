// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {once} from "node:events";
import {TextDecoder} from "node:util";
import {createIpc,createMcp,LINE_MAX} from "./runtime.mjs";
const [role,transport,...rest]=process.argv.slice(2);
if(rest.length||!["fox","marketing","gaming","technology","film","series","bank"].includes(role)||!["mcp","ipc"].includes(transport)){
 console.error("Aufruf: node src/entry.mjs fox|marketing|gaming|technology|film|series mcp|ipc");process.exit(2);
}
if(transport==="ipc"){
 if(typeof process.send!=="function"){console.error("IPC benötigt einen lokalen Node-Elternprozess.");process.exit(2);}
 const dispatch=createIpc(role);
 process.on("message",m=>{
   try{
    const json=JSON.stringify(m);
    if(typeof json!=="string"||Buffer.byteLength(json)>LINE_MAX){process.send({v:1,id:null,ok:false,error:"Nachricht zu groß."});return;}
    process.send(dispatch(m));
   }catch{if(process.connected)process.send({v:1,id:null,ok:false,error:"Nachricht nicht lesbar."});}
 });
 process.on("disconnect",()=>{process.exitCode=0;});
}else{
 const dispatch=createMcp(role), decoder=new TextDecoder("utf-8",{fatal:true});
 const err=(code,message)=>({jsonrpc:"2.0",id:null,error:{code,message}});
 const write=async m=>{if(m!==undefined&&!process.stdout.write(JSON.stringify(m)+"\n"))await once(process.stdout,"drain");};
 let length=0, parts=[], over=false;
 process.stdout.on("error",err=>{if(err.code==="EPIPE")process.exit(0);else process.exit(1);});
 async function line(){
  if(over){await write(err(-32600,"Message too large."));}
  else if(length){
   let msg,good=false;
   try{const t=decoder.decode(Buffer.concat(parts,length));if(t.trim()){msg=JSON.parse(t);good=true;}}catch{await write(err(-32700,"Parse error."));}
   if(good)await write(dispatch(msg));
  }
  length=0;parts=[];over=false;
 }
 for await(const buf of process.stdin){
   let start=0;
   while(start<buf.length){
    const lf=buf.indexOf(10,start), stopAt=lf<0?buf.length:lf;
    const take=stopAt-start;
    if(!over&&length+take<=LINE_MAX){if(take){parts.push(buf.subarray(start,stopAt));length+=take;}}
    else{over=true;parts=[];length=0;}
    if(lf<0)break;
    await line();
    start=lf+1;
   }
 }
 if(over||length)await line();
}
