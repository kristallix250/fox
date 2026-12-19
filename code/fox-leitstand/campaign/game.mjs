// SPDX-License-Identifier: AGPL-3.0-or-later
import {initial,step,moves} from './core.mjs';
const $=id=>document.getElementById(id),canvas=$('board'),ctx=canvas.getContext('2d');
const campaign=await (await fetch('/campaign.json')).json();let index=0,level,state,actions=[],pending=false,revision=0;
const bitCount=n=>n.toString(2).replaceAll('0','').length;
function polygon(points,fill,stroke){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}}
function draw(){
 const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);const grad=ctx.createRadialGradient(w/2,h/2,80,w/2,h/2,w/1.5);grad.addColorStop(0,'#1c373b');grad.addColorStop(1,'#0b151a');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 const tile=Math.min(110,680/(level.width+level.height)),sy=tile*.52,ox=w/2-(level.width-level.height)*tile/2,oy=125;
 const p=(x,y,z=0)=>[ox+(x-y)*tile,oy+(x+y)*sy-z];const diamond=(x,y,z,size)=>[p(x-size,y-size,z),p(x+size,y-size,z),p(x+size,y+size,z),p(x-size,y+size,z)];
 function box(x,y,z,height,size,color){const a=diamond(x,y,z,size),b=diamond(x,y,z+height,size);polygon([a[1],a[2],b[2],b[1]],color[1]);polygon([a[2],a[3],b[3],b[2]],color[2]);polygon(b,color[0],'#13262b');}
 for(let sum=0;sum<level.width+level.height-1;sum++)for(let x=0;x<level.width;x++){const y=sum-x;if(y<0||y>=level.height)continue;
  const dark=(x+y)%2===0;box(x,y,0,8,.485,[dark?'#4b6269':'#435961','#293b42','#344951']);
  if(level.goal.x===x&&level.goal.y===y)box(x,y,9,10,.31,['#f7b76c','#ac743e','#d28b4d']);
  const i=level.beacons.findIndex(b=>b.x===x&&b.y===y);if(i!==-1&&!(state.mask&(1<<i))){const q=p(x,y,34);ctx.shadowColor='#65e8c5';ctx.shadowBlur=22;polygon([[q[0],q[1]-19],[q[0]+15,q[1]],[q[0],q[1]+19],[q[0]-15,q[1]]],'#8bf5da');ctx.shadowBlur=0;}
  if(level.blocked.some(b=>b.x===x&&b.y===y))box(x,y,8,tile*.7,.32,['#9badb4','#354650','#4d616b']);
  if(state.x===x&&state.y===y){const q=p(x,y,34);ctx.shadowColor='#4df2b9';ctx.shadowBlur=22;ctx.fillStyle='#22cfae';ctx.beginPath();ctx.ellipse(q[0],q[1]+20,20,8,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;const cg=ctx.createRadialGradient(q[0]-9,q[1]-12,2,q[0],q[1],25);cg.addColorStop(0,'#ebfff9');cg.addColorStop(.4,'#67f1cf');cg.addColorStop(1,'#147765');ctx.fillStyle=cg;ctx.beginPath();ctx.arc(q[0],q[1],24,0,Math.PI*2);ctx.fill();}
 }
 $('sector').textContent='SEKTOR '+(index+1)+' / 6';$('signals').textContent='SIGNALE '+bitCount(state.mask)+' / '+level.beacons.length;$('steps').textContent=state.moves;$('par').textContent=level.par;$('collisions').textContent=state.collisions;
 $('accessible').textContent=Array.from({length:level.height},(_,y)=>Array.from({length:level.width},(_,x)=>state.x===x&&state.y===y?'A':level.blocked.some(b=>b.x===x&&b.y===y)?'#':level.goal.x===x&&level.goal.y===y?'G':level.beacons.some((b,i)=>b.x===x&&b.y===y&&!(state.mask&(1<<i)))?'S':'.').join(' ')).join('\n');
}
function load(){revision++;level=campaign.levels[index];state=initial(level);actions=[];pending=false;$('name').textContent=level.name;$('progress').textContent=(index+1)+' von '+campaign.levels.length;$('next').disabled=true;$('feedback').textContent='Alle Signale sammeln, dann das goldene Tor erreichen.';$('verification').textContent='';draw();}
async function move(a){if(pending||state.won||actions.length>=1000||!Object.hasOwn(moves,a))return;actions.push(a);state=step(level,state,a);draw();if(!state.won)return;
 const token=revision;pending=true;$('feedback').textContent='Tor erreicht. Replay wird geprüft.';
 try{const res=await fetch('/api/replay',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({level:level.id,actions})});const r=await res.json();if(token!==revision)return;if(!res.ok||!r.won)throw Error('Replay nicht bestätigt.');$('feedback').textContent='Sektor abgeschlossen · '+({gold:'Gold',silver:'Silber',bronze:'Bronze'}[r.rating]??'');$('verification').textContent='Server-Replay bestätigt.';$('next').disabled=false;if(index===campaign.levels.length-1){$('next').textContent='Kampagne neu starten';$('progress').textContent='6 / 6 abgeschlossen';}}
 catch(e){if(token===revision)$('verification').textContent='Keine Serverbestätigung · bitte neu starten.';}finally{if(token===revision)pending=false;}
}
document.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>move(b.dataset.move)));
window.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLButtonElement&&[' ','Enter'].includes(e.key))return;const a={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'}[e.key];if(a){e.preventDefault();move(a);}});
$('restart').addEventListener('click',load);$('next').addEventListener('click',()=>{index=(index+1)%campaign.levels.length;$('next').textContent='Nächster Sektor';load();});load();
