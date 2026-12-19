// SPDX-License-Identifier: AGPL-3.0-or-later
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createMasterKey} from '../src/architects-signing.mjs';
import {initializeMemory,openMemory} from '../src/nervous-system.mjs';
if(!process.argv.includes('--local-test'))throw Error('Explicit --local-test required for temporary synthetic test data.');
const dir=await mkdtemp(join(tmpdir(),'fox-nerve-bench-')),keyDirectory=join(dir,'key'),directory=join(dir,'memory'),pin='Synthetic benchmark fixture P7Z9, not a real PIN';
const opts={directory,keyDirectory,pin,approved:true};
let writer,slow,fast;
try{
 await createMasterKey(keyDirectory,pin);await initializeMemory(opts);writer=await openMemory(opts);
 for(let j=0;j<4;j++)await writer.appendMany(Array.from({length:64},(_,i)=>({scope:['knowledge','long_term','ui','automation'][j],text:'Synthetic project route and performance observation '+(j*64+i),source:'Benchmark fixture',tags:['route','performance'],approved:true})));
 writer.close();writer=null;slow=await openMemory({...opts,cacheVerified:false});fast=await openMemory(opts);
 const round=x=>Math.round(x*1000)/1000,stats=x=>{const s=[...x].sort((a,b)=>a-b);return {p50_ms:round(s[Math.ceil(s.length*.5)-1]),p95_ms:round(s[Math.ceil(s.length*.95)-1])};};
 const times={full:[],accelerated:[]};let checks=0;
 for(let i=0;i<50;i++){
  const order=i%2?[['accelerated',fast],['full',slow]]:[['full',slow],['accelerated',fast]],results={};
  for(const [name,mem] of order){const start=performance.now();results[name]=await mem.recall({query:'route performance'});times[name].push(performance.now()-start);}
  if(JSON.stringify(results.full)!==JSON.stringify(results.accelerated))throw Error('Cache results differ from full verification.');checks++;
 }
 const full=stats(times.full),accelerated=stats(times.accelerated);
 console.log(JSON.stringify({decision:'PASS',synthetic_events:256,paired_checks:checks,full,accelerated,p95_ratio:round(full.p95_ms/Math.max(.001,accelerated.p95_ms)),scope:'Warm local recall, identical synthetic encrypted state; full state bytes still read and hashed every time. Not cold boot, network, real user or model latency.'},null,2));
}finally{writer?.close();slow?.close();fast?.close();await rm(dir,{recursive:true,force:true});}
