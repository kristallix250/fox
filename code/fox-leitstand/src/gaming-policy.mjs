// SPDX-License-Identifier: AGPL-3.0-or-later
// Small trainable navigation policy; real weight updates, separate held-out maps.
import {generateCampaign,solve,initial,step,moves,replay} from '../campaign/core.mjs';
import {createHash} from 'node:crypto';import {mkdir,writeFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
const actions=Object.keys(moves),FEATURES=8,key=(x,y)=>x+','+y;
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function context(l){
 const walls=new Set(l.blocked.map(p=>key(p.x,p.y)));
 const distances=target=>{const out=new Map([[key(target.x,target.y),0]]),q=[target];for(let i=0;i<q.length;i++){const {x,y}=q[i],d=out.get(key(x,y));for(const [dx,dy] of Object.values(moves)){const xx=x+dx,yy=y+dy,k=key(xx,yy);if(xx>=0&&yy>=0&&xx<l.width&&yy<l.height&&!walls.has(k)&&!out.has(k)){out.set(k,d+1);q.push({x:xx,y:yy});}}}return out;};
 return {l,walls,beaconFields:l.beacons.map(distances),goalField:distances(l.goal)};
}
const stateKey=s=>key(s.x,s.y)+','+s.mask;
function candidates(ctx,s,visits){
 const {l,walls,beaconFields,goalField}=ctx,remaining=beaconFields.filter((_,i)=>!(s.mask&(1<<i))),fields=remaining.length?remaining:[goalField];
 const nearest=(x,y)=>Math.min(...fields.map(f=>f.get(key(x,y))??1000)),current=nearest(s.x,s.y);
 const out=[];for(const a of actions){
  const [dx,dy]=moves[a],x=s.x+dx,y=s.y+dy,k=key(x,y);if(x<0||y<0||x>=l.width||y>=l.height||walls.has(k))continue;
  const next=step(l,s,a),n=nearest(x,y),neighbors=actions.filter(d=>{const [u,v]=moves[d];return x+u>=0&&y+v>=0&&x+u<l.width&&y+v<l.height&&!walls.has(key(x+u,y+v));}).length;
  const goalDelta=(goalField.get(key(s.x,s.y))??1000)-(goalField.get(k)??1000);
  out.push({action:a,next,x:[Math.max(-1,Math.min(1,current-n)),next.mask!==s.mask?1:0,next.won?1:0,-Math.min(3,visits.get(stateKey(next))??0),neighbors/4,remaining.length?0:Math.max(-1,Math.min(1,goalDelta)),n===0?1:0,1]});
 }
 return out;
}
const score=(w,a)=>a.x.reduce((n,x,i)=>n+x*w[i],0);
function makeData(levels){
 const samples=[];for(const l of levels){const route=solve(l);if(!route)throw Error('Training level is unsolvable.');const ctx=context(l),visits=new Map();let s=initial(l);visits.set(stateKey(s),1);
  for(const a of route){const cs=candidates(ctx,s,visits),target=cs.findIndex(c=>c.action===a);if(target<0)throw Error('Expert route mismatch.');samples.push({cs,target});s=cs[target].next;visits.set(stateKey(s),(visits.get(stateKey(s))??0)+1);}
 }return samples;
}
function train(samples,epochs=20){
 const w=Array(FEATURES).fill(0);let lastLoss=null;
 for(let e=0;e<epochs;e++){let loss=0;for(let j=0;j<samples.length;j++){const {cs,target}=samples[(j+e*131)%samples.length],logits=cs.map(c=>score(w,c)),max=Math.max(...logits),exp=logits.map(v=>Math.exp(v-max)),sum=exp.reduce((a,b)=>a+b,0),prob=exp.map(v=>v/sum);loss-=Math.log(Math.max(1e-12,prob[target]));
   const grad=w.map((_,f)=>cs.reduce((g,c,i)=>g+(prob[i]-(i===target?1:0))*c.x[f],0));for(let f=0;f<w.length;f++)w[f]-=.035*grad[f]+.00003*w[f];
  }lastLoss=loss/samples.length;
 }return {weights:w,loss:lastLoss,epochs};
}
export function runPolicy(level,weights){
 if(!Array.isArray(weights)||weights.length!==FEATURES||weights.some(w=>!Number.isFinite(w)||Math.abs(w)>100))throw Error('Invalid trained weights.');
 const ctx=context(level);let s=initial(level);const visits=new Map([[stateKey(s),1]]),route=[];
 for(let i=0;i<Math.min(280,level.par*3+16)&&!s.won;i++){
  const cs=candidates(ctx,s,visits);if(!cs.length)break;
  // Same visit penalty for baseline and learned model; model weights are the only learned difference.
  cs.sort((a,b)=>(score(weights,b)+.6*b.x[3])-(score(weights,a)+.6*a.x[3]));
  const c=cs[0];route.push(c.action);s=c.next;visits.set(stateKey(s),(visits.get(stateKey(s))??0)+1);
 }const verified=replay(level,route);return {won:verified.won,moves:verified.moves,collisions:verified.collisions,actions:route};
}
function measure(levels,weights){const rows=levels.map(l=>{const r=runPolicy(l,weights);return {level:l.id,signature:digest([l.width,l.height,l.blocked,l.beacons]),won:r.won,moves:r.moves,par:l.par,collisions:r.collisions};});return {levels:rows.length,wins:rows.filter(r=>r.won).length,success_rate:rows.filter(r=>r.won).length/rows.length,mean_success_moves:rows.filter(r=>r.won).reduce((a,r)=>a+r.moves,0)/Math.max(1,rows.filter(r=>r.won).length),rows};}
export async function trainPolicy({directory}){
 const trainLevels=Array.from({length:18},(_,i)=>generateCampaign(401+i*7919).levels).flat(),fingerprint=l=>digest([l.width,l.height,l.blocked,l.beacons]),seen=new Set(trainLevels.map(fingerprint));
 const heldout=Array.from({length:8},(_,i)=>generateCampaign(900001+i*104729).levels).flat().filter(l=>!seen.has(fingerprint(l)));if(heldout.length<36)throw Error('Insufficient independent holdout levels.');
 const data=makeData(trainLevels),result=train(data),baseline=measure(heldout,Array(FEATURES).fill(0)),learned=measure(heldout,result.weights);
 const passed=learned.success_rate>=.65&&learned.success_rate>=baseline.success_rate+.10&&learned.rows.every(r=>r.collisions===0);
 const report={decision:passed?'PASS':'FAIL',algorithm:'supervised linear softmax policy, actual gradient updates',training_levels:trainLevels.length,training_transitions:data.length,heldout_levels:heldout.length,training:{epochs:result.epochs,loss:result.loss,weight_sha256:digest(result.weights)},baseline,learned,scope:'Original synthetic grid navigation only. No LLM training; exact solver remains available for verification.'};
 const root=resolve(directory);await mkdir(root,{mode:0o700,recursive:false});await writeFile(join(root,'policy-exam.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});if(passed)await writeFile(join(root,'gaming-policy-weights.json'),JSON.stringify({version:1,features:['distance_delta','collect','win','visited_penalty','mobility','goal_delta','target_cell','bias'],weights:result.weights,exam_sha256:digest(report)},null,2)+'\n',{flag:'wx',mode:0o600});return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{if(!process.argv[2])throw Error('node src/gaming-policy.mjs NEW_OUTPUT_DIRECTORY');const r=await trainPolicy({directory:process.argv[2]});console.log(JSON.stringify({decision:r.decision,training_levels:r.training_levels,heldout_levels:r.heldout_levels,baseline:r.baseline.success_rate,learned:r.learned.success_rate,training:r.training}));if(r.decision!=='PASS')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}}
