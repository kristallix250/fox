// SPDX-License-Identifier: AGPL-3.0-or-later
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {replay,validateLevel} from './core.mjs';
export async function startCampaign(port=4180,campaignFile=new URL('./campaign.json',import.meta.url)){
 const campaign=JSON.parse(await readFile(campaignFile,'utf8'));if(campaign.levels?.length!==6)throw Error('Campaign requires six sectors.');campaign.levels.forEach(validateLevel);
 const assets=new Map(await Promise.all([['/','index.html','text/html'],['/style.css','style.css','text/css'],['/game.mjs','game.mjs','text/javascript'],['/core.mjs','core.mjs','text/javascript']].map(async([url,file,type])=>[url,{data:await readFile(new URL(file,import.meta.url)),type:type+'; charset=utf-8'}])));
 assets.set('/campaign.json',{data:Buffer.from(JSON.stringify(campaign)),type:'application/json'});
 let busy=0;
 const server=createServer({requestTimeout:5000,headersTimeout:3000},async(req,res)=>{
  const send=(code,data,type='application/json')=>res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'}).end(Buffer.isBuffer(data)?data:JSON.stringify(data));
  const host='127.0.0.1:'+server.address().port,error=(code,message)=>send(code,{error:message});
  if(req.headers.host!==host||req.headers['sec-fetch-site']==='cross-site')return error(403,'Local access only.');
  if(req.method==='GET'){
   if(req.url==='/health')return send(200,{status:'ok',campaign:campaign.id});
   const a=assets.get(req.url);return a?send(200,a.data,a.type):error(404,'Not found.');
  }
  if(req.method!=='POST'||req.url!=='/api/replay')return error(404,'Not found.');
  if(req.headers.origin!=='http://'+host)return error(403,'Origin denied.');
  const size=Number(req.headers['content-length']);if(req.headers['content-type']!=='application/json')return error(415,'JSON required.');
  if(!Number.isSafeInteger(size)||size<1||size>16000||req.headers['transfer-encoding'])return error(413,'Request too large.');
  if(busy>=12)return error(429,'Local capacity limit.');busy++;
  try{const chunks=[];for await(const chunk of req)chunks.push(chunk);const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['level','actions'].includes(k)))throw Error('Only level and actions accepted.');
   const level=campaign.levels.find(l=>l.id===body.level);if(!level)throw Error('Unknown sector.');
   const {trace,...result}=replay(level,body.actions);return send(200,{level:level.id,...result,source:'server replay'});
  }catch(e){if(!res.headersSent&&!res.destroyed)return error(400,String(e.message).slice(0,200));}finally{busy--;}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok);});
 return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(r=>server.close(r))};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const app=await startCampaign(process.env.PORT===undefined?4180:Number(process.env.PORT));console.log(app.url);for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close());}catch(e){console.error(e.message);process.exitCode=1;}}
