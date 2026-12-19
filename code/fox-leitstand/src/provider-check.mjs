// SPDX-License-Identifier: AGPL-3.0-or-later
// Explicit operator-invoked live probe. Never prints credential contents or raw provider errors.
import {modelFromEnv} from './model-client.mjs';
import {openIpc} from './ipc-client.mjs';
import {fileURLToPath} from 'node:url';import {resolve} from 'node:path';
export async function verifyProvider(model){
 const models=typeof model.models==='function'?await model.models():null;
 if(models&&!models.some(m=>m.id===model.name))throw Error('Selected model was not returned by the account model list.');
 const fox=openIpc('fox'),game=openIpc('gaming');
 try{
  const plan=await fox.call('fox_architecture_plan',{tasks:[{id:'route',duration:1,depends_on:[]},{id:'replay',duration:1,depends_on:['route']}]});
  const level={width:3,height:3,start:{x:0,y:0},goal:{x:2,y:0},blocked:[{x:1,y:0}]};
  const proposed=await model.json('Return exactly one JSON object with property actions (array of up/down/left/right) giving a shortest valid route for the supplied grid. Do not output explanations.',{level,objective:'Reach goal in exactly 4 moves.',plan});
  if(!proposed||Object.keys(proposed).length!==1||!Array.isArray(proposed.actions)||proposed.actions.length!==4)throw Error('Model did not meet route contract.');
  const result=await game.call('gaming_replay',{...level,actions:proposed.actions});
  return {provider:model.provider,model:model.name??model.identity,model_list_confirmed:models?true:null,fox_plan:plan,replay:{won:result.won,moves:result.moves},decision:result.won&&result.moves===4&&result.log.every(m=>m.moved)?'PASS':'FAIL',scope:'One small live model-to-real-IPC functional check; not universal competence.'};
 }finally{fox.close();game.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv[2]!=='--live'){console.error('Run with --live to explicitly permit one provider inference call.');process.exitCode=2;}
 else try{const r=await verifyProvider(modelFromEnv());console.log(JSON.stringify(r,null,2));if(r.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
