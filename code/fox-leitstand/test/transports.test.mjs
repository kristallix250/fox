// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {openIpc} from "../src/ipc-client.mjs";
test("Zwei reale IPC-Prozesse bilden die nachweisbasierte Übergabe",async()=>{
 const x=openIpc("fox"), m=openIpc("marketing");
 try{
  assert.equal((await x.list()).tools.length,7);assert.equal((await m.list()).tools.length,32);
  const a=await x.call("fox_readiness_export",{project:"Spiel",areas:[{area:"gaming",verified:true,evidence:"run-1"}]});
  const out=await m.call("marketing_campaign_brief",{product:"Spiel",audience:"Tester",goal:"Feedback",claims:[],readiness:{payload:a.payload,sha256:a.sha256}});
  assert.equal(out.status,"draft");
  await assert.rejects(m.call("fox_readiness_export",{}),/nicht verfügbar/);
 }finally{x.close();m.close()}
});
test("MCP-Prozess verwirft übergroße Zeile und verarbeitet danach einen Ping",async()=>{
 const p=spawn(process.execPath,["src/entry.mjs","fox","mcp"],{stdio:["pipe","pipe","pipe"]});
 let out="";p.stdout.on("data",c=>out+=c);
 p.stdin.end(" ".repeat(128*1024+1)+"\n"+JSON.stringify({jsonrpc:"2.0",id:9,method:"ping"})+"\n");
 const [code]=await once(p,"close");assert.equal(code,0);
 const [err,ping]=out.trim().split("\n").map(x=>JSON.parse(x));
 assert.equal(err.error.code,-32600);assert.equal(ping.id,9);assert.deepEqual(ping.result,{});
});
