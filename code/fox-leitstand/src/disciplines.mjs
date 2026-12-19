// SPDX-License-Identifier: AGPL-3.0-or-later
// FOX: machine-readable specialist responsibilities and evidence gates.
import {obj,str,choice,arr,integer,number,stop} from './schema.mjs';
import {levels} from './gaming-curriculum.mjs';
export const id=str(64,{pattern:'^[a-zA-Z0-9][a-zA-Z0-9_.-]*$'});
export const n=number(0,1e12), pos=number(.000001,1e12), cnt=integer(0,1e9), bool={type:'boolean'};
export const tool=(description,inputSchema,run)=>({description,inputSchema,run});
export const unique=(v,label)=>{if(new Set(v).size!==v.length)stop(label+' doppelt.');};
export const ratio=(a,b)=>b===0?null:a/b;
export function dateValue(s){const t=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==s)stop('Ungültiges Datum.');return t;}
export const date=str(10,{pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'});
// Explicit phases are proposed workflows, not claims about prior Fox training.
const R=(id,title,lead,skills)=>({id,title,reports_to:lead,skills:skills.split('|')});
const phase=(id,owner,deliverable,acceptance,depends_on)=>({id,owner,deliverable,acceptance:acceptance.split('|'),depends_on});
const sequence=(rows)=>rows.map(([id,owner,deliverable,acceptance],i)=>phase(id,owner,deliverable,acceptance,i?[rows[i-1][0]]:[]));
export const disciplines={
 marketing:{
  roles:[
  R('lead','Marketing Director',null,'Positionierung|Portfolio|Zieldefinition|Budget|Governance|Befugnisse|Risiko'),
  R('research','Market Research Lead','lead','Marktgröße|Segmentierung|Wettbewerbsanalyse|Marktforschung|Interviews|Stichproben|Quellenkritik|Szenarien'),
  R('brand','Brand Strategist','lead','Markenkern|Messaging|Tonalität|Brand Equity|Designkonsistenz|Claim-Prüfung'),
  R('product','Product Marketing','lead','Value Proposition|Go-to-market|Personas|Pricing Research|Sales Enablement|Retention'),
  R('creative','Creative Director','brand','Kampagnenidee|Storytelling|Briefing|Art Direction|Copywriting|Creative Review'),
  R('content','Content Strategist','creative','Redaktionsplanung|Owned Media|SEO-Briefing|Content Lifecycle|Editorial QA|Lokalisierung'),
  R('seo','SEO Specialist','content','Search Intent|Crawlability|Indexierung|Onpage|Internal Links|Structured Data|Core Web Vitals'),
  R('paid','Performance Marketing Lead','lead','Kampagnenstruktur|Budgetpacing|Attribution|Gebote|Creative Tests|Funnel|ROAS|Incrementality'),
  R('social','Social & Community','content','Kanäle|Community|Feedback|Moderation|Social Listening|Influencer Briefing'),
  R('crm','CRM & Lifecycle','product','E-Mail|Segmentierung|Onboarding|Consent|Churn|Cohorts|Automation'),
  R('analytics','Marketing Analytics','lead','KPI-Definition|Event Taxonomie|Tracking QA|Statistik|Experimentdesign|Datenschutz|Dashboard'),
  R('conversion','CRO Specialist','analytics','UX-Tests|Hypothesen|A/B|Landing Pages|Funnel|Auswertung|Guardrails'),
  R('commerce','Commerce & Partnerships','product','Angebotsstruktur|Margen|Partner|Vertrieb|Merchandising|Customer Journey'),
  R('compliance','Brand Safety / Compliance','lead','Rechte|Einwilligung|Jugendschutz|Datenschutz|Wahrheitsgemäße Werbung|Krisenkommunikation')
  ],
  phases:sequence([
   ['01-objective','lead','Ziel- und Budgetbrief','Messbares Ziel|Budgetrahmen|Owner-Freigabe'],
   ['02-research','research','Quellenbasierte Marktanalyse','Quellen datiert|Annahmen markiert|Segmente geprüft'],
   ['03-segment','product','Zielgruppen und Nutzenhypothesen','Segmentkriterien|Datensparsamkeit|Pain Points'],
   ['04-position','brand','Positionierung','Differenzierung|Belegbare Aussagen|Brand Voice'],
   ['05-funnel','product','Journey und Funnel','Stufen definiert|Messpunkte|Abbruchrisiken'],
   ['06-channel','paid','Kanalplan','Budget je Kanal|Hypothesen|Verantwortliche'],
   ['07-creative','creative','Creative Brief','Originalität|Claim-Beleg|Barrierefreiheit'],
   ['08-content','content','Redaktionsplan','Termine|Formate|Review'],
   ['09-tracking','analytics','Messkonzept','Events|Consent|Datenqualität'],
   ['10-experiment','conversion','Experimentplan','Metrik|Stichprobe|Stop-Regel'],
   ['11-preflight','compliance','Freigabedossier','Rechte|Datenschutz|Owner-Genehmigung'],
   ['12-launch','paid','Kampagnenentwurf','Budgetlimits|Freigabe dokumentiert|Monitoring'],
   ['13-optimize','analytics','Auswertung','Beobachtung vs Kausalität|Unsicherheit|Budgetabweichungen'],
   ['14-lifecycle','crm','Lifecycle-Plan','Abmeldung|Retention|Feedback'],
   ['15-review','lead','Ergebnis- und Lernbericht','Soll-Ist|Reproduzierbarkeit|Verbesserungen']
  ])
 },
 technology:{
  roles:[
   R('cto','CTO / Architecture Lead',null,'Technologiestrategie|Architekturprinzipien|Tradeoffs|Budget|Roadmap|Governance'),
   R('product','Technical Product Manager','cto','Requirements|Akzeptanzkriterien|Roadmap|Nutzerbedarf|Risiken'),
   R('architect','Solution Architect','cto','Systemgrenzen|Datenfluss|API Contracts|Verteilte Systeme|Schnittstellen|Evolution'),
   R('backend','Backend Engineer','architect','REST|RPC|MCP|IPC|Queues|Transaktionen|Idempotenz|Caching|Fehlerbehandlung'),
   R('frontend','Frontend Engineer','architect','HTML|CSS|JS/TS|State Management|Rendering|Accessibility|Performance|Tests'),
   R('mobile','Mobile Engineer','architect','Android|iOS|Lifecycle|Offline|Storage|Permissions|Distribution'),
   R('data','Data Engineer','architect','Schema|SQL|ETL|Event Streaming|Data Quality|Retention|Lineage|Backup'),
   R('ml','AI/ML Engineer','architect','Modellwahl|Inference|Retrieval|Evaluation|Tool Use|Prompt Injection Defense|Grounding|Drift'),
   R('platform','Platform / Cloud Engineer','cto','Cloudflare|Compute|Networking|Storage|IaC|IAM|Resource Limits|Cost'),
   R('sre','Site Reliability Engineer','platform','SLI|SLO|Error Budget|Incident|Autoscaling|Capacity|Observability|Recovery'),
   R('security','Security Engineer','cto','Threat Modeling|Least Privilege|Secret Rotation|Input Validation|Supply Chain|Sandbox|Audit'),
   R('privacy','Privacy Engineer','security','Datenminimierung|Zugriffsrechte|Aufbewahrung|Löschung|Schutz Minderjähriger'),
   R('qa','QA / Test Architect','cto','Test Pyramide|Property Tests|Contract Tests|Load Tests|Regression|Testdaten'),
   R('release','Release Engineer','platform','CI/CD|Versionierung|Builds|Reproduzierbarkeit|Rollout|Rollback|SBOM'),
   R('docs','Technical Writer','product','API Doku|Runbooks|Tutorials|ADR|Changelog|Fehlerkatalog')
  ],
  phases:sequence([
   ['01-requirements','product','Anforderungsspezifikation','Use Cases|Nichtfunktionale Anforderungen|Akzeptanz'],
   ['02-architecture','architect','ADR und Systemmodell','Alternativen|Datenfluss|Entkopplung'],
   ['03-threat','security','Threat Model','Assets|Trust Boundaries|Least Privilege'],
   ['04-data','data','Daten- und Migrationsmodell','Schema|Retention|Rollback'],
   ['05-contract','backend','Versionierte Schnittstellen','Schemas|Statuscodes|Idempotenz'],
   ['06-ux','frontend','Zugängliche Interaktion','Tastatur|Fehlerzustände|Responsive'],
   ['07-implementation','backend','Implementierung','Code Review|Unit Tests|Keine Secrets'],
   ['08-mobile','mobile','Mobile Integration','Offline|Permissions|Lifecycle'],
   ['09-ai','ml','KI-Adapter und Evaluationssatz','Grounding|Tool-Grenzen|Regression'],
   ['10-platform','platform','Infrastrukturentwurf','Ressourcen|Isolation|Kostenlimits'],
   ['11-validation','qa','Integrations- und Lasttests','Reproduzierbarkeit|Grenzfälle|Fehlerbehandlung'],
   ['12-resilience','sre','Betriebs- und Wiederanlaufplan','SLO|Monitoring|Recovery-Test'],
   ['13-release','release','Release-Kandidat','Abhängigkeiten|Signierung|Rollback'],
   ['14-operations','sre','Betriebsnachweise','SLI|Incident Handling|Änderungsfreigabe'],
   ['15-evolution','cto','Architektur-Review','Messbare Verbesserung|Keine Regression|Owner-Abnahme']
  ])
 },
 film:{
  roles:[
   R('producer','Executive Producer',null,'Finanzierung|Rechte|Budget|Greenlight|Distribution|Verantwortung'),
   R('line','Line Producer','producer','Drehplan|Ressourcen|Kosten|Versicherung|Personal|Sicherheit'),
   R('director','Regie','producer','Interpretation|Inszenierung|Blocking|Schauspiel|Pacing|Visuelle Kontinuität'),
   R('writer','Drehbuch','director','Logline|Drei-Akt-Struktur|Szenen|Konflikt|Figurenbogen|Subtext|Dialog|Revision'),
   R('ad','Assistant Director','director','Call Sheet|Tagesplan|Shot Priorität|Zeitpuffer|Setkoordination'),
   R('casting','Casting','director','Rollenprofil|Audition|Chemie|Verfügbarkeit|Einwilligung'),
   R('dop','Director of Photography','director','Linsen|Kadrierung|Belichtung|Licht|Farbtemperatur|Kamerabewegung|Bildsprache'),
   R('camera','Camera Department','dop','Framerate|Optik|Fokus|Stabilisierung|Metadaten|Sichere Medien'),
   R('gaffer','Licht / Grip','dop','Lichtcharakter|Kontrast|Stromplanung|Rigging-Sicherheit|Kontinuität'),
   R('art','Production Design','director','Szenenbild|Requisiten|Kostüm|Farbwelt|Dekor|Visuelle Lesbarkeit'),
   R('script','Script Supervisor','director','Anschluss|Requisitenzustand|Tageszeit|Achsen|Take Logs|Dialogkontinuität'),
   R('audio','Production Sound','director','Mikrofon|Raumton|Pegel|Synchronisation|Foley-Plan'),
   R('editor','Schnitt','director','Rohschnitt|Montage|Rhythmus|Match Cut|Continuity|Picture Lock'),
   R('vfx','VFX Supervisor','editor','Shot Breakdown|Compositing|Tracking|Rotoscoping|Render Review'),
   R('color','Colorist','editor','Farbraum|Grading|LUT|Exposure Match|Deliverables|QC'),
   R('postaudio','Sound Post / Music','editor','Dialogue Edit|Foley|ADR|Mix|Music Rights|Untertitel'),
   R('qc','Delivery QA','producer','Technische Abnahme|Barrierefreiheit|Rechtekette|Version|Export|Archiv')
  ],
  phases:sequence([
   ['01-idea','writer','Logline und Thema','Eigenständige Prämisse|Zielgruppe|Ton'],
   ['02-treatment','writer','Treatment','Dramatische Wendepunkte|Figurenmotivation|Ende'],
   ['03-script','writer','Drehbuchentwurf','Szenenziele|Konflikt|Continuity'],
   ['04-greenlight','producer','Greenlight-Dossier','Rechte|Budget|Owner-Entscheidung'],
   ['05-breakdown','line','Script Breakdown','Cast|Location|Props|VFX'],
   ['06-visual','dop','Lookbook und Shot Konzept','Optik|Licht|Blocking'],
   ['07-casting','casting','Castingplan','Rollen|Einwilligung|Verfügbarkeit'],
   ['08-schedule','ad','Drehplan','Abhängigkeiten|Tagesbudget|Puffer'],
   ['09-production','director','Dailies und Take Logs','Dateisicherung|Ton-Sync|Anschlüsse'],
   ['10-assembly','editor','Assembly / Rough Cut','Szenenfolge|Rhythmus|Narrative Logik'],
   ['11-lock','editor','Picture Lock','Version|Timing|Owner-Review'],
   ['12-vfx','vfx','VFX-Master','Shot-ID|Alpha/Color|Review'],
   ['13-color','color','Grading','Shot Match|Farbraum|Output'],
   ['14-audio','postaudio','Tonmaster und Untertitel','Mix|Sync|Rechte'],
   ['15-delivery','qc','Final Master und QC','Technische Checks|Archiv|Freigabe']
  ])
 },
 series:{
  roles:[
   R('showrunner','Showrunner',null,'Serienvision|Story Engine|Staffelbogen|Ton|Writer Room|Kontinuität|Entscheidungen'),
   R('exec','Executive Producer','showrunner','Budget|Rechte|Greenlight|Plattform|Staffelstrategie'),
   R('headwriter','Head Writer','showrunner','Series Bible|Episodenziele|A/B/C Story|Beat Sheets|Revision'),
   R('writer','Episode Writer','headwriter','Cold Open|Aktbögen|Cliffhanger|Szenen|Dialog|Figurenstimme'),
   R('story','Story Editor','headwriter','Arcs|Foreshadowing|Payoff|Themen|Pacing|Feedback'),
   R('continuity','Canon / Continuity Editor','headwriter','Zeitleiste|Figurenwissen|Orte|Objekte|Retcons|Lore'),
   R('producer','Series Producer','exec','Block Shooting|Staffelbudget|Crew|Kapazität|Abhängigkeiten'),
   R('director','Episode Director','showrunner','Inszenierung|Visuelle Sprache|Episodenton|Anschlüsse'),
   R('art','Series Art Lead','director','Look Bible|Sets|Kostüm|Wiederverwendbare Assets|Kontinuität'),
   R('post','Post Supervisor','producer','Cross-Episode Pipeline|Versionen|VFX|Sound|Delivery'),
   R('qa','Series QC / Localization','post','Episoden-ID|Untertitel|Recap|Metadaten|Technische Abnahme'),
   R('audience','Audience / Release Strategy','exec','Auswertungsplan|Cohorts|Release-Rhythmus|Feedback|Kennenzeichnung|Keine ungesicherten Prognosen')
  ],
  phases:sequence([
   ['01-concept','showrunner','Serienprämisse und Story Engine','Wiederholbarer Motor|Figuren|Zielgruppe'],
   ['02-bible','headwriter','Series Bible','Canon|Ton|Formate|Weltregeln'],
   ['03-arc','story','Staffel- und Figurenbögen','Start|Wendepunkte|Payoff'],
   ['04-outline','headwriter','Episodenübersichten','A/B/C Stories|Szenenziel|Hook'],
   ['05-canon','continuity','Continuity Map','Zeitleiste|Wissensstände|Objekte'],
   ['06-room','headwriter','Writer Room Revision','Feedback|Kohärenz|Version'],
   ['07-script','writer','Episodendrehbücher','Aktstruktur|Dialog|Format'],
   ['08-greenlight','exec','Staffel-Freigabedossier','Budget|Rechte|Owner-Zustimmung'],
   ['09-blocks','producer','Block- und Produktionsplan','Ressourcen|Locs|Abhängigkeiten'],
   ['10-shoot','director','Dailies pro Episode','Take Logs|Kontinuität|Backups'],
   ['11-post','post','Postproduktionspakete','Versionskette|Ton|VFX|Grading'],
   ['12-qc','qa','Staffel-QC','Regression|Metadaten|Untertitel'],
   ['13-delivery','audience','Releaseplan','Slots|Rechte|Freigabe'],
   ['14-review','showrunner','Staffelreview','Offene Bögen|Nachweise|Nächste Staffel']
  ])
 }
};
export function specialtyTools(domain){
 const d=disciplines[domain],roleIds=d.roles.map(r=>r.id),phaseIds=d.phases.map(p=>p.id),role=choice(...roleIds),phase=choice(...phaseIds);
 return {
 [domain+'_catalog']:tool('Fachhierarchie, Lernfelder, Produktionsphasen und Kompetenzstufen.',obj({}),()=>({domain,...d,levels,status:'curriculum; mastery not verified'})),
 [domain+'_role']:tool('Spezialistenprofil, zugeordnete Phasen und Nachweisstufen.',obj({role}),a=>({role:d.roles.find(r=>r.id===a.role),direct_reports:d.roles.filter(r=>r.reports_to===a.role),phases:d.phases.filter(p=>p.owner===a.role),levels})),
 [domain+'_plan']:tool('Anforderung in zuständige Fachrollen, Phasen, Liefergegenstände und Prüfgates überführen.',obj({project:id,objective:str(600),constraints:arr(str(300),0,20)}),a=>({project:a,domain,phases:d.phases.map(p=>({...p,state:'pending'})),next:d.phases[0].id,released:false})),
 [domain+'_gate']:tool('Übermittelte Belege gegen Phasenkriterien und Abhängigkeiten prüfen.',obj({phase,completed:arr(phase,0,50),checks:arr(obj({criterion:str(160),passed:bool,artifact:id}),0,30),reviewer:id,owner_approved:bool}),a=>{
   unique(a.completed,'Phase');unique(a.checks.map(x=>x.criterion),'Kriterium');const p=d.phases.find(x=>x.id===a.phase),missing=p.depends_on.filter(x=>!a.completed.includes(x)),results=p.acceptance.map(criterion=>({criterion,passed:a.checks.some(c=>c.criterion===criterion&&c.passed),artifact:a.checks.find(c=>c.criterion===criterion)?.artifact??null}));
   return {phase:p.id,missing_dependencies:missing,results,eligible_for_review:!missing.length&&results.every(x=>x.passed)&&a.owner_approved,verified:false,released:false};
 }),
 [domain+'_competence']:tool('Lückenlose belegbasierte Kompetenzbewertung; keine automatische Zertifizierung.',obj({role,proofs:arr(obj({level:integer(1,6),artifact:id,reviewer:id,passed:bool,benchmark_runs:integer(0,100),baseline:n,result:n,critical_regressions:cnt,owner_approved:bool}),0,6)}),a=>{
  unique(a.proofs.map(x=>x.level),'Stufe');let level=0;for(let i=1;i<=6;i++){const p=a.proofs.find(x=>x.level===i);if(!p||!p.passed||p.critical_regressions||!p.owner_approved||(i===6&&(p.benchmark_runs<3||p.result<=p.baseline)))break;level=i;}
  return {role:a.role,proposed_level:levels[level],verified:false,note:'Belege sind übermittelte Referenzen; Vergleichsmetrik muss höher-ist-besser sein.'};
 })
 };
}
