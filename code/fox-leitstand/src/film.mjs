// SPDX-License-Identifier: AGPL-3.0-or-later
import {str,integer,number,choice,arr,obj,stop} from './schema.mjs';
import {id,n,pos,cnt,bool,tool,unique,ratio,specialtyTools} from './disciplines.mjs';
const fps=choice('24','25','30','50','60');
const scene=obj({id,location:id,cast:arr(id,0,20),props:arr(id,0,30),minutes:integer(1,240),day:choice('day','night'),vfx:bool});
const tc=(f,rate)=>[Math.floor(f/rate/3600),Math.floor(f/rate/60)%60,Math.floor(f/rate)%60,f%rate].map(x=>String(x).padStart(2,'0')).join(':');
const subtime=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(ms%1000).padStart(3,'0');
export const film={
 ...specialtyTools('film'),
 film_beat_sheet:tool('Berechnet flexible Drei-Akt-Zeitabschnitte und ordnet Zielbeats zu.',obj({runtime_minutes:integer(1,300),act1_fraction:number(.1,.45),act2_fraction:number(.2,.8),beats:arr(obj({id,act:integer(1,3),description:str(300),weight:pos}),3,50)}),a=>{
  unique(a.beats.map(b=>b.id),'Beat');const f=[a.act1_fraction,a.act2_fraction,1-a.act1_fraction-a.act2_fraction];if(f[2]<.1)stop('Dritter Akt benötigt >=10 % der Zeit.');let offset=0;const out=[];
  for(let i=1;i<=3;i++){const bs=a.beats.filter(b=>b.act===i);if(!bs.length)stop('Jeder Akt braucht Beats.');const total=bs.reduce((s,b)=>s+b.weight,0);for(const b of bs){const sec=a.runtime_minutes*60*f[i-1]*b.weight/total;out.push({...b,start_seconds:offset,end_seconds:offset+sec});offset+=sec;}}
  return {runtime_seconds:a.runtime_minutes*60,beats:out,note:'Planungsstruktur, keine starre dramaturgische Regel.'};
 }),
 film_script_breakdown:tool('Zerlegt deklarierte Szenen nach Cast, Locations, Props, Tageszeit und VFX.',obj({scenes:arr(scene,1,100)}),({scenes})=>{
  unique(scenes.map(s=>s.id),'Szene');const group=key=>{const m=new Map();for(const s of scenes)for(const k of Array.isArray(s[key])?new Set(s[key]):[s[key]]){if(!m.has(k))m.set(k,[]);m.get(k).push(s.id);}return Object.fromEntries(m);};
  return {locations:group('location'),cast:group('cast'),props:group('props'),day_night:group('day'),vfx_scenes:scenes.filter(s=>s.vfx).map(s=>s.id),total_scene_minutes:scenes.reduce((n,s)=>n+s.minutes,0)};
 }),
 film_shot_timeline:tool('Framegenaue Shotliste mit nicht überlappenden Timecodes.',obj({fps,shots:arr(obj({id,scene:id,size:choice('wide','medium','close','insert','over-shoulder'),frames:integer(1,10000000)}),1,300)}),a=>{
  unique(a.shots.map(s=>s.id),'Shot');let f=0;const rate=Number(a.fps);return {fps:rate,shots:a.shots.map(s=>{const start=f;f+=s.frames;return {...s,start_frame:start,end_exclusive_frame:f,in:tc(start,rate),out:tc(f,rate)};}),total_frames:f,seconds:f/rate};
 }),
 film_lens_fov:tool('Horizontales, vertikales und diagonales Sichtfeld einer rectilinearen Kamera berechnen.',obj({sensor_width_mm:pos,sensor_height_mm:pos,focal_length_mm:pos,distance_m:pos}),a=>{
  const angle=w=>2*Math.atan(w/(2*a.focal_length_mm))*180/Math.PI;return {horizontal_degrees:angle(a.sensor_width_mm),vertical_degrees:angle(a.sensor_height_mm),diagonal_degrees:angle(Math.hypot(a.sensor_width_mm,a.sensor_height_mm)),frame_width_m:a.distance_m*a.sensor_width_mm/a.focal_length_mm,frame_height_m:a.distance_m*a.sensor_height_mm/a.focal_length_mm,note:'Näherung für rectilineare dünne Linse, keine Lens-Distortion.'};
 }),
 film_exposure:tool('Vergleicht relative Belichtung zweier Kameraeinstellungen in Stops und Bewegungsshutter.',obj({fps:integer(1,240),shutter_angle:number(1,360),aperture:pos,iso:pos,reference:obj({fps:integer(1,240),shutter_angle:number(1,360),aperture:pos,iso:pos})}),a=>{
  const s=a.shutter_angle/(360*a.fps),r=a.reference.shutter_angle/(360*a.reference.fps),stops=Math.log2(s/r)+Math.log2(a.iso/a.reference.iso)-2*Math.log2(a.aperture/a.reference.aperture);
  return {shutter_seconds:s,relative_stops:stops,relative_recorded_brightness:2**stops,note:'Modell für konstantes Licht und lineare ISO-Reaktion; keine reale Belichtungsmessung.'};
 }),
 film_schedule:tool('Packt Szenen nach Location/Tageszeit in Drehtage mit Kapazität und Wechselpuffer.',obj({scenes:arr(scene,1,100),max_minutes:integer(60,1440),setup_minutes:integer(0,240)}),a=>{
  unique(a.scenes.map(s=>s.id),'Szene');const sorted=[...a.scenes].sort((x,y)=>(x.location+':'+x.day).localeCompare(y.location+':'+y.day)),days=[];let current=null;
  for(const s of sorted){if(s.minutes+a.setup_minutes>a.max_minutes)stop('Szene überschreitet Tageskapazität.');const key=s.location+':'+s.day;if(!current||current.group!==key||current.minutes+s.minutes>a.max_minutes){current={day:days.length+1,group:key,minutes:a.setup_minutes,scenes:[]};days.push(current);}current.minutes+=s.minutes;current.scenes.push(s.id);}
  return {shooting_days:days.length,days,note:'Heuristik; Verfügbarkeit und Arbeitsschutz separat prüfen.'};
 }),
 film_budget:tool('Summiert Produktionskosten, Reserve und Abweichung vom Budget.',obj({budget_cents:n,contingency_rate:number(0,1),lines:arr(obj({id,quantity:n,unit_cents:n,category:choice('development','cast','crew','location','equipment','art','post','vfx','delivery','other')}),1,300)}),a=>{
  unique(a.lines.map(x=>x.id),'Position');const categories=Object.create(null);for(const l of a.lines)categories[l.category]=(categories[l.category]??0)+l.quantity*l.unit_cents;const subtotal=Object.values(categories).reduce((x,y)=>x+y,0),reserve=subtotal*a.contingency_rate;return {categories_cents:categories,subtotal_cents:subtotal,reserve_cents:reserve,total_cents:subtotal+reserve,variance_cents:a.budget_cents-subtotal-reserve};
 }),
 film_continuity:tool('Prüft deklarierte Zustandsänderungen von Requisiten/Figuren gegen den Eingangszustand.',obj({initial:arr(obj({key:id,value:str(160)}),0,100),scenes:arr(obj({id,needs:arr(obj({key:id,value:str(160)}),0,20),changes:arr(obj({key:id,value:str(160)}),0,20)}),1,100)}),a=>{
  unique(a.initial.map(x=>x.key),'Zustand');unique(a.scenes.map(s=>s.id),'Szene');const state=new Map(a.initial.map(x=>[x.key,x.value])),conflicts=[];
  for(const s of a.scenes){unique(s.needs.map(x=>x.key),'Anforderung');unique(s.changes.map(x=>x.key),'Änderung');for(const x of s.needs)if(state.get(x.key)!==x.value)conflicts.push({scene:s.id,key:x.key,expected:x.value,actual:state.get(x.key)??null});for(const x of s.changes)state.set(x.key,x.value);}
  return {conflicts,final_state:Object.fromEntries(state),consistent:!conflicts.length};
 }),
 film_subtitles:tool('SRT aus zeitlich geordneten Untertitel-Cues erstellen und Lesegeschwindigkeit markieren.',obj({cues:arr(obj({start_ms:integer(0,86400000),end_ms:integer(1,86400000),text:str(250)}),1,300),max_chars_per_second:number(1,100)}),a=>{
  let last=0;const warnings=[];const srt=a.cues.map((c,i)=>{if(c.start_ms<last||c.end_ms<=c.start_ms)stop('Überlappender oder ungültiger Cue.');last=c.end_ms;const cps=[...c.text].length*1000/(c.end_ms-c.start_ms);if(cps>a.max_chars_per_second)warnings.push({cue:i+1,cps});return (i+1)+'\n'+subtime(c.start_ms)+' --> '+subtime(c.end_ms)+'\n'+c.text+'\n';}).join('\n');
  return {filename:'subtitles.srt',content:srt,warnings};
 }),
 film_media_storage:tool('Video-Media-Speicher aus Bitrate, Drehdauer, Kameras und Kopien schätzen.',obj({mbps:pos,hours:pos,cameras:integer(1,100),copies:integer(1,10)}),a=>{const bytes=a.mbps*1e6/8*a.hours*3600*a.cameras*a.copies;return {bytes,gb:bytes/1e9,gib:bytes/2**30,note:'Ohne Container-Overhead, Audio und Variable-Bitrate-Spitzen.'};}),
 film_delivery_qc:tool('Prüft deklarierte technische Zielwerte und fehlende Liefergegenstände.',obj({spec:obj({width:integer(1,16384),height:integer(1,16384),fps,required:arr(id,1,30)}),actual:obj({width:integer(1,16384),height:integer(1,16384),fps,files:arr(id,0,100),audio_sync:bool,rights_confirmed:bool})}),a=>{
  const missing=a.spec.required.filter(x=>!a.actual.files.includes(x)),mismatches=['width','height','fps'].filter(k=>a.spec[k]!==a.actual[k]);return {missing,mismatches,audio_sync:a.actual.audio_sync,rights_confirmed:a.actual.rights_confirmed,eligible_for_review:!missing.length&&!mismatches.length&&a.actual.audio_sync&&a.actual.rights_confirmed,verified:false};
 }),
 film_edl:tool('Generiert eine CMX3600-ähnliche einfache Cut-Liste (non-drop) für übergebene Clip-IDs.',obj({fps:choice('24','25','30'),clips:arr(obj({reel:str(8,{pattern:'^[A-Z0-9_]+$'}),source_start_frame:cnt,length_frames:integer(1,1000000)}),1,100)}),a=>{
  const rate=Number(a.fps);let f=0;const lines=a.clips.map((c,i)=>{const start=f;f+=c.length_frames;return String(i+1).padStart(3,'0')+'  '+c.reel.padEnd(8,' ')+' V     C        '+[tc(c.source_start_frame,rate),tc(c.source_start_frame+c.length_frames,rate),tc(start,rate),tc(f,rate)].join(' ');});
  return {filename:'sequence.edl',content:'TITLE: FOX ORIGINAL\nFCM: NON-DROP FRAME\n\n'+lines.join('\n')+'\n',note:'Nur harte Videoschnitte; Import im Zielsystem prüfen.'};
 })
};
