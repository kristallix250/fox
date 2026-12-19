// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {openIpc} from './ipc-client.mjs';
import {modelFromEnv,modelConfigured} from './model-client.mjs';
import {toolChat} from './tool-chat.mjs';

const root = new URL('../ui/', import.meta.url);
const assets = new Map(await Promise.all([
  ['/', 'index.html', 'text/html; charset=utf-8'],
  ['/app.js', 'app.js', 'text/javascript; charset=utf-8'],
  ['/style.css', 'style.css', 'text/css; charset=utf-8']
].map(async ([path,file,type]) => [path, {data:await readFile(new URL(file,root)), type}])));
const limit = 32 * 1024;

export async function startLeitstand(port=4173,{model=modelConfigured()?modelFromEnv():null}={}){
  const workers = new Map([['fox',openIpc('fox')],['marketing',openIpc('marketing')],['gaming',openIpc('gaming')],['technology',openIpc('technology')],['film',openIpc('film')],['series',openIpc('series')],['bank',openIpc('bank')]]);
  let busy=0,chatBusy=false;
  const server=createServer({requestTimeout:5000,headersTimeout:3000}, async (req,res)=>{
    const send=(code,data,type='application/json; charset=utf-8')=>res.writeHead(code,{
      'Content-Type':type, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
      'Cross-Origin-Resource-Policy':'same-origin', 'Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    }).end(Buffer.isBuffer(data)?data:JSON.stringify(data));
    const error=(code,message)=>send(code,{error:message});
    const host='127.0.0.1:'+server.address()?.port;
    if(req.headers.host!==host || req.headers['sec-fetch-site']==='cross-site')return error(403,'Nur lokal erreichbar.');
    if(req.method==='GET'){
      const asset=assets.get(req.url);
      if(asset)return send(200,asset.data,asset.type);
      if(req.url==='/api/chat/status')return send(200,{enabled:Boolean(model)});
      if(req.url!=='/api/tools')return error(404,'Pfad nicht verfügbar.');
      try{return send(200,await Promise.all([...workers.values()].map(x=>x.list())));}
      catch{return error(503,'Werkzeuge nicht erreichbar.');}
    }
    if(req.method!=='POST' || !['/api/run','/api/chat'].includes(req.url))return error(404,'Pfad nicht verfügbar.');
    if(req.headers.origin!=='http://'+host)return error(403,'Ursprung nicht zugelassen.');
    if(req.headers['content-type']!=='application/json')return error(415,'JSON erforderlich.');
    // Browser sends a known length. Reject unbounded or chunked requests.
    const size=Number(req.headers['content-length']);
    if(!Number.isSafeInteger(size) || size<=0 || size>limit || req.headers['transfer-encoding'])return error(413,'Ungültige Eingabegröße.');
    if(busy>=8)return error(429,'Zu viele gleichzeitige Aufträge.');
    busy++;
    try{
      const data=[];
      for await(const chunk of req)data.push(chunk);
      const body=JSON.parse(Buffer.concat(data).toString('utf8'));
      if(req.url==='/api/chat'){
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['role','messages'].includes(k))||!workers.has(body.role)||!Array.isArray(body.messages)||body.messages.length<1||body.messages.length>12)return error(400,'Ungültige Chat-Anfrage.');
        const last=body.messages.at(-1);
        if(last?.role==='user'&&typeof last.text==='string'&&/^:(?:route|render|chain|strategy)\s/.test(last.text)){
          const result=await workers.get('bank').call('fox_command_run',{command:last.text});
          return send(200,{answer:'Werkzeugkette: '+result.decision+' · '+result.actual_tool_calls+' Werkzeugaufrufe · 0 Modellaufrufe',evidence:[{tool:'fox_command_run',result}],model:null});
        }
        if(!model)return error(503,'Kein Modell konfiguriert. Modellanbieter und Schlüsselreferenz konfigurieren.');
        if(chatBusy)return error(429,'Chat läuft bereits.');
        chatBusy=true;
        try{return send(200,await toolChat({model,role:body.role,messages:body.messages,worker:workers.get(body.role)}));}
        finally{chatBusy=false;}
      }
      if(!body || typeof body!=='object' || Array.isArray(body) || typeof body.tool!=='string' || Object.keys(body).some(k=>!['role','tool','args'].includes(k)))return error(400,'Ungültiger Auftrag.');
      const worker=workers.get(body.role);
      if(!worker)return error(400,'Unbekannte Rolle.');
      return send(200,{result:await worker.call(body.tool,body.args)});
    }catch(e){if(!res.destroyed&&!res.headersSent)error(400,e instanceof SyntaxError?'JSON ist ungültig.':req.url==='/api/chat'?'Modell oder Werkzeug konnte den Auftrag nicht abschließen.':e.message);}
    finally{busy--;}
  });
  const close=()=>{ for(const w of workers.values())w.close(); return new Promise(resolve=>server.close(resolve)); };
  try{await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok);});}
  catch(e){await close();throw e;}
  server.on('close',()=>{ for(const w of workers.values())w.close(); });
  return {url:'http://127.0.0.1:'+server.address().port,close};
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
  const instance=await startLeitstand(process.env.PORT===undefined?4173:Number(process.env.PORT));
  console.log('Fox × Fox-Marketing: '+instance.url);
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>instance.close());
}
