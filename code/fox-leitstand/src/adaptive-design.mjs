// SPDX-License-Identifier: AGPL-3.0-or-later
// FOX Architects: original, class-based, deterministic UI compiler and evidence-gated calibration.
import {obj,str,integer,stop} from './schema.mjs';
import {tool} from './disciplines.mjs';
const variants=Object.freeze({
 precision:{title:'Precision',bg:'#f3f5f8',surface:'#ffffff',text:'#15213a',muted:'#45546c',accent:'#283e76',on:'#ffffff',radius:8,gap:16},
 studio:{title:'Studio',bg:'#f7f5f1',surface:'#ffffff',text:'#192b30',muted:'#43565a',accent:'#165249',on:'#ffffff',radius:16,gap:24},
 focus:{title:'Focus',bg:'#101923',surface:'#1b2936',text:'#f7f8fa',muted:'#c2d0db',accent:'#e5b55c',on:'#15212b',radius:12,gap:20}
});
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fields=(x,keys)=>plain(x)&&Object.keys(x).every(k=>keys.includes(k));
const text=(x,max)=>typeof x==='string'&&x.trim()&&x.length<=max&&!/[\x00-\x1f\x7f]/.test(x);
export const escapeHtml=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lum=h=>h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const ratio=v=>Math.min(contrast(v.text,v.bg),contrast(v.text,v.surface),contrast(v.muted,v.surface),contrast(v.on,v.accent));
const between=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
function dateIsValid(s){return text(s,40)&&Number.isFinite(Date.parse(s))&&/^\d{4}-\d{2}-\d{2}T/.test(s);}
export function listDesignProfiles(){return Object.entries(variants).map(([id,v])=>({id,title:v.title,contrast_min:Math.round(ratio(v)*100)/100,classes:['fox-shell','fox-nav','fox-hero','fox-grid','fox-card','fox-stat','fox-actions','fox-footer'],purpose:id==='precision'?'Operational information and comparison':id==='studio'?'Creative presentation and product context':'Reduced visual distraction'}));}
function validateSignals(s){if(!fields(s,['market_value','competition','vitality','source','observed_at'])||!['market_value','competition','vitality'].every(k=>between(s[k],0,100))||!text(s.source,200)||!dateIsValid(s.observed_at))stop('Signals need labeled, dated 0–100 inputs.');}
function validateSpec(s){
 if(!fields(s,['title','subtitle','sections','signals','variant','language'])||!text(s.title,100)||!text(s.subtitle,240)||!['de','en'].includes(s.language)||!Array.isArray(s.sections)||s.sections.length<1||s.sections.length>12)stop('Invalid UI specification.');
 validateSignals(s.signals);if(s.variant!==undefined&&!Object.hasOwn(variants,s.variant))stop('Unknown design profile.');
 const ids=new Set();for(const section of s.sections){if(!fields(section,['id','title','description','metric','action'])||!text(section.id,48)||!/^[a-z][a-z0-9-]*$/.test(section.id)||ids.has(section.id)||!text(section.title,100)||!text(section.description,300)||section.metric!==undefined&&!text(section.metric,80)||section.action!==undefined&&!text(section.action,80))stop('Invalid or duplicate section.');ids.add(section.id);}
}
class FoxComponent {constructor(data){this.data=data;} render(){throw Error('Abstract component');}}
class FoxCard extends FoxComponent {
 render(){const s=this.data;return `<article class="fox-card" id="${escapeHtml(s.id)}"><h2>${escapeHtml(s.title)}</h2>${s.metric?`<p class="fox-stat">${escapeHtml(s.metric)}</p>`:''}<p>${escapeHtml(s.description)}</p>${s.action?`<details class="fox-actions"><summary>${escapeHtml(s.action)}</summary><p>${escapeHtml(s.description)}</p></details>`:''}</article>`;}
}
class FoxShell extends FoxComponent {
 render(){const {spec:s,variant:id}=this.data;const lang=s.language;return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'; img-src 'self'; frame-ancestors 'none'"><meta name="robots" content="noindex"><title>${escapeHtml(s.title)}</title><link rel="stylesheet" href="style.css"></head><body class="fox-shell fox-${id}"><a class="fox-skip" href="#main">${lang==='de'?'Zum Inhalt':'Skip to content'}</a><header class="fox-nav"><strong>FOX Architects</strong><nav aria-label="${lang==='de'?'Bereiche':'Sections'}">${s.sections.map(c=>`<a href="#${c.id}">${escapeHtml(c.title)}</a>`).join('')}</nav></header><main id="main"><section class="fox-hero"><h1>${escapeHtml(s.title)}</h1><p>${escapeHtml(s.subtitle)}</p></section><section class="fox-grid" aria-label="${lang==='de'?'Übersicht':'Overview'}">${s.sections.map(c=>new FoxCard(c).render()).join('')}</section></main><footer class="fox-footer">FOX Architects · ${lang==='de'?'Lokale Entwurfsvorschau':'Local design preview'} · <a href="impressum.html">Impressum</a> · <a href="datenschutz.html">Datenschutz</a> · <a href="agb.html">AGB</a>.</footer></body></html>`;}
}
function css(v){return `:root{color-scheme:${v.bg==='#101923'?'dark':'light'};--bg:${v.bg};--surface:${v.surface};--text:${v.text};--muted:${v.muted};--accent:${v.accent};--on:${v.on};--radius:${v.radius}px;--gap:${v.gap}px}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.6 system-ui,sans-serif}.fox-shell{max-width:1180px;margin:auto;padding:clamp(16px,4vw,48px)}.fox-nav{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--gap);flex-wrap:wrap;padding:16px 0;border-bottom:1px solid var(--muted)}nav{display:flex;gap:12px;flex-wrap:wrap}a{color:inherit;text-underline-offset:3px;overflow-wrap:anywhere}.fox-skip{position:absolute;left:8px;top:-100px;background:var(--accent);color:var(--on);padding:12px}.fox-skip:focus{top:8px}.fox-hero{padding:clamp(28px,6vw,72px) 0}.fox-hero h1{font-size:clamp(30px,5vw,58px);letter-spacing:-.04em;line-height:1.12;margin:0 0 16px}.fox-hero p{max-width:75ch;color:var(--muted)}.fox-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:var(--gap)}.fox-card{min-width:0;background:var(--surface);padding:24px;border-radius:var(--radius);border:1px solid var(--muted);overflow-wrap:anywhere}.fox-card h2{margin:0 0 12px;font-size:1.2rem}.fox-card p{color:var(--muted);margin:8px 0}.fox-card .fox-stat{font-size:2rem;color:var(--text);font-weight:650;line-height:1.2}.fox-actions summary{margin-top:16px;cursor:pointer;background:var(--accent);color:var(--on);padding:10px 12px;border-radius:var(--radius)}.fox-actions summary:focus-visible,a:focus-visible{outline:3px solid var(--text);outline-offset:4px}.fox-footer{margin:48px 0 0;padding-top:16px;border-top:1px solid var(--muted);color:var(--muted)}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}@media(max-width:480px){.fox-card{padding:18px}}`;}
export function compileDesign(spec){
 validateSpec(spec);
 // Signals are design hypotheses, not fabricated empirical claims. Explicit calibrated variant takes priority.
 const id=spec.variant??(spec.signals.vitality<35?'focus':spec.signals.competition>=70?'precision':spec.signals.market_value>=60?'studio':'precision'),v=variants[id];
 if(ratio(v)<4.5)stop('Palette contrast floor not met.');
 return {variant:id,language:spec.language,html:new FoxShell({spec,variant:id}).render(),css:css(v),checks:{contrast_min:Math.round(ratio(v)*100)/100,semantic_sections:spec.sections.length,external_dependencies:0,scripts:0,publication:'BLOCKED_LOCAL_PREVIEW'},scope:'Original responsive component system; supplied market signals select a preview hypothesis, not proof of market performance.'};
}
function evidence(e){
 if(!fields(e,['variant','workload','source','observed_at','samples','task_success','market_fit','vitality','p95_ms'])||!Object.hasOwn(variants,e.variant)||!text(e.workload,100)||!text(e.source,200)||!dateIsValid(e.observed_at)||!Number.isSafeInteger(e.samples)||e.samples<30||e.samples>1000000||!['task_success','market_fit','vitality'].every(k=>between(e[k],0,100))||!between(e.p95_ms,.001,600000))stop('Comparable dated test evidence with at least 30 observations per variant required.');
}
export function calibrateDesign({baseline,candidates}){
 evidence(baseline);if(!Array.isArray(candidates)||!candidates.length||candidates.length>3)stop('Invalid candidate count.');
 const seen=new Set([baseline.variant]);const checked=[];
 for(const c of candidates){evidence(c);if(seen.has(c.variant))stop('Duplicate design variant.');seen.add(c.variant);
  const same=c.workload===baseline.workload&&c.source===baseline.source&&c.samples===baseline.samples;
  const noninferior=c.task_success>=baseline.task_success&&c.market_fit>=baseline.market_fit&&c.vitality>=baseline.vitality&&c.p95_ms<=baseline.p95_ms&&ratio(variants[c.variant])>=4.5;
  const better=c.task_success>baseline.task_success||c.market_fit>baseline.market_fit||c.vitality>baseline.vitality||c.p95_ms<baseline.p95_ms;
  checked.push({variant:c.variant,eligible:same&&noninferior&&better,reason:!same?'NOT_COMPARABLE':!noninferior?'REGRESSION_OR_TRADEOFF':!better?'NO_IMPROVEMENT':'CANDIDATE_IMPROVEMENT',metrics:c});}
 const pass=checked.filter(c=>c.eligible).sort((a,b)=>b.metrics.task_success-a.metrics.task_success||b.metrics.market_fit-a.metrics.market_fit||b.metrics.vitality-a.metrics.vitality||a.metrics.p95_ms-b.metrics.p95_ms||a.variant.localeCompare(b.variant));
 return {decision:pass.length?'PROPOSE_PROMOTION':'KEEP_BASELINE',recommended_variant:pass[0]?.variant??baseline.variant,checked,source:'caller-supplied comparison, not independently authenticated',release_authorized:false};
}
export function designTools(){return {
 fox_design_profiles:tool('List original class-based design systems and calculated text contrast floors.',obj({}),listDesignProfiles),
 fox_design_compile:tool('Compile an original responsive class-based HTML/CSS preview from bounded, escaped structured inputs.',obj({spec_json:str(18000)}),a=>{let s;try{s=JSON.parse(a.spec_json);}catch{stop('Invalid JSON.');}return compileDesign(s);}),
 fox_design_calibrate:tool('Compare design profiles using same-workload dated evidence and reject regressions; never grant public release.',obj({evidence_json:str(16000)}),a=>{let s;try{s=JSON.parse(a.evidence_json);}catch{stop('Invalid JSON.');}if(!fields(s,['baseline','candidates']))stop('Invalid calibration contract.');return calibrateDesign(s);})
};}
