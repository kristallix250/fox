// SPDX-License-Identifier: AGPL-3.0-or-later
// End-to-end, operator-invoked original vertical-slice production; no publishing.
import {mkdir,readFile,writeFile,copyFile,readdir,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import {createHash,randomUUID} from 'node:crypto';
import {generateCampaign,solve,replay} from '../campaign/core.mjs';
import {startCampaign} from '../campaign/server.mjs';
import {makeCinematic,inspectCinematic} from './cinematic.mjs';
import {openIpc} from './ipc-client.mjs';
const source=fileURLToPath(new URL('../campaign/',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const json=(dir,name,data)=>writeFile(join(dir,name),JSON.stringify(data,null,2)+'\n',{mode:0o600,flag:'wx'});
const files=['core.mjs','server.mjs','index.html','game.mjs','style.css'];
const descriptions=[
 ['A faint signal survives the collapsed relay.','The scout opens the Aurora Gate.'],
 ['The vault reveals that the signals are fragments of a map.','The scout preserves the echo fragment.'],
 ['The array decodes a coordinate rather than a message.','The scout links the coordinate to the earlier fragment.'],
 ['A fractured relay reveals the missing interval.','The scout completes the interval without changing the prior map.'],
 ['The ring reveals why the relays went silent.','The scout retains the recovered explanation.'],
 ['The final meridian unites the recovered fragments.','The scout restores the route and leaves the source unresolved for further discovery.']
];
async function manifest(root,relative=''){
 const rows=[];for(const e of (await readdir(join(root,relative),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const p=relative?relative+'/'+e.name:e.name;if(e.isSymbolicLink())throw Error('Symlinks not allowed.');if(e.isDirectory()){if(e.name!=='frames')rows.push(...await manifest(root,p));}else if(e.isFile()){if(p==='manifest.json'||p==='final-exam.json')continue;const b=await readFile(join(root,p));rows.push({path:p,bytes:b.length,sha256:sha(b)});}
 }return rows;
}
export async function verifyReleaseManifest(directory){
 const root=resolve(directory),saved=JSON.parse(await readFile(join(root,'manifest.json'),'utf8')),actual=await manifest(root);
 return {passed:JSON.stringify(saved.artifacts)===JSON.stringify(actual),artifacts:actual.length};
}
async function produce(root,seed,samples,render){
 const dirs=Object.fromEntries(['gaming','marketing','technology','film','series'].map(d=>[d,join(root,d)]));
 for(const dir of Object.values(dirs))await mkdir(dir,{mode:0o700});
 const campaign=generateCampaign(seed);for(const file of files)await copyFile(join(source,file),join(dirs.gaming,file));await json(dirs.gaming,'campaign.json',campaign);
 const routes=campaign.levels.map(l=>({id:l.id,actions:solve(l)}));await json(dirs.gaming,'solution-routes.json',routes);
 const workers=new Map(['marketing','technology','film','series'].map(r=>[r,openIpc(r,{timeout:10000})]));
 const call=(r,n,args)=>workers.get(r).call(r+'_'+n,args);
 try{
  // Marketing plan explicitly provisional until the complete phase exam.
  const strategy=await call('marketing','plan',{project:'FOX-Meridian',objective:'Recruit voluntary internal playtesters for the original signal-collection puzzle.',constraints:['No publication or spend.','Do not infer market traction from generated artifacts.','Only use fact claims accepted by the phase exam.']});
  const claims=[{id:'sectors',text:'Six playable sectors',gate:'six-solvable-sectors'},{id:'replay',text:'Moves can be checked by the local replay service',gate:'actual-http-replays'},{id:'trailer',text:'Original animated 3D preview',gate:'actual-video-and-animation'},{id:'performance',text:'Guaranteed performance across devices',gate:'unmeasured-performance'}];
  await json(dirs.marketing,'campaign-draft.json',{status:'draft',published:false,spend_authorized_cents:0,positioning:'A compact original signal-recovery puzzle across six sectors.',audience_hypothesis:'Puzzle players who enjoy route planning and replay challenges.',strategy,claims,creative:[{channel:'internal feedback',asset:'gaming/index.html',purpose:'Playtest six levels'},{channel:'internal screening',asset:'film/trailer.mp4',purpose:'Share a preview after review'}],measurement_plan:{event:'verified completed sector',metric:'completed sectors / started sectors',collection:'Voluntary future test; no telemetry enabled.',market_evidence:'not collected'}});
  // Technology contract and real local runtime use the same campaign package.
  const api=await call('technology','api_contract',{title:'FOX Meridian Replay Service',version:'0.6.0',endpoints:[{path:'/health',method:'get',summary:'Local service health',authenticated:false},{path:'/campaign.json',method:'get',summary:'Campaign definition',authenticated:false},{path:'/api/replay',method:'post',summary:'Server validates submitted actions',authenticated:false}]});
  api.paths['/api/replay'].post.requestBody={required:true,content:{'application/json':{schema:{type:'object',additionalProperties:false,required:['level','actions'],properties:{level:{type:'string',pattern:'^sector-[1-6]$'},actions:{type:'array',maxItems:1000,items:{type:'string',enum:['up','down','left','right']}}}}}}};api.paths['/api/replay'].post.responses['400']={description:'Invalid action or sector'};api.paths['/api/replay'].post.responses['403']={description:'Origin or host denied'};
  await json(dirs.technology,'openapi.json',api);await json(dirs.technology,'deployment-policy.json',{bind:'127.0.0.1',external_network:false,telemetry:false,credentials:false,public_release:false,cloudflare:'Existing private tool worker unchanged; this game server not deployed.'});
  // Film: three actual camera shots from the first sector's solved game state.
  const shotlist=await call('film','shot_timeline',{fps:'24',shots:[{id:'establish',scene:'meridian',size:'wide',frames:12},{id:'traverse',scene:'meridian',size:'medium',frames:26},{id:'arrival',scene:'meridian',size:'close',frames:10}]});
  await json(dirs.film,'shotlist.json',shotlist);
  let cinematicError=null;if(render)try{await makeCinematic({level:campaign.levels[0],directory:join(dirs.film,'sequence'),samples});}catch(e){cinematicError=String(e.message).slice(0,2500);}
  else cinematicError='Rendering explicitly disabled for unit tests; not a production pass.';
  // Series: all six episodes use the campaign worlds and immutable continuity events.
  const episodes=campaign.levels.map((l,i)=>({episode:i+1,sector:l.id,title:l.name,setup:descriptions[i][0],payoff:descriptions[i][1],requires:i?['fragment-'+i]:[],learns:['fragment-'+(i+1)],beacons:l.beacons.length}));
  const knowledge=await call('series','knowledge_continuity',{initial:[{character:'scout',facts:[]}],events:episodes.map(e=>({episode:e.episode,order:1,character:'scout',learns:e.learns,uses:e.requires}))});
  const arcs=await call('series','arc_map',{episodes:6,arcs:[{id:'map',setup_episode:1,payoff_episode:6,description:'Every fragment contributes to the final Meridian route.'},{id:'silence',setup_episode:2,payoff_episode:5,description:'The missing interval yields an explanation for the relay silence.'}]});
  const recaps=[];const events=episodes.map(e=>({episode:e.episode,order:1,text:e.payoff,essential:true}));
  for(let episode=2;episode<=6;episode++)recaps.push(await call('series','recap',{target_episode:episode,events,maximum:5}));
  await json(dirs.series,'season-bible.json',{title:'FOX Meridian',status:'original development draft',premise:'A solitary scout recovers six fragments from a silent relay network. Each fragment changes what the scout can infer, without rewriting earlier facts.',characters:[{id:'scout',goal:'Recover the route',flaw:'Trusts literal readings too quickly',arc:'Learns to validate each fragment before making assumptions.'}],world_rules:['Knowledge must be established before use.','Recovered fragments persist between sectors.','Unrevealed information cannot appear in prior recaps.'],episodes,arcs,knowledge,recaps});
  return {dirs,campaign,routes,claims,cinematicError,shotlist,episodes,knowledge,recaps};
 }finally{for(const w of workers.values())w.close();}
}
async function endExam(root,p){
 const checks=[],verify=(name,passed,evidence)=>checks.push({name,passed:Boolean(passed),evidence});
 // Every criterion is evaluated only after production has finished.
 const results=p.campaign.levels.map((l,i)=>({id:l.id,par:l.par,replay:replay(l,p.routes[i].actions??[])}));
 verify('six-solvable-sectors',results.length===6&&results.every(r=>r.replay.won&&r.replay.moves===r.par&&r.replay.collisions===0),results.map(r=>({id:r.id,moves:r.replay.moves,par:r.par,won:r.replay.won})));
 verify('signal-collection-required',p.campaign.levels.every(l=>replay(l,[]).won===false&&l.beacons.length>0),p.campaign.levels.map(l=>l.beacons.length));
 let app;
 try{
  // Import the actual packaged server, not a mock or source-only copy.
  const {startCampaign:serve}=await import(pathToFileURL(join(p.dirs.gaming,'server.mjs')));app=await serve(0);
  const post=(body,origin=app.url)=>fetch(app.url+'/api/replay',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
  const responses=[];for(const r of p.routes){const res=await post({level:r.id,actions:r.actions});responses.push({status:res.status,...await res.json()});}
  verify('actual-http-replays',responses.length===6&&responses.every((r,i)=>r.status===200&&r.won&&r.rating==='gold'&&r.moves===p.campaign.levels[i].par),responses);
  const forged=await post({level:p.routes[0].id,actions:[],won:true}),outsider=await post({level:p.routes[0].id,actions:[]},'https://example.test'),invalid=await post({level:p.routes[0].id,actions:['teleport']});
  verify('untrusted-http-rejected',forged.status===400&&outsider.status===403&&invalid.status===400,{forged:forged.status,outsider:outsider.status,invalid:invalid.status});
  const start=performance.now(),batch=await Promise.all(Array.from({length:24},()=>fetch(app.url+'/health'))),ms=performance.now()-start;
  verify('local-service-health',batch.every(r=>r.status===200),{requests:batch.length,elapsed_ms:Math.round(ms*100)/100,scope:'Localhost functional smoke run, not cross-device or production benchmark.'});await Promise.all(batch.map(r=>r.arrayBuffer()));
  const page=await fetch(app.url+'/');verify('packaged-ui-delivered',page.status===200&&(await page.text()).includes('Meridian'),{http_status:page.status,scope:'HTTP + source; browser rendering not verified.'});
 }catch(e){verify('actual-http-replays',false,String(e.message));}finally{await app?.close();}
 try{
  if(p.cinematicError)throw Error(p.cinematicError);
  const m=await inspectCinematic(join(p.dirs.film,'sequence'));verify('actual-video-and-animation',m.source_frames===48&&m.decoded_frames===48&&m.unique_source_frames>=24&&m.unique_decoded_frames>=24&&m.codec==='h264'&&m.width===480&&m.height===270&&Math.abs(m.duration-2)<.05&&m.glb_animations>=1&&m.blend_bytes>0,m);
  await copyFile(join(p.dirs.film,'sequence','trailer.mp4'),join(p.dirs.film,'trailer.mp4'));
 }catch(e){verify('actual-video-and-animation',false,String(e.message).slice(0,2500));}
 verify('frame-accurate-shotlist',p.shotlist.total_frames===48&&p.shotlist.seconds===2,p.shotlist.shots.map(s=>({id:s.id,frames:s.frames})));
 verify('six-episode-canon',p.episodes.length===6&&p.episodes.every((e,i)=>e.sector===p.campaign.levels[i].id)&&p.knowledge.consistent===true&&p.recaps.every(r=>r.source_events.every(e=>e.episode<r.episode)),{episodes:p.episodes.length,knowledge:p.knowledge,recaps:p.recaps.map(r=>({episode:r.episode,sources:r.source_events}))});
 const by=new Map(checks.map(c=>[c.name,c.passed]));
 const claimGate=p.claims.map(c=>({...c,accepted:by.get(c.gate)===true}));await json(p.dirs.marketing,'claim-gate.json',{published:false,claims:claimGate});verify('marketing-unmeasured-claims-held',claimGate.filter(c=>c.id==='performance').every(c=>!c.accepted)&&claimGate.filter(c=>c.accepted).every(c=>by.get(c.gate)===true),claimGate);
 const artifacts=await manifest(root);await json(root,'manifest.json',{version:1,artifacts});verify('artifact-integrity',(await verifyReleaseManifest(root)).passed,{files:artifacts.length});
 const report={decision:checks.every(c=>c.passed)?'PASS':'FAIL',checks,published:false,scope:'Original six-sector vertical slice, short animated preview, draft marketing and series plan. Not complete domain mastery.'};await json(root,'final-exam.json',report);return report;
}
export async function buildRelease({directory,seed=20261219,render=true,maxRepairs=1}){
 if(!Number.isSafeInteger(maxRepairs)||maxRepairs<0||maxRepairs>1)throw Error('At most one repair profile.');
 const root=join(resolve(directory),'meridian-'+randomUUID());await mkdir(root,{recursive:true,mode:0o700});await json(root,'production-plan.json',{seed,order:['gaming','marketing','technology','film','series'],acceptance:'One combined exam after all five departments have produced artifacts.',render_profiles:[12,8],maxRepairs});
 const attempts=[];for(let i=0;i<=maxRepairs;i++){
  const path=join(root,'attempt-'+(i+1));await mkdir(path,{mode:0o700});const p=await produce(path,seed,i?8:12,render),exam=await endExam(path,p);attempts.push({directory:path,decision:exam.decision,failed:exam.checks.filter(c=>!c.passed).map(c=>c.name),checks:exam.checks});
  if(exam.decision==='PASS'||!render||!attempts.at(-1).failed.includes('actual-video-and-animation'))break;
 }
 const result={directory:root,decision:attempts.at(-1).decision,attempts,mastery_claim:false};await json(root,'release-report.json',result);return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [directory,seed]=process.argv.slice(2);if(!directory)throw Error('node src/studio-release.mjs DIRECTORY [SEED]');const r=await buildRelease({directory,seed:seed===undefined?20261219:Number(seed)});console.log(JSON.stringify(r,null,2));if(r.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
