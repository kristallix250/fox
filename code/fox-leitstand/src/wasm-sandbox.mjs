// SPDX-License-Identifier: AGPL-3.0-or-later
// Operator-approved, capability-free WASM computation. No arbitrary JS, WASI, filesystem or network imports.
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,lstat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';import {resolve} from 'node:path';
import {inspectWasm,MAX_WASM_BYTES} from '../sandbox/wasm-format.mjs';
const runner=fileURLToPath(new URL('../sandbox/wasm-child.mjs',import.meta.url)),format=fileURLToPath(new URL('../sandbox/wasm-format.mjs',import.meta.url));
export async function runWasm({bytes,args=[],approved=false,sha256,timeout=1000}){
 if(approved!==true)throw Error('Explicit operator approval required.');
 if(!(bytes instanceof Uint8Array))throw Error('WASM bytes required.');
 const digest=createHash('sha256').update(bytes).digest('hex');if(sha256!==digest)throw Error('WASM approval digest does not match.');
 if(!Number.isSafeInteger(timeout)||timeout<250||timeout>3000||!Array.isArray(args)||args.length>8||args.some(a=>!Number.isInteger(a)||a<-2147483648||a>2147483647))throw Error('Invalid sandbox budget or arguments.');
 const policy=inspectWasm(bytes),start=performance.now();
 return new Promise((ok,fail)=>{
  const child=spawn(process.execPath,['--permission','--allow-fs-read='+runner,'--allow-fs-read='+format,'--max-old-space-size=32',runner],{stdio:['pipe','pipe','pipe'],env:{},shell:false});let output='',err='',reason=null;
  const timer=setTimeout(()=>{reason='timeout';child.kill('SIGKILL');},timeout);
  const terminate=()=>{reason='output-limit';child.kill('SIGKILL');};
  child.stdout.on('data',d=>{if(output.length+d.length>4096)terminate();else output+=d.toString();});
  child.stderr.on('data',d=>{if(err.length+d.length>4096)terminate();else err+=d.toString();});
  child.stdin.on('error',()=>{});
  child.on('error',()=>{clearTimeout(timer);fail(Error('Sandbox child could not start; no fallback.'));});
  child.on('close',code=>{clearTimeout(timer);let result;try{result=JSON.parse(output);}catch{}
   const passed=!reason&&code===0&&result?.ok===true&&typeof result.value==='number'&&Number.isFinite(result.value);
   ok({decision:passed?'PASS':'FAIL',sha256:digest,policy,elapsed_ms:Math.round(performance.now()-start),...(passed?{value:result.value}:{error:reason??result?.error??'Sandbox failed closed.'}),backend:'capability-free WASM in permission-restricted Node child',os_container:false});
  });
  child.stdin.end(JSON.stringify({base64:Buffer.from(bytes).toString('base64'),args}));
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [file,digest,flag,...arg]=process.argv.slice(2);if(!file||flag!=='--approved')throw Error('Usage: node src/wasm-sandbox.mjs MODULE.wasm SHA256 --approved [integer args]');const s=await lstat(file);if(!s.isFile()||s.isSymbolicLink()||s.size>MAX_WASM_BYTES)throw Error('Invalid module file.');const r=await runWasm({bytes:await readFile(file),sha256:digest,approved:true,args:arg.map(Number)});console.log(JSON.stringify(r,null,2));if(r.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
