// SPDX-License-Identifier: AGPL-3.0-or-later
// Explicit specialist profiles, not inflated job titles or certified mastery.
// Each row has a parent discipline, specific methods, one practice artifact and acceptance criteria.
const parse=(source)=>source.trim().split('\n').map(line=>{
 const [key,parent,title,methods,artifact,acceptance,tool]=line.split('|');
 return {id:key,parent,title,methods:methods.split(';'),practice_artifact:artifact,acceptance:acceptance.split(';'),tool:tool||null};
});
export const specializations={
 gaming:parse(`
g_core|design|Core Loop Design|Input-Feedback-Kette;Zustandswechsel;Kurzzeitzielfunktion;Friktion;Konsequenzen|Spielbarer Loop mit Replay|Startziel erreichbar;Feedback eindeutig;Fehlerzustand rücksetzbar|gaming_replay
g_meta|design|Meta Loop und Progression|Freischaltungen;Ressourcensenken;Meilensteine;Wiederkehrmotivation;Faire Belohnung|Progressionsmodell|Keine Sackgassen;Ressourcenfluss stabil;Belohnung transparent|gaming_economy
g_combat|systems|Combat Systems|Hitbox und Hurtbox;Telegraph;Windup und Recovery;Damage Formula;I-Frames;Counterplay|Kampfsimulator|Damage konsistent;Timing reproduzierbar;Keine ungewollte Unverwundbarkeit|gaming_balance
g_rewards|systems|Loot und Reward Design|Verteilung;Erwartungswert;Varianz;Pity-System-Transparenz;Item-Senken|Wahrscheinlichkeitsmodell|Wahrscheinlichkeit normalisiert;Grenzfälle geprüft;Spielerinformation klar|gaming_probability
g_economy|systems|In-Game Economy|Sources und Sinks;Inflation;Liquidität;Preisrelationen;Ressourcenumlauf|Budget- und Bestandsmodell|Keine ungewollten negativen Bestände;Szenarien nachvollziehbar|gaming_economy
g_difficulty|systems|Difficulty und Balancing|Skill Curve;Challenge Ramp;Feedback;Catch-up;Adaptive Regeln ohne Manipulation|Schwierigkeitssimulation|Metrik definiert;Testgruppen vergleichbar;Frustrationsgrenzen geprüft|gaming_balance
g_level|level|Level Layout und Blockout|Spatial landmarks;Sightlines;Traversal;Critical path;Encounter pacing;Backtracking|Blockout mit Pfadtest|Start und Ziel verbunden;Sackgassen bewusst;Lesbarkeit getestet|gaming_pathfinding
g_quest|level|Quest und Mission Design|Quest States;Prerequisites;Failure Recovery;Branching;Belohnung;Abbruch|Questgraph|Keine Zyklen in Pflichtabhängigkeiten;Keine unerreichbaren Ziele|gaming_state_graph
g_procedural|level|Procedural Content|Seeded RNG;Constraints;Connectivity;Sampling;Determinismus;Quality Diversity|Seed-basierter Levelgenerator|Gleicher Seed gleiches Ergebnis;Jeder akzeptierte Level lösbar|gaming_maze
g_encounter|level|Encounter Design|Enemy Composition;Spawn Budget;Terrain Advantage;Pacing;Fairness|Encounter-Matrix|Spawns legitim;Schwierigkeitskurve begründet;Fluchtpfade geprüft|gaming_balance
g_dialogue|narrative|Interactive Dialogue|Dialogue Graph;Conditions;Flags;Choice Consequences;Localization IDs|Dialoggraph|Kein unerreichbarer Pflichtdialog;Flags konsistent;Textidentität stabil|gaming_state_graph
g_worldbuilding|narrative|Lore und Worldbuilding|Weltregeln;Faktionen;Zeitleisten;Kultur;Canon;Environmental Storytelling|World Bible|Widersprüche dokumentiert;Originalität;Regeln konsistent|series_canon_review
g_input|gameplay|Input Systems|Action Mapping;Deadzone;Input Buffer;Remapping;Touch;Controller Disconnect|Eingabeadapter|Jede Aktion erreichbar;Grenzwerte stabil;Remapping getestet|gaming_replay
g_state|gameplay|Gameplay State Machines|State Hierarchy;Guards;Transitions;Events;Terminal States;Determinismus|Zustandsgraph|Keine ungewollten Zyklen;Ereignisse eindeutig;Fehlerzustände erreichbar|gaming_state_graph
g_camera|graphics|Camera Systems|Projection;Frustum;Follow;Camera collision;Damping;Motion Sickness|Kamera-Math-Prototyp|FOV und Aspect konsistent;Clipping geprüft;Komfort kontrollierbar|gaming_camera_projection
g_character|gameplay|Character Controller|Ground Check;Acceleration;Friction;Slope;Jump Buffer;Coyote Time|Controller-Prototyp|Grounded reproduzierbar;Kollisionen stabil;Input latenzarm|gaming_ballistic
g_inventory|gameplay|Inventory und Equipment|Item IDs;Stack Limits;Slot Constraints;Ownership;Serialization;Transactions|Inventarmodell|Keine Duplikation;Kapazität eingehalten;Save-Load identisch|gaming_inventory
g_save|gameplay|Save System|Schema Version;Atomic Write;Migration;Checkpoint;Corruption Handling|Savegame-Schema|Round-trip konsistent;Migration getestet;Alte Daten gesichert|technology_data_migration
g_ecs|engine|Entity Component System|Entity IDs;Component Storage;Archetypes;Query;Lifecycle;Cache locality|ECS-Prototype|Keine verwaisten Komponenten;Stabile Iteration;Benchmark dokumentiert|
g_memory|engine|Engine Memory Management|Allocation;Arena;Object Pooling;Fragmentation;GC Pressure;Resource lifetime|Speicherprofil|Peak und Leaks gemessen;Budget eingehalten|gaming_texture_memory
g_jobs|engine|Job System und Multithreading|Task Graph;Work Stealing;Thread Affinity;Race Conditions;Locks;Deadlock|Job Dependency Graph|Keine Abhängigkeitszyklen;Schreibzugriffe geordnet;Benchmark verfügbar|technology_dependency_graph
g_timestep|engine|Fixed Timestep|Accumulator;Substeps;Interpolation;Spiral of Death;Deterministic Simulation|Frameloop-Simulator|Substep-Limits;Simulationszeit nachvollziehbar;Lange Frames abgefangen|gaming_fixed_step
g_streaming|engine|World Streaming|Chunking;Async I/O;Prefetch;Eviction;LOD;Loading Transitions|Streamingplan|Speicherbudget;Chunk-Handover;Keine ungültigen Referenzen|technology_storage
g_raster|graphics|Rasterization Pipeline|Vertex Transform;Triangle Setup;Depth Test;Stencil;Raster;Blending|Renderpipeline-Experiment|Sichtbarkeit korrekt;Depth-Test;Alpha-Verhalten dokumentiert|
g_shader|graphics|Shader Engineering|Vertex und Fragment;Uniforms;Interpolation;Branches;Derivatives;Precision;GPU Debugging|Shader mit Referenzbild|Compiles in Zielengine;Pixelvergleich;Profiling|
g_pbr|graphics|PBR und Material Rendering|BRDF;Metallic;Roughness;Fresnel;Energy Conservation;IBL;Normal Maps|Material-Testszene|Physikalische Parametergrenzen;Referenzmaterialien vergleichbar|
g_lighting|graphics|Lighting und Shadows|Direct Light;GI;Shadow Maps;Bias;Cascades;Baked Light;Light Probes|Licht-Testszene|Schattenartefakte dokumentiert;Belichtung konsistent;Budget geprüft|
g_ray|graphics|Ray Tracing|Acceleration Structures;Ray Intersection;Sampling;Denoising;Temporal Reprojection|Raytracing-Test|Stable Intersections;Noise measured;Performance measured|
g_post|graphics|Postprocessing|Tone Mapping;Bloom;TAA;Motion Blur;Color Grading;HDR Output|Postprocessing-Pipeline|Keine Clipping-Regression;Farbmanagement;Komfort geprüft|
g_mesh|graphics|Geometry und LOD|Mesh Topology;Index Buffers;Instancing;LOD Thresholds;Culling;Draw Calls|LOD-Budget|Kein sichtbarer LOD-Sprung im Test;Draw Calls gemessen|gaming_lod_budget
g_texture|graphics|Texture Pipeline|Texel Density;Mipmaps;Block Compression;Texture Arrays;Streaming;Color Space|Texture-Budget|Mipmap-Kette vollständig;richtige Farbräume;Speichergrenze|gaming_texture_memory
g_visibility|graphics|Visibility und Culling|Frustum;Occlusion;Bounding Volumes;Portal Culling;Overdraw|Visibility-Test|Sichtbare Objekte erhalten;Frustum-Grenze geprüft|gaming_camera_projection
g_gpu|graphics|GPU Profiling|GPU Timers;Frame Capture;Bandwidth;Occupancy;Overdraw;CPU-GPU Synchronization|Frameprofil|P50/P95/P99;Engpass-Hypothese;Reproduzierbarkeit|gaming_graphics_budget
g_collide|physics|Collision Detection|AABB;OBB;Broadphase;Narrowphase;Swept Collision;Layers|Collider-Testmatrix|Berührung und Überlappung getrennt;Tunneling geprüft|gaming_collision
g_rigid|physics|Rigid Body Physics|Forces;Torque;Inertia;Constraints;Contact Solver;Friction;Restitution|Physiksimulation|Energie-Fehler begrenzt;Kontakt stabil;Timestep geprüft|
g_projectile|physics|Projectiles und Trajectories|Velocity;Gravity;Flight Time;Range;Collision;Prediction|Trajektorienmodell|Analytische Referenz;Grenzfälle;Einheiten korrekt|gaming_physics
g_nav|ai|Navigation und Pathfinding|Graph Cost;A Star;Heuristics;Dynamic Obstacles;Navmesh;Replanning|Pfadfindung|Kürzester Pfad bei Einheitskosten;Kein Durchlaufen von Hindernissen|gaming_pathfinding
g_behaviour|ai|NPC Behavior|Behavior Trees;Utility Scores;Blackboard;Perception;Decision Cadence;Fail Safes|NPC-Entscheidungsgraph|Keine Endlosschleife;Prioritäten konsistent;Reaktionen testbar|gaming_state_graph
g_steering|ai|Steering und Crowds|Seek;Arrive;Separation;Alignment;Cohesion;Local Avoidance|Crowd-Simulation|Kollisionen gemessen;Stabilität;Laufzeitbudget|
g_replica|network|Replication und Authority|Server Authority;Snapshots;Delta Compression;Interest Management;Sequence Numbers|Netzwerkbudget|Autoritative Zustände;Bandbreite berechnet;Out-of-order behandelt|gaming_net_budget
g_prediction|network|Prediction und Rollback|Input History;Client Prediction;Reconciliation;Interpolation;Rollback Window;Determinismus|Replay-Harness|Identische Inputs reproduzierbar;Divergenz erkennbar|gaming_replay
g_latency|network|Latency und Jitter|RTT;Jitter Buffer;Packet Loss;Tick Rate;Time Sync;Interpolation Delay|Jitter-Auswertung|P95 dokumentiert;Puffer begründet;Messungen getrennt|gaming_network_jitter
g_match|network|Matchmaking|Skill Rating;Queue Time;Region;Party Balance;Fairness;Reconnect|Matching-Simulator|Wartezeit und Fairness abgewogen;Keine Datenleckage|
g_tooling|tools|Editor Tooling|Inspector;Undo/Redo;Batch Import;Asset IDs;Schema Validation;Error Reports|Asset Validator|Fehler zeilenbezogen;Keine destructive Defaults|gaming_asset_review
g_build|build|Game Build Pipeline|Build Matrix;Resource Bundling;CI;Versioning;Reproducibility;Crash Symbols|Build-Manifest|Artefakte versioniert;Hash geprüft;Rollback dokumentiert|technology_dependency_graph
g_art|art|Art Direction|Visual Pillars;Value Hierarchy;Palette;Silhouette;Scale;Style Consistency|Art Bible|Originale Referenzen;Lesbarkeit;Fachreview|
g_concept|concept|Concept Design|Shape Language;Iteration;Orthographic View;Material Callouts;Prop Sheets|Concept Sheet|Silhouette klar;Production Constraints;Rechte geklärt|
g_model|environment|Environment Modeling|Modular Kits;Topology;UV Layout;Collision Proxy;Texel Density;Set Dressing|Asset Manifest|Polygonbudget;Rechte;Modularität geprüft|gaming_asset_review
g_characterart|character|Character Modeling|Anatomy;Topology Flow;UV;Baking;Skinning;Blendshapes|Charakterasset|Rig-Deformation;UV-Seams;LOD geprüft|
g_rig|animation|Rigging|Bone Hierarchy;IK/FK;Constraints;Skin Weights;Retargeting;Pose Space|Rig-Test|Gelenkgrenzen;Deformation;Retargeting|
g_anim|animation|Animation Systems|Keyframes;Pose Blending;State Machine;Root Motion;Sync Markers;IK|Clip-Timing|Framegenau;Velocity konsistent;Übergänge getestet|gaming_animation_timing
g_vfx|vfx|Real-Time VFX|Particle Lifetime;Emitters;Trails;Flipbooks;Overdraw;Flash Safety|VFX-Budget|Performance;Lesbarkeit;Fotosensibilität|
g_audio|audio|Game Audio Engineering|Spatialization;Attenuation;Mix Buses;Voice Limits;Streaming;Adaptive Music|Audiobudget|Pegel;Voice Limits;Memory berücksichtigt|gaming_audio_memory
g_ux|ux|Game UX und HUD|Interaction Affordance;Information Hierarchy;Input Prompts;Settings;Feedback;Readability|UX-Testmatrix|Tastatur und Touch;Fehlerzustände;Kontrast|fox_design_contrast
g_access|qa_access|Game Accessibility|Color Independence;Remapping;Subtitles;Screen Readers;Difficulty Options;Motion Controls|Accessibility-Matrix|Mehrere Eingabemodi;Untertitel;Lesbarkeit|gaming_qa_matrix
g_qa|qa|Game Test Architecture|Smoke;Regression;Boundary Testing;Save-Load;Repro Steps;Issue Triage|Testmatrix|Blocker kategorisiert;Coverage dokumentiert;Tests reproduzierbar|gaming_qa_matrix
g_security|security|Game Trust Boundaries|Authorization;Server Validation;Secure Saves;Rate Limits;Privacy;Supply Chain|Defensiver Rechtecheck|Least Privilege;Keine Secrets;Fehlzugriffe abgelehnt|technology_access_review
g_live|live|Live Operations|Release Cohorts;Telemetry;Crash Free Sessions;Incident;Rollback;Retention Analysis|Cohort Report|Kohorten konsistent;Keine Kausalitätsbehauptung;Datenschutz|gaming_retention
g_release|release|Certification und Publishing|Store Metadata;Ratings;Platform Policies;Version Gates;Localization;Release Notes|Release-Dossier|Owner-Abnahme;Rechte;Keine offenen Blocker|gaming_bug_triage
`),
 marketing:parse(`
m_research|research|Quantitative Market Research|Sampling;Survey Design;Bias;Measurement Error;Confidence Intervals;Quellenkritik|Research Design|Datenquelle;Stichprobe;Unsicherheit angegeben|marketing_ab_test
m_qual|research|Qualitative Research|Interviews;Coding;Thematic Analysis;Saturation;Consent;Triangulation|Interview-Synthese|Anonymisiert;Belegzitate;Interpretation getrennt|
m_segment|research|Segmentation|Demographics;Needs;Behavior;RFM;Clustering;Segment Stability|Segmentprofil|Datensparsam;Zielvariable;Segmentgrenzen dokumentiert|marketing_rfm
m_position|brand|Brand Positioning|Frame of Reference;Differentiation;Reasons to Believe;Category Entry Points;Message Hierarchy|Positionierungsbrief|Claims belegt;Zielgruppe;Originalität|marketing_content_brief
m_brand_measure|brand|Brand Measurement|Awareness;Consideration;Preference;Salience;Tracking;Survey Bias|Trackingplan|KPI definiert;Messintervall;Unsicherheit|
m_product|product|Product Marketing|Jobs to Be Done;Value Prop;Personas;Launch Tiers;Objection Handling;Enablement|Go-to-market Plan|Hypothesen;Freigabe;Metriken|marketing_plan
m_pricing|commerce|Pricing Research|Contribution Margin;Elasticity;Price Sensitivity;Discounts;Scenario Models|Preis-Szenario|Währung und Zeitbasis;Kosten;Keine Prognose als Fakt|marketing_price_elasticity
m_funnel|conversion|Funnel Diagnosis|Event Taxonomy;Drop-offs;Conversion Rate;Cohort Consistency;Attribution|Funnelanalyse|Gleiche Kohorte;Nenner klar;Abbruchpunkte|marketing_funnel
m_ab|conversion|Controlled Experiments|Randomization;Power;Minimum Detectable Effect;False Positives;Guardrails;Stopping Rule|Experimentdesign|Primärmetrik;MDE;Stichprobe vor Start|marketing_sample_size
m_cro|conversion|Landing Page CRO|Message Match;CTA;Form Friction;Accessibility;Page Speed;Test Hypotheses|Landing Page Brief|Keine Dark Patterns;Zugänglichkeit;Testplan|marketing_content_brief
m_search|paid|Search Advertising|Keyword Match;Negative Keywords;Query Reports;Bidding;Auction;Budget Constraints|Kampagnenmodell|Keine ungeprüften Claims;Ausgabenlimit;KPI|marketing_budget_pacing
m_socialpaid|paid|Paid Social|Audience Definition;Creative Testing;Frequency;Placement;Incrementality;Brand Safety|Creative Testplan|Consent;Frequenz;Testgruppen|marketing_creative_compare
m_programmatic|paid|Programmatic Media|Auction Mechanics;CPM;Frequency Caps;Viewability;Inventory Quality;Fraud Controls|Media Plan|Brand Safety;Kosten;Reichweite transparent|marketing_frequency
m_affiliate|commerce|Affiliate und Partnerships|Commission;Tracking;Disclosure;Attribution Windows;Partner Vetting|Partnerkalkulation|Disclosure;Contribution;Keine verdeckten Empfehlungen|marketing_campaign_math
m_budget|paid|Budget und Pacing|Daily Spend;Variance;Reallocation;Contribution;Marginal ROAS;Limits|Budgetplan|Kein Overspend;Szenarien nachvollziehbar|marketing_budget_pacing
m_attr|analytics|Attribution Modeling|First Touch;Last Touch;Linear;Windows;Deduplication;Incrementality|Attributionsvergleich|Umsatzsumme erhalten;Kausalität nicht behauptet|marketing_attribution
m_tracking|analytics|Analytics Instrumentation|Events;Parameters;UTM;Identity;Consent;Deduplication;QA|Tracking Contract|Ereignisse eindeutig;Keine PII im Link;Messfehler dokumentiert|marketing_utm
m_kpi|analytics|Performance Measurement|ROAS;CPA;CAC;CTR;CPC;CPM;Margin;Return Rate|KPI-Tabelle|Nenner nicht null;Gleiche Einheit;Keine erfundenen Daten|marketing_kpi
m_seotechnical|seo|Technical SEO|Robots;Canonical;Sitemaps;Redirects;Indexability;Renderability;Schema|Deklarierter SEO-Audit|Statuscodes;Canonical;Indexability berücksichtigt|marketing_seo_audit
m_onpage|seo|Onpage und Search Intent|Title;Headings;Topic Coverage;Internal Links;Intent;Accessibility|SEO Content Brief|Intent passt;Originalität;Keine Keyword-Stuffing|marketing_keyword_priority
m_local|seo|Local SEO|NAP;Location Pages;Reviews;Categories;Structured Data;Availability|Local SEO Plan|Aktuelle Datenquelle;Zustimmung;Keine erfundenen Bewertungen|
m_content|content|Content Operations|Editorial Calendar;Topic Cluster;Brief;Review;Refresh;Distribution|Redaktionsplan|Deadlines;Rollen;Rechte|marketing_content_calendar
m_copy|creative|Copywriting und Messaging|Hook;Benefit;Proof;Objection;CTA;Tone;Plain Language|Copy Brief|Nutzen belegbar;CTA klar;Kein irreführender Claim|marketing_content_brief
m_creative|creative|Creative Testing|Variants;Audience Match;Angle;Format;Fatigue;Holdout|Creative-Variant-Matrix|Auswertung vergleichbar;Keine Kausalitätsannahme|marketing_creative_compare
m_community|social|Community Management|Moderation;Social Listening;Feedback Routing;Response SLAs;Crisis Escalation|Moderationsplan|Datensparsam;Fairness;Eskalation|
m_social|social|Organic Social|Content Pillars;Cadence;Platform Format;Engagement;Community;Rights|Social Calendar|Rechte;Keine ungefragte Veröffentlichung|marketing_content_calendar
m_crm|crm|CRM Segmentation|Lifecycle State;Consent;Preference Center;RFM;Suppression;Data Hygiene|Lifecycle-Segmente|Abmeldungen respektiert;Keine PII-Ausgabe|marketing_rfm
m_email|crm|Email Marketing|Deliverability;Permission;Bounce;Open Uncertainty;Clicks;CTAs;Unsubscribe|E-Mail Messplan|Consent;Abmeldung;Spamprävention|marketing_email_metrics
m_retention|crm|Retention und Churn|Cohort Survival;Activation;Renewals;Churn;Reactivation;LTV|Retention-Modell|Kohorten vergleichbar;LTV Szenario|marketing_ltv
m_commerce|commerce|Commerce Economics|Gross Margin;Returns;Fulfillment;Discount;CAC;Break-even|Profitabilitätsmodell|Kosten vollständig als Eingabe;Break-even korrekt|marketing_campaign_math
m_report|analytics|Dashboard und Reporting|Metric Definitions;Granularity;Freshness;Confidence;Comparisons;Audit Trail|Report-Schema|Quelle;Einheiten;Zeitintervall|marketing_kpi
m_compliance|compliance|Marketing Governance|Consent;Claims;Rights;Youth Safety;Review;Brand Safety|Freigabedossier|Owner-Abnahme;Belege;Keine Veröffentlichung ohne Freigabe|marketing_gate
`),
 technology:parse(`
t_req|product|Requirements Engineering|Functional;Nonfunctional;Acceptance Criteria;Traceability;Edge Cases;Scope|Anforderungskatalog|Testbare Kriterien;Owner-Abnahme;Abhängigkeiten|technology_plan
t_arch|architect|Software Architecture|Modularity;Coupling;Cohesion;ADR;Boundaries;Tradeoffs;Evolution|Architekturgraph|Keine Zyklen;Schnittstellen dokumentiert|technology_dependency_graph
t_ds|backend|Data Structures|Arrays;Maps;Trees;Heaps;Graphs;Complexity;Memory locality|Algorithmus-Benchmark|Korrektheit;Grenzfälle;Laufzeitmessung|gaming_pathfinding
t_alg|backend|Algorithms|Sorting;Searching;Dynamic Programming;Graph Traversal;Complexity;Determinism|Algorithmustests|Referenzresultate;Grenzfälle;Komplexität begründet|technology_dependency_graph
t_python|backend|Python Engineering|Typing;Exceptions;Iterators;Context Managers;Async;Packaging;Tests|Python-Projekt|Unit Tests;Paket reproduzierbar;Lint|
t_js|frontend|JavaScript Engineering|Modules;Closures;Promises;Event Loop;DOM;Validation;Error Handling|JS-Service|Syntax;Unit und HTTP Tests;keine Secrets|technology_service_blueprint
t_ts|frontend|TypeScript Engineering|Structural Types;Generics;Narrowing;Discriminated Unions;Strict Mode;Compiler|TS-Modul|Strict Build;Tests;API Types konsistent|
t_csharp|backend|C# Engineering|Generics;LINQ;Async Tasks;Disposal;Interfaces;Memory;Unit Tests|C# Library|Kompiliert;Tests;Ownership klar|
t_cpp|backend|C++ Engineering|RAII;Value Semantics;Smart Pointers;Templates;Undefined Behavior;Build Systems|C++ Modul|Compiler;Sanitizer;Unit Tests|
t_rust|backend|Rust Engineering|Ownership;Borrowing;Lifetimes;Traits;Result;Async;Cargo|Rust Crate|Cargo Test;Clippy;Speichersicherheit|
t_sql|data|SQL Engineering|Joins;Aggregation;Window Functions;Indexes;Transactions;Constraints;Query Plans|Schema und Queries|Constraints greifen;Query Plan;Rollback|technology_data_migration
t_api|backend|HTTP API Engineering|Verb Semantics;Status Codes;Versioning;Validation;Idempotency;Pagination|OpenAPI Contract|Gültiges Schema;Contract-Tests;Fehlercodes|technology_api_contract
t_rpc|backend|RPC und IPC|Message Framing;Serialization;Correlation IDs;Timeout;Backpressure;Versioning|Transport Contract|Request-ID;Timeout;Fehlerisolation|technology_retry_schedule
t_mcp|ml|MCP Tool Engineering|Discovery;Schemas;Transport;Annotations;Permissions;Result Validation;Session Lifecycle|MCP Toolset|Initialize;List;Call;Reject Invalid|
t_concurrency|backend|Concurrent Programming|Race Conditions;Atomics;Mutex;Deadlock;Cancellation;Backpressure|Concurrency Harness|Keine Datenrennen;Timeout;Reproduzierbarkeit|technology_queue
t_distributed|architect|Distributed Systems|Consistency;Partition;Replication;Consensus;Idempotency;Clock Skew|Distributed Design|Failure modes;Retry;Consistency explizit|technology_replication
t_cache|backend|Caching|TTL;ETag;Cache Invalidation;Cache Keys;Stampede;Eviction|Cache Policy|Stale-Bounds;Keine Secret Caching;Hit Rate|technology_cache_budget
t_queue|backend|Messaging und Queues|At-least-once;Deduplication;Poison Messages;DLQ;Throughput;Ordering|Queue Model|Backlog Abbau;Retry Budget;Idempotenz|technology_queue
t_db|data|Database Engineering|Normalization;Indexing;Isolation;Migrations;Backup;Shard Key;Replication|DB Plan|Constraints;Migration;Restore getestet|technology_data_migration
t_etl|data|Data Pipelines|Source Contract;Transform;Dedup;Watermarks;Schema Evolution;Data Quality|ETL Contract|Idempotent;Late Events;Lineage|technology_data_quality
t_privacy|privacy|Privacy Engineering|Minimization;Purpose;Retention;Consent;Access Logs;Deletion|Data Inventory|Retention;Rollen;Keine unnötigen Identifikatoren|technology_data_classification
t_web|frontend|Frontend Fundamentals|Semantic HTML;CSS Layout;Responsive Design;Event Handling;Forms;Error UX|Web Interface|Tastatur;Responsive;Fehlerfeedback|gaming_playable_web
t_a11y|frontend|Frontend Accessibility|Focus Order;Semantic Roles;Keyboard;Contrast;Reduced Motion;Labels|Accessibility Report|Tastaturbedienung;Kontrast;Labels|fox_design_contrast
t_mobile|mobile|Mobile App Engineering|Lifecycle;Offline;Permissions;Notifications;Network Loss;Storage;Battery|Mobile Testplan|Lifecycle;Offline;Permissions geprüft|
t_network|platform|Networking|DNS;TLS;HTTP;TCP;Routing;Firewall;Latency;Connection Pool|Netzwerkplan|Transport verschlüsselt;Timeout;Messung|technology_latency
t_cloud|platform|Cloud Architecture|Compute;Bindings;Resource Limits;Network;Storage;Availability;Cost|Cloud Resource Plan|Berechtigungen;Kostenlimit;Region;Recovery|technology_capacity
t_worker|platform|Cloudflare Workers|Fetch Handler;Bindings;Secrets;Limits;Deployments;Observability;Rollback|Worker Modul|Local Contract;Cloud Readback;Auth|
t_container|security|Container Isolation|Namespaces;Capabilities;Read-only filesystem;Network Policy;Limits;Image provenance|Sandbox Dossier|Fail-closed;Keine Host Secrets;Isolationsprüfung|
t_ci|release|CI/CD Engineering|Build Matrix;Pinned Dependencies;Artifacts;Checksums;Rollout;Rollback;Approvals|Build Workflow|Repeatable;Failure blocks deploy;Rollback|technology_dependency_graph
t_git|release|Version Control|Branches;Commits;Merge Conflicts;Reviews;Restore;Rebase;Protected Main|Git Change Report|Keine ungeprüften Überschreibungen;Diff nachvollziehbar|technology_diff_summary
t_test|qa|Test Engineering|Unit;Integration;End-to-end;Property;Fuzz;Boundary;Mocks;Fixture|Test Suite|Positive und negative Assertions;Reproduzierbarkeit|
t_perf|sre|Performance Engineering|Profiling;P50 P95 P99;CPU;Memory;I/O;Concurrency;Throughput|Latency Report|Messbedingungen;Vergleich;Regressionsgrenze|technology_latency
t_slo|sre|Site Reliability|SLO;SLI;Error Budget;Incident;Runbook;Alerting;Recovery|SLO Report|Budget korrekt;Zeitraum;Alerting Rule|technology_slo
t_capacity|sre|Capacity Planning|Peak Load;Utilization;Headroom;Failure Domains;Autoscaling;Cost|Capacity Model|Units;Headroom;Failover;Lasttest|technology_capacity
t_backup|sre|Disaster Recovery|RPO;RTO;Restore;Immutable Backup;Failover;Recovery Drill|Recovery Report|Restore gemessen;RPO/RTO bewertet|technology_backup
t_security|security|Defensive AppSec|Threat Model;Input Validation;Auth;Least Privilege;Secure Defaults;Rate Limits|Threat Register|Risiken priorisiert;Controls;Keine Angriffsaktivität|technology_threat_review
t_iam|security|Identity und Authorization|Authentication;Authorization;RBAC;ABAC;Scopes;Revocation;MFA|Permission Matrix|Least Privilege;Unknown role denied|technology_access_review
t_rate|security|Rate Limiting|Token Bucket;Leaky Bucket;Quota;Identity Boundaries;Burst;Backoff|Rate-Limit Simulation|Burst korrekt;Bounded;Kein Bypass|technology_token_bucket
t_secrets|security|Secrets Management|Secret Storage;Rotation;Scoping;Redaction;Audit;Revocation|Secret Policy|Keine Schlüssel im Repo;Rotation;Zugriff geprüft|
t_supply|security|Dependency Security|SBOM;Pinning;Integrity;License;Patch Cadence;Review|Supply Chain Manifest|Hashes;Lizenzen;Quellen geprüft|technology_data_quality
t_ml|ml|Model Integration|Provider Contract;Context Window;Sampling;Streaming;Timeout;Fallback;Evaluation|Inference Adapter|Echte Modellantwort;Fehlerbehandlung;Token Budget|
t_rag|ml|Retrieval Engineering|Chunking;Embedding;Index;Retrieval;Reranking;Citations;Evaluation|Retrieval Benchmark|Precision und Recall;Quellen;Keine Prompt Injection|technology_retrieval_metrics
t_eval|ml|AI Evaluation|Ground Truth;Holdouts;Task Success;Calibration;Regression;Human Review|Evaluation Set|Keine Train-Test-Leakage;Kriterien;Regression|technology_retrieval_metrics
t_agent|ml|Agent Orchestration|Planning;Tool Selection;Permission Checks;Progress;Recovery;Budget;Evidence|Task Graph|Keine ungeprüften Freigaben;Timeouts;Audit|technology_dependency_graph
t_docs|docs|Technical Documentation|API Examples;Runbooks;Troubleshooting;ADR;Versioning;User Guide|Doku-Paket|Befehle getestet;Grenzen;Version|technology_api_contract
`),
 film:parse(`
f_idea|writer|Development und Logline|Theme;Premise;Protagonist;Conflict;Stakes;Originality|Logline und Treatment|Konflikt;Ziel;Originalität|film_beat_sheet
f_screenplay|writer|Screenwriting|Acts;Scene Goal;Conflict;Turn;Subtext;Character Voice;Visual Action|Drehbuchstruktur|Szenenfunktion;Pacing;Continuity|film_beat_sheet
f_breakdown|line|Script Breakdown|Cast;Props;Locations;Wardrobe;VFX;Special Requirements|Breakdown Sheet|Szenen vollständig;IDs;Ressourcen|film_script_breakdown
f_direct|director|Directing und Blocking|Performance Notes;Eyelines;Screen Direction;Blocking;Coverage;Tone|Blocking Plan|Achse;Motivation;Coverage|
f_cast|casting|Casting Production|Character Brief;Auditions;Chemistry;Availability;Consent|Castingplan|Einwilligung;Verfügbarkeit;Faire Auswahl|
f_schedule|ad|Scheduling und Call Sheets|Set Grouping;Scene Timing;Travel;Buffers;Dependencies;Safety|Drehplan|Kapazitätsgrenze;Puffer;Verfügbarkeit|film_schedule
f_budget|line|Film Budget Control|Above the Line;Below the Line;Contingency;Overtime;Cost Report|Budgetmodell|Kosten summiert;Reserve;Einheiten|film_budget
f_camera|dop|Cinematography|Lens FOV;Framing;Perspective;Movement;Depth;Composition|Kameraplan|FOV korrekt;Shotabsicht;Komfort|film_lens_fov
f_exposure|camera|Camera Exposure|Shutter Angle;ISO;Aperture;Stops;White Balance;Dynamic Range|Belichtungsvergleich|Stops konsistent;Messung erforderlich|film_exposure
f_focus|camera|Focus und Depth of Field|Circle of Confusion;Hyperfocal;Near/Far Focus;Rack Focus;Sensor|DOF Rechner|Geometrie;Einheiten;Grenzfälle|film_depth_of_field
f_lighting|gaffer|Lighting Design|Key Fill Ratio;Color Temperature;Softness;Motivation;Safety|Lichtplan|Lichtmotivation;Sicherheit;Continuity|
f_art|art|Production Design|Set Continuity;Period;Props;Costume;Color Palette;Budget|Art Breakdown|Rechte;Requisiten;Szenenbedarf|film_script_breakdown
f_script|script|Script Supervision|Continuity;Eyelines;Prop State;Dialogue;Take Logs;Slate|Continuity Log|Widersprüche;Shot IDs;Take Referenzen|film_continuity
f_audio|audio|Production Sound|Mic Choice;Gain Staging;Room Tone;Sync;Noise;Monitoring|Tonplan|Pegel;Sync;Room Tone|
f_edit|editor|Editing|Assembly;Continuity Cut;Montage;J Cut;L Cut;Rhythm;Picture Lock|EDL|Zeitcodes;Clip Reihenfolge;Version|film_edl
f_time|editor|Timecode und Frame Accounting|Frame Rate;Non-drop;In-Out;Source;Record;Duration|Shot Timeline|Framegenau;Keine Überlappung|film_shot_timeline
f_vfx|vfx|Visual Effects Pipeline|Shot IDs;Tracking;Keying;Roto;Compositing;Plate Management;Review|VFX Shot List|Shot-ID;Frame Range;Revision|film_shot_timeline
f_color|color|Color Pipeline|Color Space;Log;Linear;LUT;Exposure Match;HDR;QC|Grading Plan|Farbraum definiert;Shot Match;Referenz|
f_postaudio|postaudio|Post Sound und Music|ADR;Foley;Dialogue Edit;Mix;Loudness;Rights|Sound Delivery|Sync;Lizenzen;Pegel|
f_subs|postaudio|Subtitle Localization|Cue Timing;Reading Speed;Line Breaks;Speaker;Accessibility|SRT|Keine Überlappung;Lesegeschwindigkeit|film_subtitles
f_media|camera|Media Management|Bitrate;Checksums;Copies;Backup;File Naming;Storage|Media Budget|Speicherreserve;Hash;Restore|film_media_storage
f_delivery|qc|Mastering und Delivery|Resolution;FPS;Aspect Ratio;Audio Channels;Captions;Rights;QC|Delivery Report|Speziﬁkation;Keine Blocker;Owner-Freigabe|film_delivery_qc
f_rights|producer|Rights und Release|Chain of Title;Asset Rights;Talent Releases;Music Clearance;Platform Delivery|Rechtedossier|Belege;Freigabe;Keine fremden Assets ohne Rechte|film_gate
`),
 series:parse(`
s_engine|showrunner|Story Engine|Repeatable Conflict;Format;Theme;Tone;Season Potential;Originality|Series Bible|Motor wiederholbar;Weltregeln;Eigenständigkeit|series_bible
s_bible|headwriter|Series Bible Management|Canon Rules;Character Profiles;Timeline;Voice;Location IDs;Versioning|Versionierte Bible|Eindeutige IDs;Widersprüche;Freigabe|series_bible
s_arc|story|Season Arc|Setup;Escalation;Midpoint;Payoff;Emotional Arc;Unresolved Threads|Arc Map|Setup vor Payoff;Episoden valide|series_arc_map
s_char|story|Character Arc|Want;Need;Flaw;Change;Relationships;Consequences|Figurenbogen|Wendepunkte;Wissen konsistent|series_knowledge_continuity
s_episode|writer|Episode Structure|Cold Open;A/B/C Stories;Act Turns;Climax;Tag;Cliffhanger|Beat Sheet|Zeitbudget;Funktionen;Story-Anteile|series_episode_beats
s_room|headwriter|Writer Room Operations|Pitch;Break Story;Outline;Draft;Notes;Revision;Review|Writer Room Plan|Rollen;Revision;Entscheidungen|series_plan
s_canon|continuity|Canon und Retcon|Facts;State;Timeline;Contradictions;Retcon Approval;Lore|Canon Review|Widersprüche ausgewiesen;Retcon separat|series_canon_review
s_knowledge|continuity|Character Knowledge|Learn Events;Secrets;Reveals;POV;Chronological Order|Knowledge Map|Kein Vorwissen ohne Quelle;Chronologie und POV dokumentiert|series_knowledge_continuity
s_timeline|continuity|Diegetic Timeline|Elapsed Time;Travel;Parallel Arcs;Flashbacks;Dependencies|Timeline Report|Abhängigkeiten;Keine Zeitwidersprüche|series_timeline
s_recap|story|Recap und Foreshadowing|Essential Events;Spoiler Boundary;Callbacks;Payoff;Audience Memory|Recap|Nur frühere Fakten;Quellen-IDs|series_recap
s_budget|producer|Season Budget|Shared Sets;Episode Costs;Block Efficiency;Overhead;Reserve|Staffelbudget|Kosten;Reserve;Minuten|series_budget
s_blocks|producer|Block Shooting|Set Reuse;Cast Availability;Chronology;Story Continuity;Capacities|Blockplan|Tageskapazität;Setgruppen;Puffer|series_block_schedule
s_direct|director|Episode Direction|Look Bible;Coverage;Tone;Performance;Continuity;Handovers|Regiebrief|Visuelle Regeln;Anschlüsse|
s_art|art|Series Art Pipeline|Recurring Sets;Asset Library;Wardrobe State;Props;Reuse;Versioning|Asset Manifest|IDs;Stände;Rechte|film_script_breakdown
s_post|post|Episodic Post|Cross Episode Templates;Audio;VFX;Color;Versioning;Delivery|Post Plan|QC je Episode;Master versioniert|series_delivery_manifest
s_local|qa|Localization und Accessibility|Language Matrix;Captions;Audio Description;Metadata;Consistency|Localization QC|Fehlende Pakete;Lesbarkeit|series_delivery_manifest
s_release|audience|Release Cadence|Batch;Weekly;Calendar;Metadata;Platform Restrictions;Approvals|Release Calendar|Termine;Zeitzone;Keine Veröffentlichung|series_release_calendar
s_cohort|audience|Episodic Audience Analytics|Retention;Completion;Cohort Consistency;Drop-Off;Rewatch;Bias|Retention Report|Gleiche Kohorte;Keine Kausalitätsverwechslung|series_retention
s_qc|qa|Series Quality Control|Continuity;Master IDs;Metadata;Rights;Subtitles;Critical Defects|Delivery Manifest|Alle Episoden;Keine Blocker;Freigabe|series_delivery_manifest
`)
};
