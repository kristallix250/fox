// SPDX-License-Identifier: AGPL-3.0-or-later
import {str,integer,number,choice,arr,obj,stop} from './schema.mjs';
import {id,n,pos,cnt,bool,tool,unique} from './disciplines.mjs';
const pt=obj({x:integer(0,63),y:integer(0,63)});
export const gamingExtra={
 gaming_state_graph:tool('Prüft deterministische State-Machine auf unerreichbare und terminale Zustände.',obj({states:arr(id,1,100),initial:id,transitions:arr(obj({from:id,event:id,to:id}),0,500)}),a=>{
  unique(a.states,'State');unique(a.transitions.map(t=>t.from+':'+t.event),'Transition');const all=new Set(a.states);if(!all.has(a.initial)||a.transitions.some(t=>!all.has(t.from)||!all.has(t.to)))stop('Unbekannter Zustand.');
  const reachable=new Set([a.initial]),todo=[a.initial];while(todo.length){const s=todo.shift();for(const t of a.transitions.filter(t=>t.from===s))if(!reachable.has(t.to)){reachable.add(t.to);todo.push(t.to);}}
  return {reachable:[...reachable],unreachable:a.states.filter(s=>!reachable.has(s)),terminal:a.states.filter(s=>!a.transitions.some(t=>t.from===s))};
 }),
 gaming_replay:tool('Spielt deterministische Grid-Eingaben nach, einschließlich Hindernissen, Sieg und Replay-Log.',obj({width:integer(1,64),height:integer(1,64),start:pt,goal:pt,blocked:arr(pt,0,1000),actions:arr(choice('up','down','left','right'),0,1000)}),a=>{
  const inbounds=p=>p.x<a.width&&p.y<a.height,key=p=>p.x+':'+p.y;if(![a.start,a.goal,...a.blocked].every(inbounds))stop('Koordinate außerhalb Feld.');
  const blocked=new Set(a.blocked.map(key));if(blocked.has(key(a.start))||blocked.has(key(a.goal)))stop('Start/Ziel blockiert.');let p={...a.start},won=key(p)===key(a.goal),moves=0;const delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]},log=[];
  for(const action of a.actions){if(won)break;const [dx,dy]=delta[action],next={x:p.x+dx,y:p.y+dy};const moved=next.x>=0&&next.y>=0&&inbounds(next)&&!blocked.has(key(next));if(moved){p=next;moves++;}won=key(p)===key(a.goal);log.push({action,x:p.x,y:p.y,moved,won});}return {position:p,moves,won,log};
 }),
 gaming_collision:tool('AABB-Schnittprüfung mit Überlappungsflächen und Kollisionspaaren.',obj({boxes:arr(obj({id,x:number(-1e6,1e6),y:number(-1e6,1e6),w:pos,h:pos}),1,250)}),a=>{
  unique(a.boxes.map(b=>b.id),'Collider');const pairs=[];for(let i=0;i<a.boxes.length;i++)for(let j=i+1;j<a.boxes.length;j++){const p=a.boxes[i],q=a.boxes[j],w=Math.min(p.x+p.w,q.x+q.w)-Math.max(p.x,q.x),h=Math.min(p.y+p.h,q.y+q.h)-Math.max(p.y,q.y);if(w>0&&h>0)pairs.push({a:p.id,b:q.id,overlap_area:w*h});}return {pairs,count:pairs.length};
 }),
 gaming_lod_budget:tool('Summiert Polygonbudget aus tatsächlich sichtbaren Instanzen und LOD-Stufen.',obj({budget:cnt,groups:arr(obj({id,instances:cnt,triangles_per_instance:cnt,lod_multiplier:number(0,1)}),1,100)}),a=>{
  unique(a.groups.map(g=>g.id),'Gruppe');const groups=a.groups.map(g=>({id:g.id,triangles:Math.ceil(g.instances*g.triangles_per_instance*g.lod_multiplier)})),total=groups.reduce((s,g)=>s+g.triangles,0);return {groups,total,remaining:a.budget-total,within_budget:total<=a.budget,note:'Dreiecksbudget ist kein FPS-Benchmark.'};
 }),
 gaming_playable_web:tool('Generiert eigenständiges original spielbares HTML-Gridspiel mit Tastatur und Touchsteuerung.',obj({width:integer(3,14),height:integer(3,14),goal:pt}),a=>{
  if(a.goal.x>=a.width||a.goal.y>=a.height||(!a.goal.x&&!a.goal.y))stop('Ungültiges Ziel.');
  const code=`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FOX Trail</title><style>
body{font-family:system-ui;background:#101b23;color:#eef6fa;margin:0;padding:24px;display:grid;justify-items:center;gap:14px}h1{margin:0}#board{display:grid;grid-template-columns:repeat(${a.width},1fr);width:min(90vw,540px);aspect-ratio:${a.width}/${a.height};gap:3px}.cell{border-radius:4px;background:#253c49}.player{background:#ff9354}.goal{background:#6be0b1}.win{background:#fff386}.controls{display:grid;grid-template-columns:repeat(3,68px);gap:8px}button{background:#344f60;color:white;border:1px solid #87a9bb;border-radius:8px;min-height:44px;font-size:20px;cursor:pointer}button:focus-visible{outline:3px solid #fff386}</style></head>
<body><h1>FOX Trail</h1><p>Erreiche das grüne Ziel. Pfeiltasten oder Tasten unten.</p><div id="board" aria-label="Spielfeld"></div><p id="status" role="status"></p><div class="controls"><span></span><button data-a="up" aria-label="Hoch">↑</button><span></span><button data-a="left" aria-label="Links">←</button><button data-a="down" aria-label="Runter">↓</button><button data-a="right" aria-label="Rechts">→</button></div><button id="restart">Neu starten</button>
<script type="module">const W=${a.width},H=${a.height},goal=${JSON.stringify(a.goal)},board=document.querySelector('#board'),status=document.querySelector('#status');let p,moves,won;const cells=Array.from({length:W*H},()=>{const c=document.createElement('div');c.className='cell';board.append(c);return c});
function draw(){cells.forEach(c=>c.className='cell');cells[goal.y*W+goal.x].classList.add('goal');cells[p.y*W+p.x].classList.add(won?'win':'player');status.textContent=won?'Ziel erreicht in '+moves+' Zügen!':'Position '+(p.x+1)+' / '+(p.y+1)+' · Züge '+moves;}
function reset(){p={x:0,y:0};moves=0;won=false;draw()}
function step(a){if(won)return;const d={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[a];if(!d)return;const x=Math.max(0,Math.min(W-1,p.x+d[0])),y=Math.max(0,Math.min(H-1,p.y+d[1]));moves+=Number(x!==p.x||y!==p.y);p={x,y};won=x===goal.x&&y===goal.y;draw()}
document.addEventListener('keydown',e=>{const a={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[e.key];if(a){e.preventDefault();step(a)}});document.querySelectorAll('[data-a]').forEach(b=>b.addEventListener('click',()=>step(b.dataset.a)));document.querySelector('#restart').addEventListener('click',reset);reset();</script></body></html>`;
  return {files:[{path:'index.html',content:code}],status:'generated; browser playtest required',original:true};
 })
};
