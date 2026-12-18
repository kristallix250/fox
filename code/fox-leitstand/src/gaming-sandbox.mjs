// SPDX-License-Identifier: AGPL-3.0-or-later
// Explicit operator-only Linux Docker adapter, deliberately NOT registered in MCP.
// No fallback to host execution. A pinned, locally installed trusted Node image is required.
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {realpath,stat} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
export async function runSandbox({dir,image,approved=false}){
 if(!approved)throw Error('Explizite Freigabe erforderlich.');
 if(!/^sha256:[0-9a-f]{64}$/.test(image??''))throw Error('Lokal vorhandene, geprüfte Image-ID (sha256:...) erforderlich.');
 const root=await realpath(resolve(dir));if(root.includes(',')||!((await stat(root)).isDirectory()))throw Error('Ungültiger Ordner.');
 const name='fox-gaming-'+randomUUID();
 const args=['run','--rm','--name',name,'--pull=never','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--pids-limit=64','--memory=256m','--memory-swap=256m','--cpus=1','--user=65534:65534','--tmpfs','/tmp:rw,noexec,nosuid,size=32m','--mount','type=bind,src='+root+',dst=/work,readonly','--workdir','/work','--entrypoint','node',image,'--test','game.test.mjs'];
 return new Promise((ok,fail)=>{
  const child=spawn('docker',args,{stdio:['ignore','pipe','pipe']});let output='',bytes=0,timedOut=false,overflow=false;
  const kill=()=>{const p=spawn('docker',['rm','-f',name],{stdio:'ignore'});p.on('error',()=>{});p.unref();child.kill('SIGKILL');};
  const timer=setTimeout(()=>{timedOut=true;kill()},30000);
  for(const s of [child.stdout,child.stderr])s.on('data',x=>{bytes+=x.length;if(bytes>65536){overflow=true;kill();}else output+=x.toString();});
  child.on('error',e=>{clearTimeout(timer);fail(e);});
  child.on('close',code=>{clearTimeout(timer);ok({passed:code===0&&!timedOut&&!overflow,exit_code:code,timed_out:timedOut,output_limit:overflow,output,backend:'docker',note:'Containerisolation ist keine VM; Host und Image müssen vertrauenswürdig sein.'});});
 });
}
