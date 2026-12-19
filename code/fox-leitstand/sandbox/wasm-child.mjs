// SPDX-License-Identifier: AGPL-3.0-or-later
// Fixed trusted child runner; guest module receives no host imports or WASI.
import {inspectWasm} from './wasm-format.mjs';
let n=0,parts=[];try{
 for await(const c of process.stdin){n+=c.length;if(n>40000)throw Error('Oversized runner request.');parts.push(c);}
 const {base64,args}=JSON.parse(Buffer.concat(parts).toString('utf8')),bytes=Buffer.from(base64,'base64');
 inspectWasm(bytes);
 if(!Array.isArray(args)||args.length>8||args.some(a=>!Number.isInteger(a)||a<-2147483648||a>2147483647))throw Error('Invalid numeric arguments.');
 const module=await WebAssembly.compile(bytes);if(WebAssembly.Module.imports(module).length)throw Error('Imports blocked.');
 const instance=await WebAssembly.instantiate(module,{}),run=instance.exports.run;
 if(typeof run!=='function')throw Error('Export run is required.');
 const value=run(...args);if(typeof value!=='number'||!Number.isFinite(value))throw Error('Only finite numeric output allowed.');
 process.stdout.write(JSON.stringify({ok:true,value})+'\n');
}catch(e){process.stdout.write(JSON.stringify({ok:false,error:String(e.message).slice(0,200)})+'\n');process.exitCode=1;}
