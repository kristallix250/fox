// SPDX-License-Identifier: AGPL-3.0-or-later
// Fast deterministic command paths and bounded, evidence-driven strategy comparison.
import {catalog,baseRoles} from './capability-bank.mjs';
import {obj,str,stop,check} from './schema.mjs';
import {tool} from './disciplines.mjs';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(x,k)=>x!==null&&typeof x==='object'&&Object.hasOwn(x,k);
const safe=k=>typeof k==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(k)&&!['constructor','prototype','__proto__'].includes(k);
const fields=(x,keys)=>plain(x)&&Object.keys(x).every(k=>keys.includes(k));
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
const parse=s=>{try{return JSON.parse(s);}catch{stop('Invalid command JSON.');}};
const validPath=p=>Array.isArray(p)&&p.length>=1&&p.length<=12&&p.every(k=>safe(k)||Number.isSafeInteger(k)&&k>=0);
function at(x,p){for(const k of p){if(!own(x,k))return undefined;x=x[k];}return x;}
function assertion(a){if(!fields(a,['path','op','expected'])||!validPath(a.path)||!['eq','lte','gte','exists','length_eq'].includes(a.op))stop('Invalid examination assertion.');
 if(a.op==='exists'){if(own(a,'expected'))stop('exists has no expected value.');}
 else if(!own(a,'expected')||!(a.expected===null||typeof a.expected==='string'||typeof a.expected==='boolean'||Number.isFinite(a.expected)))stop('Expected scalar required.');
 if(['lte','gte','length_eq'].includes(a.op)&&!Number.isFinite(a.expected))stop('Expected number required.');}
