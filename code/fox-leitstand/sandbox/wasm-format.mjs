// SPDX-License-Identifier: AGPL-3.0-or-later
// Restrictive binary policy for numeric, capability-free WebAssembly modules.
export const MAX_WASM_BYTES=24576,MAX_PAGES=16;
export function inspectWasm(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<8||bytes.length>MAX_WASM_BYTES||![0,97,115,109,1,0,0,0].every((v,i)=>bytes[i]===v))throw Error('Invalid or oversized WebAssembly module.');
 let pos=8;const seen=new Set(),sections=[];let pages=0;
 const read=(end)=>{let value=0;for(let i=0;i<5;i++){if(pos>=end)throw Error('Truncated WASM integer.');const b=bytes[pos++];if(i===4&&(b&0xf0))throw Error('Oversized WASM integer.');value+=(b&127)*2**(7*i);if(!(b&128))return value;}throw Error('Invalid WASM integer.');};
 while(pos<bytes.length){
  const id=bytes[pos++],size=read(bytes.length),end=pos+size;if(end>bytes.length)throw Error('Truncated WASM section.');
  // No imports, tables, element segments, start function, exception tags or unknown features.
  if(![0,1,3,5,6,7,10,11,12].includes(id))throw Error('WASM section forbidden by sandbox: '+id);
  if(id&&seen.has(id))throw Error('Duplicate WASM section.');seen.add(id);sections.push(id);
  if(id===5){
   const count=read(end);if(count>1)throw Error('At most one WASM memory.');
   if(count){const flags=read(end);if(flags!==1)throw Error('Memory must declare nonshared 32-bit maximum.');const min=read(end),max=read(end);if(min>max||max>MAX_PAGES)throw Error('WASM memory exceeds sandbox limit.');pages=max;}
   if(pos!==end)throw Error('Malformed memory section.');
  }
  pos=end;
 }
 if(!seen.has(7)||!seen.has(10))throw Error('WASM module must export a numeric function.');
 return {bytes:bytes.length,memory_max_pages:pages,sections};
}
