// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {str,integer,choice,arr,obj,stop} from "./schema.mjs";
import {verifyEnvelope,attestationSchema,sourceId} from "./fox.mjs";
const tool=(description,inputSchema,run)=>({description,inputSchema,run});
const source=str(250);
const claim=obj({id:sourceId,area:choice("gaming","sicherheit","design","anime","architektur"),text:str(250),source});
const date=str(10,{pattern:"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"});
export const marketing={
 marketing_campaign_brief:tool("Erstellt einen unveröffentlichten Kampagnenbrief aus übergebenen Antworten; nur Claims mit explizitem Fox-Beleg werden übernommen.",obj({product:str(100),audience:str(160),goal:str(160),claims:arr(claim,0,20),readiness:attestationSchema}),a=>{
   const p=verifyEnvelope(a.readiness), by=new Map(p.areas.map(x=>[x.area,x])), seen=new Set(), allowed=[], held=[];
   for(const c of a.claims){
     if(seen.has(c.id))stop("Claim-ID doppelt.");seen.add(c.id);
     const proof=by.get(c.area);
     (proof?.verified&&proof.evidence===c.source?allowed:held).push(c);
   }
   return {status:"draft",project:p.project,product:a.product,audience:a.audience,goal:a.goal,claims_from_supplied_evidence:allowed,held,source_hash:a.readiness.sha256,published:false};
 }),
 marketing_campaign_math:tool("Berechnet Gewinnschwellen aus eingegebenen Cent-Beträgen, ohne Marktannahmen oder Bestellungen.",obj({fixed_cents:integer(0,1e12),price_cents:integer(1,1e9),variable_cents:integer(0,1e9)}),({fixed_cents,price_cents,variable_cents})=>{
   const contribution=price_cents-variable_cents;
   return {contribution_cents:contribution,minimum_units:contribution>0?Math.ceil(fixed_cents/contribution):null};
 }),
 marketing_content_calendar:tool("Ordnet geplanten Inhalten UTC-Kalendertage zu. Veröffentlicht nichts.",obj({start:date,cadence_days:integer(1,30),topics:arr(str(150),1,40)}),({start,cadence_days,topics})=>{
   const t=Date.parse(start+"T00:00:00Z");
   if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==start)stop("Ungültiges Kalenderdatum.");
   const planned=topics.map((topic,i)=>({topic,date:new Date(t+i*cadence_days*864e5).toISOString().slice(0,10)}));
   if(planned.some(x=>!/^\d{4}-\d{2}-\d{2}$/.test(x.date)))stop("Plan außerhalb gültiger Jahre.");
   return {time_basis:"UTC",status:"draft",planned};
 })
};
