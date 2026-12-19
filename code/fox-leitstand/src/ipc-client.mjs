// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {fork} from "node:child_process";
import {fileURLToPath} from "node:url";
export function openIpc(role,{timeout=3000}={}){
 if(!["fox","marketing","gaming","technology","film","series","bank"].includes(role))throw Error("Ungültige Rolle.");
 const child=fork(fileURLToPath(new URL("./entry.mjs",import.meta.url)),[role,"ipc"],{
  stdio:["ignore","ignore","ignore","ipc"],execArgv:[],env:{},serialization:"json"
 });
 const pending=new Map();let seq=0,closed=false;
 function settle(id,fn){
   const p=pending.get(id);if(!p)return;
   pending.delete(id);clearTimeout(p.timer);fn(p);
 }
 function shutdown(e){
   closed=true;
   for(const id of pending.keys())settle(id,p=>p.reject(e));
 }
 child.on("message",m=>{if(m?.v===1)settle(m.id,p=>m.ok?p.resolve(m.result):p.reject(new Error(m.error)));});
 child.on("error",e=>shutdown(e));child.on("exit",()=>shutdown(new Error("IPC-Prozess beendet.")));
 function request(body){
  if(closed||!child.connected)return Promise.reject(new Error("IPC nicht verbunden."));
  if(pending.size>=32)return Promise.reject(new Error("Zu viele gleichzeitige Aufträge."));
  const id=++seq;
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>settle(id,p=>p.reject(new Error("IPC-Zeitlimit."))),timeout);
   pending.set(id,{timer,resolve,reject});
   child.send({v:1,id,...body},e=>{if(e)settle(id,p=>p.reject(e));});
  });
 }
 return Object.freeze({
  list:()=>request({op:"list"}),
  call:(tool,args)=>request({op:"call",tool,args}),
  close(){shutdown(new Error("IPC geschlossen."));if(child.connected)child.disconnect();}
 });
}