const test=(a,x)=>{const actual=at(x,a.path);const passed=a.op==='eq'?actual===a.expected:a.op==='exists'?actual!==undefined:a.op==='lte'?typeof actual==='number'&&actual<=a.expected:a.op==='gte'?typeof actual==='number'&&actual>=a.expected:(Array.isArray(actual)||typeof actual==='string')&&actual.length===a.expected;return {...a,actual:actual??null,passed};};
function resolveValue(x,inputs,outputs,depth=0){
 if(depth>10)stop('Command nesting limit.');
 if(Array.isArray(x))return x.map(v=>resolveValue(v,inputs,outputs,depth+1));
 if(plain(x)){
  if(own(x,'$input')||own(x,'$ref')){const k=own(x,'$input')?'$input':'$ref';if(Object.keys(x).length!==1||!validPath(x[k]))stop('Invalid reference.');const v=at(k==='$input'?inputs:outputs,x[k]);if(v===undefined)stop('Unresolved command reference.');return structuredClone(v);}
  for(const k of Object.keys(x))if(!safe(k))stop('Invalid argument key.');
  return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,resolveValue(v,inputs,outputs,depth+1)]));
 }
 return x;
}
const eq=(path,expected)=>({path,op:'eq',expected});
const exists=path=>({path,op:'exists'});
const actions=path=>path.slice(1).map((p,i)=>{const q=path[i],dx=p.x-q.x,dy=p.y-q.y;return dx===1&&dy===0?'right':dx===-1&&dy===0?'left':dx===0&&dy===1?'down':dx===0&&dy===-1?'up':stop('Invalid path step.');});
export function createCommandEngine(registry,roles=baseRoles){
 const all=catalog(registry,roles),allowed=new Map(all.filter(t=>t.automatic_allowed).map(t=>[t.role+':'+t.name,t]));
 function lookup(role,name){const t=allowed.get(role+':'+name);if(!t)stop('Unknown or owner-review-only tool.');return t;}
 function execute(role,name,args){const t=lookup(role,name);return registry(role).call(name,check(t.inputSchema,args));}
 function validateChain(steps){
  if(!Array.isArray(steps)||!steps.length||steps.length>12)stop('Chain must contain 1–12 bounded steps.');
  const ids=new Set();for(const s of steps){if(!fields(s,['id','role','tool','args','checks'])||!safe(s.id)||ids.has(s.id)||typeof s.role!=='string'||typeof s.tool!=='string'||!plain(s.args)||!Array.isArray(s.checks)||!s.checks.length||s.checks.length>12)stop('Invalid checked chain step.');ids.add(s.id);lookup(s.role,s.tool);s.checks.forEach(assertion);}
 }
 function runChain({steps,inputs={}}){
  if(!plain(inputs)||bytes({steps,inputs})>24000)stop('Invalid or oversized chain.');validateChain(steps);
  const outputs=Object.create(null),rows=[];let calls=0;const start=performance.now();
  for(const s of steps){const row={id:s.id,role:s.role,tool:s.tool};try{const args=resolveValue(s.args,inputs,outputs);check(lookup(s.role,s.tool).inputSchema,args);calls++;const result=execute(s.role,s.tool,args);if(bytes(result)>18000)stop('Output exceeds chain budget.');outputs[s.id]=result;row.output=result;}catch{row.error='Tool or dependency rejected the input.';}rows.push(row);}
  // Single final examination over the entire phase. No model certifies its own results.
  const checks=rows.map((r,i)=>({step:r.id,checks:r.error?[{passed:false,error:r.error}]:steps[i].checks.map(a=>test(a,r.output))}));
  const pass=checks.every(r=>r.checks.every(c=>c.passed));
  const result={decision:pass?'PASS':'FAIL',actual_tool_calls:calls,model_calls:0,elapsed_ms:Math.round((performance.now()-start)*1000)/1000,outputs:rows,exam:checks,scope:'Exact declared checks only.'};
  if(bytes(result)>64000)stop('Combined output exceeds chain budget.');return result;
 }
 const list=()=>[
  {command:':route',purpose:'Compute shortest grid path then independently replay it; checks reachability, victory and move count.',schema:allowed.get('gaming:gaming_pathfinding')?.inputSchema,available:allowed.has('gaming:gaming_pathfinding')&&allowed.has('gaming:gaming_replay')},
  {command:':render',purpose:'Frame-accurate timeline -> render estimate. Checks delivered frame count.',params:['fps','shots','seconds_per_frame','workers','efficiency'],available:allowed.has('film:film_shot_timeline')&&allowed.has('film:film_render_budget')},
  {command:':chain',purpose:'Run owner-declared ordered steps with $input and $ref paths, one final examination.',params:['steps','inputs'],available:true},
  {command:':strategy',purpose:'Execute and compare candidates under identical fixed checked chain and metric weights.',params:['steps','variants','metrics'],available:true}
 ];
 function route(args){
  if(!plain(args))stop('JSON object required.');let path,replay,error;let calls=0;const start=performance.now();
  check(lookup('gaming','gaming_pathfinding').inputSchema,args);
  try{calls++;path=execute('gaming','gaming_pathfinding',args);if(path.reachable&&path.path.length<=1001&&args.blocked.length<=1000){calls++;replay=execute('gaming','gaming_replay',{...args,actions:actions(path.path)});}else error='No replayable route under the execution bounds.';}catch{error='Path or replay rejected.';}
  const checks=[{criterion:'reachable',passed:path?.reachable===true},{criterion:'independent replay won',passed:replay?.won===true},{criterion:'shortest path move count',passed:!!replay&&replay.moves===path.cost}];
  return {decision:checks.every(c=>c.passed)?'PASS':'FAIL',actual_tool_calls:calls,model_calls:0,elapsed_ms:Math.round((performance.now()-start)*1000)/1000,path,replay,error,exam:checks,scope:'Exact path and replay checks only.'};
 }
 function render(args){
  if(!fields(args,['fps','shots','seconds_per_frame','workers','efficiency']))stop('Invalid render inputs.');
  const {fps,shots,seconds_per_frame,workers,efficiency}=args;const frames=Array.isArray(shots)?shots.reduce((n,s)=>n+s.frames,0):0;
  check(lookup('film','film_shot_timeline').inputSchema,{fps,shots});check(lookup('film','film_render_budget').inputSchema,{frames,seconds_per_frame,workers,efficiency});
  return runChain({steps:[{id:'timeline',role:'film',tool:'film_shot_timeline',args:{fps,shots},checks:[eq(['total_frames'],frames)]},{id:'render',role:'film',tool:'film_render_budget',args:{frames:{$ref:['timeline','total_frames']},seconds_per_frame,workers,efficiency},checks:[exists(['estimated_wall_hours'])]}]});
 }
 function strategy({steps,variants,metrics}){
  validateChain(steps);
  if(!Array.isArray(variants)||variants.length<2||variants.length>8||variants.length*steps.length>48||!Array.isArray(metrics)||!metrics.length||metrics.length>8)stop('Strategy budget exceeded.');
  const ids=new Set();for(const v of variants){if(!fields(v,['id','inputs'])||!safe(v.id)||ids.has(v.id)||!plain(v.inputs))stop('Invalid strategy variant.');ids.add(v.id);}
  for(const m of metrics){if(!fields(m,['name','path','direction','min','max','weight'])||!safe(m.name)||!validPath(m.path)||!['min','max'].includes(m.direction)||!Number.isFinite(m.min)||!Number.isFinite(m.max)||m.max<=m.min||!Number.isFinite(m.weight)||m.weight<=0||m.weight>100)stop('Invalid metric contract.');}
  const keys=metrics.map(m=>m.name);if(new Set(keys).size!==keys.length)stop('Duplicate metric name.');
  // All variants run the same immutable steps and checks. Inputs alone vary.
  const compared=variants.map(v=>{const report=runChain({steps,inputs:v.inputs}),outputs=Object.fromEntries(report.outputs.filter(r=>!r.error).map(r=>[r.id,r.output]));const values=metrics.map(m=>at(outputs,m.path));const eligible=report.decision==='PASS'&&values.every((x,j)=>typeof x==='number'&&Number.isFinite(x)&&x>=metrics[j].min&&x<=metrics[j].max);
   const score=eligible?metrics.reduce((s,m,j)=>s+m.weight*(m.direction==='max'?(values[j]-m.min)/(m.max-m.min):(m.max-values[j])/(m.max-m.min)),0)/metrics.reduce((n,m)=>n+m.weight,0):null;
   return {id:v.id,eligible,score,values:Object.fromEntries(metrics.map((m,j)=>[m.name,values[j]??null])),decision:report.decision,actual_tool_calls:report.actual_tool_calls,exam:report.exam};});
  const eligible=compared.filter(x=>x.eligible);
  const dominates=(a,b)=>metrics.every(m=>m.direction==='min'?a.values[m.name]<=b.values[m.name]:a.values[m.name]>=b.values[m.name])&&metrics.some(m=>m.direction==='min'?a.values[m.name]<b.values[m.name]:a.values[m.name]>b.values[m.name]);
  const pareto=eligible.filter(b=>!eligible.some(a=>a!==b&&dominates(a,b))).map(x=>x.id);
  const ranked=eligible.filter(x=>pareto.includes(x.id)).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return {decision:ranked.length?'PASS':'FAIL',recommendation:ranked[0]?.id??null,pareto,ranking:ranked.map(x=>x.id),compared,metrics,actual_tool_calls:compared.reduce((n,x)=>n+x.actual_tool_calls,0),model_calls:0,scope:'Ranks actual tool outputs under owner-defined bounds and weights; estimated inputs remain estimates, not market guarantees.'};
 }
 function run(command){if(typeof command!=='string'||command.length>24000)stop('Command too large.');const match=/^(:[a-z]+)\s+([\s\S]+)$/.exec(command.trim());if(!match)stop('Use :route, :render, :chain or :strategy followed by a JSON object.');const args=parse(match[2]);if(!plain(args))stop('JSON object required.');
  if(match[1]===':route')return route(args);if(match[1]===':render')return render(args);
  if(match[1]===':chain'&&fields(args,['steps','inputs']))return runChain(args);
  if(match[1]===':strategy'&&fields(args,['steps','variants','metrics']))return strategy(args);
  stop('Unknown or invalid command. No shell execution.');
 }
 return Object.freeze({list,run,runChain,strategy});
}
export function commandTools(registry,roles=baseRoles){
 const engine=createCommandEngine(registry,roles);
 return {
  fox_command_catalog:tool('List deterministic short commands and their actual required inputs.',obj({}),engine.list),
  fox_command_run:tool('Execute a bounded checked tool chain without a model call. Use :route/:render/:chain followed by JSON. Never shell.',obj({command:str(24000)}),a=>{const result=engine.run(a.command);if(bytes(result)>64000)stop('Command result exceeds transport budget.');return result;}),
  fox_strategy_engine:tool('Compare real tool-chain candidates with identical invariant checks, declared metric bounds, Pareto frontier and weighted ranking. No model-based self-certification.',obj({contract_json:str(24000)}),a=>{const v=parse(a.contract_json);if(!fields(v,['steps','variants','metrics']))stop('Invalid strategy contract.');const r=engine.strategy(v);if(bytes(r)>64000)stop('Strategy result exceeds transport budget.');return r;})
 };
}
