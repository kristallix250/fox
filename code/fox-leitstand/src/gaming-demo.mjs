// SPDX-License-Identifier: AGPL-3.0-or-later
import {openIpc} from './ipc-client.mjs';
const worker=openIpc('gaming');
try {
 const plan=await worker.call('gaming_plan',{project:'Fox-Original',genre:'Puzzle',platform:'web',engine:'web',core_loop:'Navigieren, Ziel erreichen, neue Herausforderung.',team_size:4});
 const path=await worker.call('gaming_pathfinding',{width:5,height:5,start:{x:0,y:0},goal:{x:4,y:4},blocked:[{x:1,y:0},{x:1,y:1}]});
 const code=await worker.call('gaming_code_blueprint',{width:5,height:5,goal:{x:4,y:4}});
 console.log(JSON.stringify({plan,path,code},null,2));
}finally{worker.close()}
