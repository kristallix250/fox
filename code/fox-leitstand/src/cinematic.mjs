// SPDX-License-Identifier: AGPL-3.0-or-later
import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {validateLevel,replay,solve} from '../campaign/core.mjs';
const script=fileURLToPath(new URL('../production/sequence.py',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
async function run(binary,args,dir,timeout){
 return new Promise((ok,fail)=>{
 const child=spawn(binary,args,{cwd:dir,shell:false,stdio:['ignore','pipe','pipe'],env:{PATH:process.env.PATH??'/usr/bin:/bin',HOME:dir,TMPDIR:dir,LANG:'C.UTF-8',OMP_NUM_THREADS:'2'}});let text='',err='',expired=false;
 const timer=setTimeout(()=>{expired=true;child.kill('SIGKILL');},timeout);
 child.stdout.on('data',x=>text=(text+x.toString()).slice(-180000));child.stderr.on('data',x=>err=(err+x.toString()).slice(-40000));
 child.on('error',e=>{clearTimeout(timer);fail(Error(binary+': '+e.code));});child.on('close',code=>{clearTimeout(timer);if(code===0&&!expired)ok({text,err});else fail(Error(binary+': '+(expired?'timeout':code)+' '+err.slice(-2000)+' '+text.slice(-1000)));});
 });
}
export async function makeCinematic({level,directory,samples=12,blender='blender',ffmpeg='ffmpeg'}){
 validateLevel(level);if(![8,12,24].includes(samples))throw Error('Unsupported render profile.');
 const actions=solve(level);if(!actions)throw Error('No playable route.');const {trace}=replay(level,actions),dir=resolve(directory);
 await mkdir(dir,{mode:0o700});await mkdir(join(dir,'frames'),{mode:0o700});await writeFile(join(dir,'scene-input.json'),JSON.stringify({level,trace,samples},null,2));
 const b=await run(blender,['--background','--factory-startup','--disable-autoexec','--python-exit-code','1','--python',script,'--',dir],dir,240000);
 await writeFile(join(dir,'render.log'),b.text+'\n'+b.err);
 await run(ffmpeg,['-hide_banner','-nostdin','-v','error','-framerate','24','-i','frames/frame-%04d.png','-frames:v','48','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart','trailer.mp4'],dir,60000);
 return {directory:dir,level:level.id,frames_expected:48,shots:[{id:'establish',start:1,end:12},{id:'traverse',start:13,end:38},{id:'arrival',start:39,end:48}]};
}
export async function inspectCinematic(directory,{ffprobe='ffprobe',ffmpeg='ffmpeg'}={}){
 const dir=resolve(directory),names=(await readdir(join(dir,'frames'))).filter(n=>/^frame-\d{4}\.png$/.test(n)).sort(),sourceHashes=[];
 for(const n of names)sourceHashes.push(sha(await readFile(join(dir,'frames',n))));
 const probe=JSON.parse((await run(ffprobe,['-v','error','-show_streams','-show_format','-of','json','trailer.mp4'],dir,15000)).text),v=probe.streams.find(s=>s.codec_type==='video');
 // Decode the actual encoded video and count distinct pixel-frame checksums.
 const decoded=(await run(ffmpeg,['-v','error','-i','trailer.mp4','-f','framemd5','-'],dir,30000)).text.split('\n').filter(l=>/^\d+,/.test(l)).map(l=>l.split(',').at(-1).trim());
 const bytes=await readFile(join(dir,'sequence.glb')),magic=bytes.length>20&&bytes.readUInt32LE(0)===0x46546c67;let animations=0;
 if(magic){const length=bytes.readUInt32LE(12);if(length+20<=bytes.length)animations=JSON.parse(bytes.subarray(20,20+length).toString('utf8')).animations?.length??0;}
 return {source_frames:names.length,unique_source_frames:new Set(sourceHashes).size,decoded_frames:decoded.length,unique_decoded_frames:new Set(decoded).size,codec:v?.codec_name,width:v?.width,height:v?.height,duration:Number(probe.format.duration),glb_animations:animations,blend_bytes:(await readFile(join(dir,'sequence.blend'))).length,video_sha256:sha(await readFile(join(dir,'trailer.mp4')))};
}
