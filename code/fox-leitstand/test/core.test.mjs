// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {test} from "node:test";
import assert from "node:assert/strict";
import {createRegistry} from "../src/runtime.mjs";
const fox=createRegistry("fox"),md=createRegistry("marketing");
const a={project:"fuchs",areas:[{area:"gaming",verified:true,evidence:"run-1"},{area:"sicherheit",verified:false,evidence:"offen"}]};
const env=()=>{const {payload,sha256}=fox.call("fox_readiness_export",a);return {payload,sha256}};
const brief=readiness=>({product:"Spiel",audience:"Testgruppe",goal:"Feedback",readiness,claims:[
 {id:"performance",area:"gaming",source:"run-1",text:"Vier Test-Frames."},
 {id:"garantie",area:"sicherheit",source:"offen",text:"Sicherheitsgarantie."},
 {id:"nicht-passend",area:"gaming",source:"andere",text:"Unbelegte zweite Aussage."}]});
test("Gaming: P95 und Budgetverletzungen korrekt",()=>{
 assert.deepEqual(fox.call("fox_gaming_frame_budget",{fps:60,frame_ms:[8,10,14,18]}),
 {samples:4,budget_ms:1000/60,p50_ms:10,p95_ms:18,p99_ms:18,over_budget:1});
});
test("Design: Kontrast Schwarz/Weiß 21, identische Farben 1",()=>{
 assert.equal(fox.call("fox_design_contrast",{foreground:"#000000",background:"#FFFFFF"}).ratio,21);
 assert.equal(fox.call("fox_design_contrast",{foreground:"#808080",background:"#808080"}).ratio,1);
});
test("Anime: Framegenaue Grenzen ohne Rundungsverlust",()=>{
 const r=fox.call("fox_anime_timing",{fps:"24",shots:[{name:"A",frames:13},{name:"B",frames:11}]});
 assert.equal(r.shots[1].in,"00:00:00:13");assert.equal(r.shots[1].out,"00:00:01:00");assert.equal(r.seconds,1);
});
test("Architektur: Reihenfolge, kritischer Pfad, Zyklus und fehlende Referenz",()=>{
 const r=fox.call("fox_architecture_plan",{tasks:[{id:"A",duration:3,depends_on:[]},{id:"B",duration:6,depends_on:[]},{id:"C",duration:4,depends_on:["A","B"]}]});
 assert.deepEqual(r.layers,[["A","B"],["C"]]);assert.equal(r.critical_duration,10);
 assert.throws(()=>fox.call("fox_architecture_plan",{tasks:[{id:"A",duration:1,depends_on:["A"]}]}),/Zyklus/);
 assert.throws(()=>fox.call("fox_architecture_plan",{tasks:[{id:"A",duration:1,depends_on:["B"]}]}),/Fehlende/);
});
test("Sicherheit: Fremdfelder, Rollenwechsel, Shell- und Gehirnrechte abgelehnt",()=>{
 const r=fox.call("fox_security_capability_review",{tools:[{tool:"A",grants:["read_input","read_brain","shell","network"]}]});
 assert.equal(r.findings[0].policy_ok,false);assert.deepEqual(r.findings[0].denied_grants,["network","read_brain","shell"]);
 assert.throws(()=>fox.call("fox_gaming_frame_budget",{fps:60,frame_ms:[1],path:"../gehirn"}),/unbekannt/);
 assert.throws(()=>fox.call("__proto__",{}),/nicht verfügbar/);
 assert.throws(()=>md.call("fox_gaming_frame_budget",{}),/nicht verfügbar/);
});
test("Enzo/LEO-Umschlag wird numerisch ausgewertet; fremdes Projekt und Tupeltyp scheitern",()=>{
 const input={project:"fuchs",envelope:{schema:"enzo.facts.v1",project:"fuchs",revision:"r1",facts:[{id:"render",kind:"render-budget",targetUs:2000,frames:[[[10,550,100],[5,150,15]]]}]}};
 assert.deepEqual(fox.call("fox_leo_frame_envelope",input).results,[{id:"render",target_us:2000,frame_cost_us:[6365],over_budget:1}]);
 assert.throws(()=>fox.call("fox_leo_frame_envelope",{...input,project:"anders"}),/Projektbindung/);
 input.envelope.facts[0].frames[0][0][2]="0";
 assert.throws(()=>fox.call("fox_leo_frame_envelope",input),/Zahl/);
});
test("Fox-Marketing übernimmt nur beleggleiche Claims, Manipulation scheitert",()=>{
 let r=md.call("marketing_campaign_brief",brief(env()));
 assert.equal(r.published,false);assert.deepEqual(r.claims_from_supplied_evidence.map(x=>x.id),["performance"]);
 assert.deepEqual(r.held.map(x=>x.id),["garantie","nicht-passend"]);
 const bad=env();bad.payload.areas[0].evidence="manipuliert";
 assert.throws(()=>md.call("marketing_campaign_brief",brief(bad)),/Prüfsumme/);
});
test("Marketing-Rechner: kein Break-even ohne Beiträge",()=>{
 assert.equal(md.call("marketing_campaign_math",{fixed_cents:10000,price_cents:1000,variable_cents:600}).minimum_units,25);
 assert.equal(md.call("marketing_campaign_math",{fixed_cents:10000,price_cents:500,variable_cents:600}).minimum_units,null);
});
test("Content-Kalender: Schaltjahr, ungültiges Datum und Entwurfsstatus",()=>{
 assert.deepEqual(md.call("marketing_content_calendar",{start:"2028-02-28",cadence_days:1,topics:["A","B","C"]}).planned.map(x=>x.date),["2028-02-28","2028-02-29","2028-03-01"]);
 assert.throws(()=>md.call("marketing_content_calendar",{start:"2027-02-29",cadence_days:1,topics:["A"]}),/Ungültiges/);
});
