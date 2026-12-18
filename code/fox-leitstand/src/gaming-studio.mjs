// SPDX-License-Identifier: AGPL-3.0-or-later
import {openIpc} from './ipc-client.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
// A finite offline pipeline. No arbitrary commands, model impersonation or release.
export async function runStudio({project,width,height,goal,outDir}){
 const workers=Array.from({length:4},()=>openIpc('gaming'));
 try{
  const [producer,designer,programmer,qa]=workers;
  const plan=await producer.call('gaming_plan',{project,genre:'Original grid puzzle',platform:'web',engine:'web',core_loop:'Move through a grid and reach the destination.',team_size:4});
  const [path,code]=await Promise.all([
   designer.call('gaming_pathfinding',{width,height,start:{x:0,y:0},goal,blocked:[]}),
   programmer.call('gaming_code_blueprint',{width,height,goal})
  ]);
  if(!path.reachable)throw Error('Level nicht erreichbar.');
  const matrix=await qa.call('gaming_qa_matrix',{platforms:['node'],inputs:['actions'],locales:['en'],scenarios:['win','boundary','invalid-input']});
  const root=resolve(outDir);await mkdir(root,{recursive:false,mode:0o700});
  for(const artifact of code.files){
   if(!['game.mjs','game.test.mjs'].includes(artifact.path))throw Error('Unbekannter Artefaktname.');
   await writeFile(join(root,artifact.path),artifact.content,{flag:'wx',mode:0o600});
  }
  const report={project,plan,design:{shortest_path:path},engineering:{artifacts:code.files.map(x=>x.path)},qa:matrix,status:'generated; independent execution and review required',released:false};
  await writeFile(join(root,'studio-report.json'),JSON.stringify(report,null,2),{flag:'wx',mode:0o600});
  return report;
 }finally{workers.forEach(w=>w.close());}
}
if(process.argv[1]&&resolve(process.argv[1])===new URL(import.meta.url).pathname){
 const dir=process.argv[2];if(!dir){console.error('node src/gaming-studio.mjs /path/to/NEW-output-dir');process.exitCode=2;}
 else try{const r=await runStudio({project:'FOX-Grid',width:8,height:8,goal:{x:7,y:7},outDir:dir});console.log(JSON.stringify({status:r.status,files:r.engineering.artifacts,report:'studio-report.json'},null,2));}catch(e){console.error(e.message);process.exitCode=1;}
}
