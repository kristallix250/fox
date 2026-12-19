// SPDX-License-Identifier: AGPL-3.0-or-later
// Operator-invoked fixed Blender and FFmpeg pipeline. No model-written code is executed.
import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRegistry} from './runtime.mjs';
import {check} from './schema.mjs';
const script=fileURLToPath(new URL('../production/scene.py',import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const tool=createRegistry('gaming').list().find(t=>t.name==='gaming_replay');
export const demoLevel={width:4,height:4,start:{x:0,y:0},goal:{x:3,y:3},blocked:[{x:1,y:0},{x:1,y:1},{x:2,y:2}],actions:['down','down','right','down','right','right']};
function command(binary,args,dir,timeout){
 return new Promise((ok,fail)=>{
  const env={PATH:process.env.PATH??'/usr/bin:/bin',HOME:dir,TMPDIR:dir,LANG:'C.UTF-8',OMP_NUM_THREADS:'2'};
  const p=spawn(binary,args,{cwd:dir,env,stdio:['ignore','pipe','pipe'],shell:false,windowsHide:true});let output='',errors='',timed=false;
  const timer=setTimeout(()=>{timed=true;p.kill('SIGKILL');},timeout);
  p.stdout.on('data',d=>{output=(output+d.toString()).slice(-64000);});p.stderr.on('data',d=>{errors=(errors+d.toString()).slice(-64000);});
  p.once('error',e=>{clearTimeout(timer);fail(Error(binary+': '+e.code));});
  p.once('close',code=>{clearTimeout(timer);if(code===0&&!timed)ok({output,errors});else fail(Error(binary+': '+(timed?'timeout':'exit '+code)+' '+errors.slice(-1500)+' '+output.slice(-1500)));});
 });
}
function inspectGlb(b){
 if(b.length<28||b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length||b.readUInt32LE(16)!==0x4e4f534a)throw Error('Invalid GLB header.');
 const size=b.readUInt32LE(12);if(20+size>b.length)throw Error('Invalid GLB JSON length.');
 const json=JSON.parse(b.subarray(20,20+size).toString('utf8'));return {nodes:json.nodes?.length??0,meshes:json.meshes?.length??0,names:json.nodes?.map(n=>n.name)??[],triangles:(json.meshes??[]).reduce((sum,m)=>sum+m.primitives.reduce((a,p)=>a+((json.accessors[p.indices]?.count??json.accessors[p.attributes.POSITION]?.count??0)/3),0),0)};
}
export async function runProduction({level=demoLevel,directory,blender='blender',ffmpeg='ffmpeg',ffprobe='ffprobe'}){
 check(tool.inputSchema,level);if(level.width>8||level.height>8||level.width<2||level.height<2)throw Error('Production grid must be 2–8 per side.');
 const route=createRegistry('gaming').call('gaming_replay',level);if(!route.won)throw Error('A verified playable route is required before asset production.');
 const dir=join(resolve(directory),'production-'+randomUUID());await mkdir(dir,{recursive:true,mode:0o700});await writeFile(join(dir,'level.json'),JSON.stringify(level,null,2),{mode:0o600});
 const report={directory:dir,decision:'FAIL',route,artifacts:{},checks:[],scope:'Original modular level asset, preview render and video. Not a complete game engine or animated film.'};
 try{
  const b=await command(blender,['--background','--factory-startup','--disable-autoexec','--python-exit-code','1','--python',script,'--',dir],dir,180000);
  await writeFile(join(dir,'blender.log'),b.output+'\n'+b.errors);
  const f=await command(ffmpeg,['-hide_banner','-nostdin','-v','error','-loop','1','-i','level.png','-vf','scale=640:360,zoompan=z=1+0.0015*on:x=iw/2-iw/zoom/2:y=ih/2-ih/zoom/2:d=72:s=640x360:fps=24','-frames:v','72','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart','preview.mp4'],dir,60000);
  await writeFile(join(dir,'ffmpeg.log'),f.errors);
  const probe=JSON.parse((await command(ffprobe,['-v','error','-show_streams','-show_format','-of','json','preview.mp4'],dir,15000)).output);
  const glb=inspectGlb(await readFile(join(dir,'level.glb'))),png=await readFile(join(dir,'level.png')),video=probe.streams.find(s=>s.codec_type==='video');
  report.geometry={nodes:glb.nodes,meshes:glb.meshes,triangles:glb.triangles};
  report.video={codec:video?.codec_name,width:video?.width,height:video?.height,frames:Number(video?.nb_frames),duration:Number(probe.format.duration)};
  const verify=(name,passed)=>report.checks.push({name,passed:Boolean(passed)});
  verify('all grid tiles exported',Array.from({length:level.height},(_,y)=>Array.from({length:level.width},(_,x)=>'Tile_'+x+'_'+y)).flat().every(n=>glb.names.includes(n)));
  verify('all obstacles exported',level.blocked.every(p=>glb.names.includes('Obstacle_'+p.x+'_'+p.y)));
  verify('spawn and goal exported',glb.names.includes('Spawn')&&glb.names.includes('Goal'));
  verify('nonempty geometry',glb.meshes>=level.width*level.height&&glb.triangles>0);
  verify('render PNG 640x360',png.length>100&&png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&png.readUInt32BE(16)===640&&png.readUInt32BE(20)===360);
  verify('H.264 640x360, 72 frames, 3 seconds',video?.codec_name==='h264'&&video.width===640&&video.height===360&&Number(video.nb_frames)===72&&Math.abs(Number(probe.format.duration)-3)<.05);
  for(const name of ['level.json','level.blend','level.glb','level.png','preview.mp4']){const path=join(dir,name),s=await stat(path);if(s.size<=0||s.size>200000000)throw Error('Invalid artifact size: '+name);report.artifacts[name]={bytes:s.size,sha256:sha(await readFile(path))};}
  report.decision=report.checks.every(c=>c.passed)?'PASS':'FAIL';
 }catch(e){report.error=String(e.message).slice(0,3000);}
 await writeFile(join(dir,'final-exam.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [directory,file]=process.argv.slice(2);if(!directory)throw Error('node src/production-runtime.mjs WORKSPACE [LEVEL.json]');const bytes=file?await readFile(file):null;if(bytes?.length>64000)throw Error('Level too large.');const report=await runProduction({directory,level:bytes?JSON.parse(bytes.toString('utf8')):demoLevel});console.log(JSON.stringify(report,null,2));if(report.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
