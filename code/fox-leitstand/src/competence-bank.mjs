// SPDX-License-Identifier: AGPL-3.0-or-later
// Knowledge, executable support and assessment requirements are distinct evidence types.
import {specializations} from './specializations.mjs';
import {catalog,baseRoles} from './capability-bank.mjs';
import {obj,str,integer,choice,stop} from './schema.mjs';
import {tool} from './disciplines.mjs';
const prerequisites=[
 ['g_input','g_core'],['g_state','g_core'],['g_core','g_qa'],['g_level','g_qa'],['g_qa','g_release'],['g_build','g_release'],
 ['t_req','t_arch'],['t_arch','t_api'],['t_api','t_mcp'],['t_rpc','t_mcp'],['t_test','t_ci'],['t_security','t_iam'],['t_iam','t_secrets'],['t_eval','t_agent'],['t_mcp','t_agent'],['t_capacity','t_cloud'],
 ['m_research','m_segment'],['m_segment','m_position'],['m_tracking','m_ab'],['m_kpi','m_ab'],['m_ab','m_cro'],['m_position','m_creative'],['m_compliance','m_report'],
 ['f_idea','f_screenplay'],['f_screenplay','f_breakdown'],['f_breakdown','f_schedule'],['f_camera','f_edit'],['f_edit','f_color'],['f_audio','f_postaudio'],['f_color','f_delivery'],['f_postaudio','f_delivery'],['f_rights','f_delivery'],
 ['s_bible','s_arc'],['s_bible','s_canon'],['s_arc','s_episode'],['s_knowledge','s_canon'],['s_canon','s_qc'],['s_post','s_qc'],['s_qc','s_release'],
 // Explicitly curated cross-domain transfer, not inferred equivalence of expertise.
 ['t_test','g_qa'],['g_release','m_creative'],['t_privacy','m_tracking'],['m_research','s_cohort'],['f_delivery','s_post'],['f_screenplay','s_episode'],['g_dialogue','s_knowledge'],['t_eval','m_ab']
];
const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'');
export function buildCompetenceBank(registry,roles=baseRoles){
 const nodes=new Map(),edges=[],adj=new Map(),pred=new Map(),specialty=new Map(),tools=catalog(registry,roles);
 const add=(id,type,domain,title,extra={})=>{if(nodes.has(id))throw Error('Duplicate knowledge node: '+id);nodes.set(id,{id,type,domain,title,...extra});adj.set(id,[]);};
 const link=(from,to,relation)=>{if(!nodes.has(from)||!nodes.has(to))throw Error('Unknown knowledge link.');const e={from,to,relation};edges.push(e);adj.get(from).push(e);adj.get(to).push(e);if(relation==='prerequisite'){if(!pred.has(to))pred.set(to,[]);pred.get(to).push(from);}};
 for(const role of roles){add('domain:'+role,'domain',role,role);for(const t of tools.filter(t=>t.role===role)){add('tool:'+t.name,'tool',role,t.name,{description:t.description,automatic_allowed:t.automatic_allowed});link('domain:'+role,'tool:'+t.name,'contains');}}
 for(const [role,rows] of Object.entries(specializations)){if(!roles.includes(role))continue;for(const s of rows){
  const id=s.id;specialty.set(id,s);
  const parent='discipline:'+role+':'+s.parent;if(!nodes.has(parent)){add(parent,'discipline',role,s.parent);link('domain:'+role,parent,'contains');}
  const support=Boolean(s.tool&&nodes.has('tool:'+s.tool));
  add(id,'competence',role,s.title,{practice_artifact:s.practice_artifact,assessment:support?'tool_support_plus_independent_review':'independent_review_required'});
  link(parent,id,'contains');
  if(support)link(id,'tool:'+s.tool,'supported_by');
  s.methods.forEach((m,i)=>{const k=id+':method:'+(i+1);add(k,'method',role,m);link(id,k,'includes_method');});
  s.acceptance.forEach((c,i)=>{const k=id+':criterion:'+(i+1);add(k,'criterion',role,c,{status:'not_assessed'});link(id,k,'requires_evidence');});
 }}
 for(const [a,b] of prerequisites)if(nodes.has(a)&&nodes.has(b))link(a,b,'prerequisite');
 function ordered(id,out=[],visiting=new Set(),done=new Set()){
  if(visiting.has(id))throw Error('Cyclic prerequisite chain.');if(done.has(id))return out;visiting.add(id);
  for(const p of pred.get(id)??[])ordered(p,out,visiting,done);visiting.delete(id);done.add(id);out.push(id);return out;
 }
 for(const id of specialty.keys())ordered(id);
 const index=[...nodes.values()].map(n=>({n,words:normalize(n.title+' '+n.id+' '+n.domain+' '+(n.description??''))}));
 function search({query,domain,limit,offset=0}){const terms=normalize(query).split(/[^\p{L}\p{N}_]+/u).filter(Boolean).slice(0,20);if(!terms.length)stop('No searchable terms.');
  const result=index.filter(({n})=>domain==='all'||n.domain===domain).map(({n,words})=>({id:n.id,type:n.type,domain:n.domain,title:n.title,score:terms.reduce((s,t)=>s+(words.includes(t)?1:0)+(normalize(n.title).includes(t)?3:0),0)})).filter(n=>n.score).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return {total:result.length,matches:result.slice(offset,offset+limit),next_offset:offset+limit<result.length?offset+limit:null};
 }
 function path(from,to){
  if(!nodes.has(from)||!nodes.has(to))stop('Unknown knowledge node.');
  // Avoid domain/discipline shortcuts: use only specific competency/tool/evidence links.
  const visited=new Map([[from,null]]),q=[from];for(let i=0;i<q.length&&!visited.has(to);i++){const n=q[i];for(const e of adj.get(n)){if(e.relation==='contains'&&n!==from&&e.from!==to&&e.to!==to)continue;const other=e.from===n?e.to:e.from;if(!visited.has(other)){visited.set(other,{previous:n,relation:e.relation,direction:e.from===n?'forward':'reverse'});q.push(other);}}}
  if(!visited.has(to))return {found:false,path:[]};const result=[];for(let p=to;p!==null;){const v=visited.get(p);result.push({node:nodes.get(p),via:v?{relation:v.relation,direction:v.direction}:null});p=v?.previous??null;}return {found:true,path:result.reverse(),note:'Reverse links are navigational, not additional prerequisites.'};
 }
 function exam(id){
  if(!specialty.has(id))stop('Exam target must be an existing competence identifier.');
  return {target:id,sequence:ordered(id).map(k=>{const s=specialty.get(k),spec=nodes.get(k),linked=adj.get(k).filter(e=>e.relation==='supported_by').map(e=>nodes.get(e.to));return {id:k,title:spec.title,methods:s.methods,artifact:s.practice_artifact,criteria:s.acceptance.map((text,i)=>({id:k+':criterion:'+(i+1),text,status:'UNASSESSED'})),tools:linked.map(n=>({name:n.title,domain:n.domain,automatic_allowed:n.automatic_allowed})),review:spec.assessment};}),decision:'UNASSESSED',mastery_claim:false,note:'Tool support is not proof of mastery. Freeze concrete machine checks before execution; independent review must cover remaining criteria.'};
 }
 return Object.freeze({nodes,edges,search,path,exam,describe(id){if(!nodes.has(id))stop('Unknown node.');return {node:nodes.get(id),links:adj.get(id)};},inventory(){const counts={};for(const n of nodes.values())counts[n.type]=(counts[n.type]??0)+1;return {nodes:nodes.size,edges:edges.length,counts,prerequisites:edges.filter(e=>e.relation==='prerequisite').length,cross_domain_prerequisites:edges.filter(e=>e.relation==='prerequisite'&&nodes.get(e.from).domain!==nodes.get(e.to).domain).length,tool_supported_competences:[...specialty.keys()].filter(k=>nodes.get(k).assessment==='tool_support_plus_independent_review').length,mastery_claim:false};}});
}
export function competenceTools(registry,roles=baseRoles){
 const g=buildCompetenceBank(registry,roles),key=str(120);
 return {
  fox_competence_inventory:tool('Count actual competence, method, criterion and registered tool nodes in the integrated knowledge graph.',obj({}),()=>g.inventory()),
  fox_competence_search:tool('Search indexed knowledge, methods, criteria and tools. Returns exact node IDs.',obj({query:str(240),domain:choice('all',...roles),limit:integer(1,30),offset:integer(0,5000)},['query','domain','limit']),g.search),
  fox_competence_describe:tool('Inspect an actual knowledge node and its typed links.',obj({id:key}),a=>g.describe(a.id)),
  fox_competence_path:tool('Find a specific typed link path across tool, knowledge and competence domains.',obj({from:key,to:key}),a=>g.path(a.from,a.to)),
  fox_competence_exam_chain:tool('Build prerequisite-ordered competence examination plan with artifacts, criteria and linked actual tools. No automatic certification.',obj({id:key}),a=>g.exam(a.id))
 };
}
