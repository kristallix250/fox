// SPDX-License-Identifier: AGPL-3.0-or-later
// Portable deterministic game simulation. No browser, network or filesystem dependencies.
export const moves=Object.freeze({up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]});
const key=(x,y)=>x+','+y;
const point=(p,w,h)=>p&&Object.keys(p).length===2&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h;
export function validateLevel(l){
 if(!l||!Number.isInteger(l.width)||!Number.isInteger(l.height)||l.width<3||l.height<3||l.width>10||l.height>10||typeof l.id!=='string'||!/^sector-[1-6]$/.test(l.id)||typeof l.name!=='string'||l.name.length>80||!point(l.start,l.width,l.height)||!point(l.goal,l.width,l.height)||!Array.isArray(l.blocked)||!Array.isArray(l.beacons)||l.beacons.length<1||l.beacons.length>4||!Number.isInteger(l.par)||l.par<1||l.par>300)throw Error('Invalid level.');
 const all=[l.start,l.goal,...l.blocked,...l.beacons];if(all.some(p=>!point(p,l.width,l.height))||new Set(all.map(p=>key(p.x,p.y))).size!==all.length)throw Error('Overlapping or invalid cells.');return l;
}
export function initial(l){validateLevel(l);return {x:l.start.x,y:l.start.y,mask:0,moves:0,collisions:0,won:false};}
export function step(l,s,action){
 if(!Object.hasOwn(moves,action))throw Error('Unknown action.');if(s.won)return s;
 const [dx,dy]=moves[action],x=s.x+dx,y=s.y+dy;
 if(x<0||y<0||x>=l.width||y>=l.height||l.blocked.some(p=>p.x===x&&p.y===y))return {...s,collisions:s.collisions+1};
 let mask=s.mask;const i=l.beacons.findIndex(p=>p.x===x&&p.y===y);if(i!==-1)mask|=1<<i;
 return {x,y,mask,moves:s.moves+1,collisions:s.collisions,won:x===l.goal.x&&y===l.goal.y&&mask===(1<<l.beacons.length)-1};
}
export function replay(l,actions){
 if(!Array.isArray(actions)||actions.length>1000||actions.some(a=>typeof a!=='string'||!Object.hasOwn(moves,a)))throw Error('Invalid actions.');
 let s=initial(l);const trace=[{x:s.x,y:s.y,mask:s.mask}];let consumed=0;for(const a of actions){if(s.won)break;s=step(l,s,a);trace.push({x:s.x,y:s.y,mask:s.mask});consumed++;}
 return {...s,consumed,trace,rating:s.won?s.moves<=l.par&&s.collisions===0?'gold':s.moves<=Math.ceil(l.par*1.5)?'silver':'bronze':null};
}
// Shortest-path search in position × collected-beacon state space; independent of step()/replay().
export function solve(l){
 validateLevel(l);const blocked=new Set(l.blocked.map(p=>key(p.x,p.y))),beacons=new Map(l.beacons.map((p,i)=>[key(p.x,p.y),1<<i])),full=(1<<l.beacons.length)-1;
 const start=[l.start.x,l.start.y,0],k=(x,y,m)=>x+','+y+','+m,q=[start],parent=new Map([[k(...start),null]]);
 for(let i=0;i<q.length;i++){const [x,y,m]=q[i],current=k(x,y,m);
  if(x===l.goal.x&&y===l.goal.y&&m===full){const path=[];let p=current;while(parent.get(p)){const [prev,a]=parent.get(p);path.push(a);p=prev;}return path.reverse();}
  for(const [a,[dx,dy]] of Object.entries(moves)){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=l.width||yy>=l.height||blocked.has(key(xx,yy)))continue;const mm=m|(beacons.get(key(xx,yy))??0),next=k(xx,yy,mm);if(!parent.has(next)){parent.set(next,[current,a]);q.push([xx,yy,mm]);}}
 }
 return null;
}
export function generateCampaign(seed=20261219){
 if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid 32-bit seed.');
 let state=seed>>>0;const rand=()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296;};
 const pick=a=>{const i=Math.floor(rand()*a.length);return a.splice(i,1)[0];};
 const names=['Aurora Gate','Echo Vault','Morrow Array','Glass Relay','Obsidian Ring','Last Meridian'],levels=[];
 for(let i=0;i<6;i++){
  const width=4+Math.floor(i/2),height=width,beaconCount=1+Math.floor(i/2);let accepted;
  for(let tries=0;tries<128&&!accepted;tries++){
   const start={x:0,y:0},goal={x:width-1,y:height-1},cells=[];for(let y=0;y<height;y++)for(let x=0;x<width;x++)if((x||y)&&(x!==goal.x||y!==goal.y))cells.push({x,y});
   const beacons=Array.from({length:beaconCount},()=>pick(cells)),blocked=Array.from({length:Math.floor(width*height*(.13+i*.016))},()=>pick(cells));
   const l={id:'sector-'+(i+1),name:names[i],width,height,start,goal,beacons,blocked,par:300},route=solve(l);
   if(route&&route.length>=width+height-2&&route.length<=80){l.par=route.length;accepted=l;}
  }
  if(!accepted)throw Error('No valid sector within generation budget.');levels.push(accepted);
 }
 return {id:'fox-meridian',title:'FOX Meridian',seed,levels,rules:'Recover every signal, then reach the amber gate. Collisions count against the rating.'};
}
