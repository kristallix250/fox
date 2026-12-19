// SPDX-License-Identifier: AGPL-3.0-or-later
import {openIpc} from './ipc-client.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
export const domainOrder=['gaming','marketing','technology','film','series'];
// Explicitly invoked, finite example pipeline. The owner selects the brief and output location.
// Results are proposals and generated artifacts, not autonomous external actions.
export async function buildFive({project,objective,outDir,genre='Adventure',constraints=[],calendarStart='2027-01-01'}){
 const workers=new Map(domainOrder.map(role=>[role,openIpc(role,{timeout:10000})]));
 const call=(role,name,args)=>workers.get(role).call(role+'_'+name,args);
 const records=[],files=[];
 const push=(role,result)=>records.push({role,result,sha256:createHash('sha256').update(JSON.stringify(result)).digest('hex')});
 try{
  // 1 Gaming first: a complete original small playable prototype.
  const plan=await call('gaming','plan',{project,genre,platform:'web',engine:'web',core_loop:'Explore the grid, reach the destination, repeat.',team_size:5});
  const playable=await call('gaming','playable_web',{width:8,height:8,goal:{x:7,y:7}});
  const blueprint=await call('gaming','code_blueprint',{width:8,height:8,goal:{x:7,y:7}});
  files.push(...playable.files.map(f=>({...f,area:'gaming'})),...blueprint.files.map(f=>({...f,area:'gaming'})));
  push('gaming',{plan,prototype:'gaming/index.html',code:'gaming/game.mjs',test:'gaming/game.test.mjs'});
  // 2 Marketing: no fabricated market statistics or publishing.
  const mk=await call('marketing','plan',{project,objective,constraints:[...constraints,'Real market evidence required; no invented metrics or claims.']});
  const calendar=await workers.get('marketing').call('marketing_content_calendar',{start:calendarStart,cadence_days:7,topics:['Original game design overview','Playtest feedback','Development progress']});
  push('marketing',{plan:mk,example_calendar:calendar,published:false});
  // 3 Technology: original runnable service skeleton with contract.
  const tech=await call('technology','plan',{project,objective,constraints:[...constraints,'Localhost-only generated service.']});
  const contract=await call('technology','api_contract',{title:project,version:'0.1.0',endpoints:[{path:'/health',method:'get',summary:'Health',authenticated:false},{path:'/square',method:'get',summary:'Integer square',authenticated:false}]});
  const service=await call('technology','service_blueprint',{service:project,maximum:100});
  files.push(...service.files.map(f=>({...f,area:'technology'})),{path:'openapi.json',content:JSON.stringify(contract,null,2),area:'technology'});
  push('technology',{plan:tech,contract:'technology/openapi.json',code:'technology/service.mjs',test:'technology/service.test.mjs'});
  // 4 Film: original planning material, no rendered movie claim.
  const fp=await call('film','plan',{project,objective,constraints:[...constraints,'Original project, no copied IP.']});
  const shots=await call('film','shot_timeline',{fps:'24',shots:[{id:'establish',scene:'intro',size:'wide',frames:72},{id:'detail',scene:'intro',size:'close',frames:48},{id:'resolve',scene:'outro',size:'medium',frames:96}]});
  const edl=await call('film','edl',{fps:'24',clips:[{reel:'A001',source_start_frame:0,length_frames:72},{reel:'A002',source_start_frame:0,length_frames:48},{reel:'A003',source_start_frame:0,length_frames:96}]});
  files.push({path:'shotlist.json',content:JSON.stringify(shots,null,2),area:'film'},{path:'sequence.edl',content:edl.content,area:'film'});
  push('film',{plan:fp,shotlist:'film/shotlist.json',edl:'film/sequence.edl',rendered:false});
  // 5 Series: an original illustrative season structure for the same project.
  const sp=await call('series','plan',{project,objective,constraints:[...constraints,'Canon and rights reviewed by owner.']});
  const bible=await call('series','bible',{title:project,premise:objective,tone:'Exploration and discovery',story_engine:'Each episode explores a new challenge; earlier decisions have later consequences.',world_rules:['Characters retain consequences of choices.','New information must have a documented source.'],characters:[{id:'explorer',name:'Explorer',goal:'Solve the next challenge',flaw:'Overconfidence',voice:'Direct and curious'}]});
  const arcs=await call('series','arc_map',{episodes:6,arcs:[{id:'discovery',setup_episode:1,payoff_episode:6,description:'A recurring mystery connects the challenges.'},{id:'trust',setup_episode:2,payoff_episode:5,description:'The explorer learns to rely on others.'}]});
  files.push({path:'bible.json',content:JSON.stringify(bible,null,2),area:'series'},{path:'arcs.json',content:JSON.stringify(arcs,null,2),area:'series'});
  push('series',{plan:sp,bible:'series/bible.json',arc_map:'series/arcs.json',released:false});
  const root=resolve(outDir);await mkdir(root,{mode:0o700});
  for(const area of domainOrder)await mkdir(join(root,area),{mode:0o700});
  const manifest=[];
  for(const f of files){if(!domainOrder.includes(f.area)||!/^[a-zA-Z0-9._-]+$/.test(f.path)||f.path==='.'||f.path==='..')throw Error('Ungültiger Artefaktname.');await writeFile(join(root,f.area,f.path),f.content,{flag:'wx',mode:0o600});manifest.push({path:f.area+'/'+f.path,sha256:createHash('sha256').update(f.content).digest('hex')});}
  const report={project,objective,order:domainOrder,records,artifacts:manifest,released:false,verified:false,status:'generated; execution, independent review and approval required'};
  await writeFile(join(root,'FOX-STUDIO-REPORT.json'),JSON.stringify(report,null,2),{flag:'wx',mode:0o600});return report;
 }finally{for(const w of workers.values())w.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [outDir,project='FOX-Original',objective='Create an original exploration project.']=process.argv.slice(2);
 if(!outDir){console.error('node src/five-studio.mjs NEW_OUTPUT_DIR [PROJECT_ID] [OBJECTIVE]');process.exitCode=2;}
 else try{const r=await buildFive({project,objective,outDir});console.log(JSON.stringify({status:r.status,order:r.order,artifacts:r.artifacts},null,2));}catch(e){console.error(e.message);process.exitCode=1;}
}
