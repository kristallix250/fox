// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {startLeitstand} from '../src/leitstand.mjs';

test('Loopback-Leitstand liefert UI, listet echte Werkzeuge und führt Fox → Fox-Marketing aus',async t=>{
  const app=await startLeitstand(0);t.after(app.close);
  const post=(body,origin=app.url)=>fetch(app.url+'/api/run',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
  const call=async(role,tool,args)=>{const r=await post({role,tool,args});assert.equal(r.status,200);return (await r.json()).result;};
  await t.test('Startseite und JS werden mit restriktiver CSP ausgeliefert',async()=>{
    const r=await fetch(app.url);assert.equal(r.status,200);
    assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    assert.match(await r.text(),/id="handover"/);
    const script=await fetch(app.url+'/app.js');assert.equal(script.status,200);
    assert.match(await script.text(),/fox_readiness_export/);
    const catalog=await (await fetch(app.url+'/api/tools')).json();
    assert.deepEqual(catalog.slice(0,2).map(x=>[x.role,x.tools.length]),[['fox',7],['marketing',32]]);
    assert.equal(catalog[2].role,'gaming');assert.equal(catalog[2].tools.length,42);assert.deepEqual(catalog.slice(3).map(x=>x.role),['technology','film','series','bank']);
  });
  const a={project:'real-test',areas:[{area:'gaming',verified:true,evidence:'run-1'},{area:'sicherheit',verified:false,evidence:'offen'}]};
  const brief={product:'Spiel',audience:'Test',goal:'Feedback',claims:[{id:'p95',area:'gaming',text:'Frametimes erfasst.',source:'run-1'},{id:'unsicher',area:'sicherheit',text:'Alles bestanden.',source:'offen'}]};
  await t.test('Frametimes → verknüpfter Entwurf; unbelegte Aussage bleibt draußen',async()=>{
    const frames=await call('fox','fox_gaming_frame_budget',{fps:60,frame_ms:[8,10,14,18]});
    assert.equal(frames.over_budget,1);
    const {payload,sha256}=await call('fox','fox_readiness_export',a);
    const r=await call('marketing','marketing_campaign_brief',{...brief,readiness:{payload,sha256}});
    assert.deepEqual(r.claims_from_supplied_evidence.map(x=>x.id),['p95']);
    assert.deepEqual(r.held.map(x=>x.id),['unsicher']);
    assert.equal(r.published,false);
    const tampered=await post({role:'marketing',tool:'marketing_campaign_brief',args:{...brief,readiness:{payload:{...payload,project:'other'},sha256}}});
    assert.equal(tampered.status,400);
  });
  await t.test('Fremdursprung, fremder Host, unbekanntes Werkzeug und große Eingabe werden abgelehnt',async()=>{
    assert.equal((await post({role:'fox'},'https://example.test')).status,403);
    const status=await new Promise((ok,fail)=>{const req=request(app.url+'/api/tools',{headers:{host:'example.test'}},r=>{r.resume();ok(r.statusCode);});req.on('error',fail);req.end();});
    assert.equal(status,403);
    assert.equal((await post({role:'fox',tool:'shell',args:{}})).status,400);
    assert.equal((await post({data:'x'.repeat(33000)})).status,413);
    assert.equal((await fetch(app.url+'/src/fox.mjs')).status,404);
  });
});
