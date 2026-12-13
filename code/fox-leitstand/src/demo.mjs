// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {openIpc} from "./ipc-client.mjs";
const fx=openIpc("fox"),md=openIpc("marketing");
try{
 const frame=await fx.call("fox_gaming_frame_budget",{fps:60,frame_ms:[8,10,14,18]});
 const readiness=await fx.call("fox_readiness_export",{project:"Beispiel",areas:[{area:"gaming",verified:true,evidence:"Beispielmessung-01"},{area:"sicherheit",verified:false,evidence:"noch-offen"}]});
 const draft=await md.call("marketing_campaign_brief",{product:"Beispiel-Spiel",audience:"Testgruppe",goal:"Testfeedback",readiness:{payload:readiness.payload,sha256:readiness.sha256},claims:[
   {id:"fps-messung",area:"gaming",source:"Beispielmessung-01",text:"Vier Test-Framezeiten ausgewertet."},
   {id:"sicherheitszusage",area:"sicherheit",source:"noch-offen",text:"Alle Sicherheitsprüfungen bestanden."}
 ]});
 console.log(JSON.stringify({fixture:true,frame,draft},null,2));
}finally{fx.close();md.close();}
