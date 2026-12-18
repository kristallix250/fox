// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
// FOX Gaming: proposed studio taxonomy; never an assertion of acquired mastery.
const role=(id,title,lead,skills)=>({id,title,reports_to:lead,skills:skills.split('|')});
export const roles=[
 role('studio','Studioleitung',null,'Produktvision|Strategie|Budget|Personal|Portfolio|Entscheidungsrechte|Risiko'),
 role('production','Executive Producer','studio','Meilensteine|Ressourcen|Abhängigkeiten|Scope|Risiko|Lieferverträge|Change Control'),
 role('producer','Producer / Scrum Master','production','Backlog|Sprintplanung|Kapazität|Blocker|Retrospektive|Stakeholder'),
 role('creative','Creative Director','studio','Kreative Vision|Pillars|Spielerfantasie|Stil|Konsistenz|Feedback'),
 role('design','Lead Game Designer','creative','Core Loop|Meta Loop|Mechaniken|Systemdesign|Regeln|Pacing|Progression'),
 role('systems','Systems / Economy Designer','design','Ressourcenflüsse|Senken und Quellen|Balancing|Wahrscheinlichkeiten|Schwierigkeit|Faire Monetarisierung'),
 role('level','Level / Mission Designer','design','Blockout|Navigation|Encounter|Landmarks|Checkpoints|Onboarding|Playtest'),
 role('narrative','Narrative Director','creative','Weltbau|Figuren|Dialog|Quests|Verzweigungen|Lokalisierung|Kontinuität'),
 role('ux','UX Research / UI Design','creative','Interviews|Usability|Informationsarchitektur|Input|HUD|Untertitel|Barrierefreiheit'),
 role('tech','Technical Director','studio','Architektur|Enginewahl|Plattformen|Datenfluss|Profiling|Build|Schnittstellen'),
 role('engine','Engine Programmer','tech','Speicher|Threads|ECS|Frameloop|Asset Streaming|Serialisierung|Job-Systeme'),
 role('gameplay','Gameplay Programmer','tech','Input|State Machines|Komponenten|Kamera|Interaktion|Savegame|Determinismus'),
 role('graphics','Graphics Programmer','tech','Rasterisierung|PBR|Shader|Licht|Schatten|Postprocessing|GPU-Profiling|LOD'),
 role('physics','Physics Programmer','tech','Kollision|Rigid Bodies|Constraints|CCD|Timestep|Raycasts|Numerik'),
 role('ai','Game AI Programmer','tech','Navigation|A*|Behavior Trees|Utility AI|Steering|NPC|Simulation|Fairness'),
 role('network','Network Programmer','tech','Authoritative Server|Replication|Prediction|Rollback|Interpolation|Latenz|Reconnect'),
 role('tools','Tools / Pipeline Programmer','tech','Editor Tools|Importer|Asset Validierung|Formatmigration|Automatisierung|Reproduzierbarkeit'),
 role('build','Build / Release Engineer','tech','CI|Versionierung|Buildmatrix|Abhängigkeiten|Signierung|Rollback|Crashsymbole'),
 role('security','Game Security / Privacy','tech','Threat Modeling|Autorisierung|Servervalidierung|Anti-Cheat defensiv|Datensparsamkeit|Secrets'),
 role('art','Art Director','creative','Art Bible|Mood|Formensprache|Palette|Materialität|Asset Review'),
 role('concept','Concept Artist','art','Silhouetten|Farbvarianten|Props|Turnaround|Lesbarkeit|Originalität'),
 role('environment','Environment Artist','art','Modulare Kits|Terrain|Komposition|UV|Textures|Lighting|LOD'),
 role('character','Character Artist','art','Anatomie|Topologie|UV|Materialien|Blendshapes|Skinning'),
 role('technicalart','Technical Artist','art','Shadergraph|Rig Tools|Asset Budget|GPU/CPU Grenzfläche|Procedural Workflows|Validierung'),
 role('animation','Animation Lead','art','Posing|Timing|Spacing|Rigging|IK|FK|Blend Trees|Root Motion'),
 role('vfx','VFX Artist','art','Particles|Trails|Flipbooks|Overdraw|Feedback|Fotosensibilität'),
 role('audio','Audio Director','creative','Soundscape|Musik|Foley|Dialog|Mixing|Spatial Audio|Loudness'),
 role('qa','QA Lead','production','Teststrategie|Fehlertaxonomie|Regression|Testmatrix|Reproduktion|Abnahmekriterien'),
 role('qa_auto','QA Automation Engineer','qa','Unit Tests|Integration|End-to-End|Property Tests|Soak|Fuzzing|CI'),
 role('qa_access','Accessibility / Localization QA','qa','Tastatur|Controller|Kontrast|Textgröße|Untertitel|Sprache|RTL|Komfort'),
 role('release','Publishing / Release Management','production','Plattformanforderungen|Store Assets|Release Notes|Ratings|Freigaben|Launchplan'),
 role('live','Live Ops / Data','production','Monitoring|Crashrate|Cohorts|Retention|Events|Incident Response|Rollback'),
 role('community','Community / Support','live','Feedback|Moderation|Support-Triage|Missbrauchsschutz|Bug Reports|Community Updates'),
 role('legal','Legal / Compliance','studio','Assetlizenzen|Rechteketten|Jugendschutz|Datenschutz|Verbraucherschutz|Plattformregeln')
];
const p=(id,title,owner,deliverable,checks,depends)=>({id,title,owner,deliverable,acceptance:checks.split('|'),depends_on:depends});
export const phases=[
 p('01-vision','Vision & Zielgruppe','studio','Product Brief','Pillars definiert|Zielgruppe nachvollziehbar|Originalitätsgrenzen',['']),
 p('02-research','Markt-, Nutzer- und Genreanalyse','production','Validierte Hypothesen','Quellen dokumentiert|Risiken ausgewiesen|Hypothesen falsifizierbar',['01-vision']),
 p('03-design','Game Design & Loops','design','GDD','Core Loop testbar|Meta Loop begründet|Fail/Win Regeln vollständig',['02-research']),
 p('04-feasibility','Technische Machbarkeit','tech','Technisches Design & Risikoprototyp','Engine gewählt|Zielplattform begründet|Budgets festgelegt',['03-design']),
 p('05-prototype','Spielbarer Prototyp','gameplay','Prototype Build','Input funktioniert|Loop spielbar|Build reproduzierbar',['04-feasibility']),
 p('06-preproduction','Preproduction & Planung','producer','Backlog / Asset Bible','Verantwortung zugeordnet|Abhängigkeiten geprüft|Scope freigegeben',['05-prototype']),
 p('07-vertical-slice','Vertical Slice','creative','Repräsentativer Spielabschnitt','Mechanik, Art, Audio integriert|Playtest dokumentiert|Qualitätsziel definiert',['06-preproduction']),
 p('08-systems','Gameplay-, KI- und Systemproduktion','gameplay','Systemmodule','Unit- und Integrationstests|Save/Load verifiziert|Fehlerfälle abgedeckt',['07-vertical-slice']),
 p('09-content','Level, Story & Content','level','Content-Pakete','Missionen erreichbar|Progression konsistent|Content validiert',['07-vertical-slice']),
 p('10-art','Art, Animation & VFX','art','Geprüfte Assets','Lizenzen geklärt|Budgets eingehalten|Pipeline reproduzierbar',['07-vertical-slice']),
 p('11-audio','Audio & Lokalisierung','audio','Audio Build','Mix geprüft|Untertitel vorhanden|Sprachvarianten integriert',['09-content']),
 p('12-platform','Plattform & Netzwerk','network','Plattform-Builds','Netzwerkfehler behandelt|Controller geprüft|Buildmatrix vollständig',['08-systems']),
 p('13-alpha','Alpha / Feature Complete','producer','Alpha Build','Kernfeatures integriert|Offene Risiken priorisiert|Crashdiagnose aktiv',['08-systems','09-content','10-art','11-audio','12-platform']),
 p('14-beta','Beta, QA & Zugänglichkeit','qa','QA-Bericht','Regression bestanden|Blocker geschlossen|Barrierefreiheit geprüft',['13-alpha']),
 p('15-optimize','Profiling & Stabilisierung','tech','Performancebericht','Messwerte auf Zielhardware|Speicherbudgets geprüft|Keine kritische Regression',['14-beta']),
 p('16-release','Release Candidate & Freigaben','release','Release Candidate','Rechteprüfung|Plattformcheck|Owner-Freigabe dokumentiert',['15-optimize']),
 p('17-launch','Launch & Betrieb','live','Betriebs- und Rollbackplan','Monitoring|Rollback erprobt|Supportkanal',['16-release']),
 p('18-evolution','Live Ops, Retention & Weiterentwicklung','live','Mess- und Verbesserungszyklus','Datenschutzkonforme Kohorten|Qualitätsregression ausgeschlossen|Owner entscheidet Änderungen',['17-launch'])
];
phases[0].depends_on=[];
export const levels=[
 {id:'L0',name:'Nicht nachgewiesen',gate:'Kein belastbarer Nachweis'},
 {id:'L1',name:'Grundlagen',gate:'Reproduzierbare Verständnis- und Rechenaufgabe'},
 {id:'L2',name:'Anwendung',gate:'Kleine eigenständige Implementierung samt Tests'},
 {id:'L3',name:'Spezialisierung',gate:'Integriertes Modul mit Grenzfällen und dokumentierten Tradeoffs'},
 {id:'L4',name:'Senior',gate:'Reproduzierbare Qualitätsmessung am vollständigen Feature'},
 {id:'L5',name:'Lead',gate:'Fachübergreifende Integration, unabhängiger Review und Regression'},
 {id:'L6',name:'Transzendenz (FOX)',gate:'Wiederholt nachgewiesene Verbesserung gegenüber vereinbartem Benchmark; keine offene kritische Regression; menschliche Abnahme'}
];
