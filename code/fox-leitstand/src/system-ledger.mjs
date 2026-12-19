// SPDX-License-Identifier: AGPL-3.0-or-later
// Private, append-only logical checkpoint journal. Hash-chain integrity, unique build IDs, verified restoration.
import {mkdir,readFile,writeFile,rename,unlink,open,lstat,realpath} from 'node:fs/promises';
import {resolve,join,dirname,relative,isAbsolute,basename} from 'node:path';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const SOURCE=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const REPO=basename(SOURCE)==='fox-leitstand'&&basename(dirname(SOURCE))==='code'?dirname(dirname(SOURCE)):SOURCE;
function forbidPublicPath(dir){const rel=relative(REPO,dir);if(rel===''||rel!=='..'&&!rel.startsWith('../')&&!isAbsolute(rel)||/^\/(?:sdcard|storage\/emulated|storage\/self\/primary|mnt\/sdcard)(?:\/|$)/.test(dir))throw Error('Use an owner-only ledger outside the repository and Android shared storage.');}
const scopes=['system','design','terminal','production','metacause','toolbank','keymaster','legal','cloudflare','performance'];
const digest=b=>createHash('sha256').update(b).digest('hex');
const hashJson=x=>digest(JSON.stringify(x));
const validPath=p=>typeof p==='string'&&p.length<=200&&/^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+$/.test(p)&&p.split('/').every(k=>!['.','..','__proto__','constructor','prototype'].includes(k));
const validId=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const ownUid=s=>typeof process.getuid!=='function'||s.uid===process.getuid();
const safeRoot=async(path)=>{const dir=resolve(path);forbidPublicPath(dir);await mkdir(dir,{recursive:true,mode:0o700});const st=await lstat(dir);if(!st.isDirectory()||st.isSymbolicLink()||!ownUid(st)||(st.mode&0o077)!==0)throw Error('Ledger must be a private owner directory (chmod 700).');const actual=await realpath(dir);forbidPublicPath(actual);return actual;};
const atomic=async(path,value)=>{const tmp=path+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});await rename(tmp,path);}finally{await unlink(tmp).catch(()=>{});}};
async function readLedger(root){try{const bytes=await readFile(join(root,'journal.json'));if(bytes.length>8000000)throw Error('Journal size limit.');const j=JSON.parse(bytes);if(!Array.isArray(j)||j.length>10000)throw Error('Invalid journal.');return j;}catch(e){if(e.code==='ENOENT')return [];throw e;}}
async function readSnapshot(root,id,entry){if(!validId(id))throw Error('Invalid snapshot ID.');const dir=join(root,'snapshots',id),files={};let total=0;for(const f of entry.files){if(!validPath(f.path)||!validId(f.sha256))throw Error('Invalid snapshot path.');const path=join(dir,f.path);if(await realpath(path)!==path)throw Error('Snapshot symlink rejected.');const s=await lstat(path);if(!s.isFile()||s.size!==f.size||s.size>20*1024*1024)throw Error('Snapshot size/type mismatch.');const data=await readFile(path);total+=data.length;if(total>100*1024*1024||digest(data)!==f.sha256)throw Error('Snapshot content mismatch: '+f.path);files[f.path]=data;}return files;}
function checkChain(journal){
 let prev=null;const ids=new Set();
 for(let i=0;i<journal.length;i++){const {hash,...payload}=journal[i]??{};if(!validId(hash)||hashJson(payload)!==hash||payload.previous!==prev||payload.sequence!==i+1||!scopes.includes(payload.scope)||!Array.isArray(payload.files)||payload.files.length>250||ids.has(hash))throw Error('Ledger chain damaged at entry '+(i+1));ids.add(hash);prev=hash;}
 return prev;
}
async function locked(root,fn){const path=join(root,'.checkpoint.lock'),lock=await open(path,'wx',0o600);try{return await fn();}finally{await lock.close();await unlink(path);}}
export class SystemLedger{
 constructor(directory){this.directory=resolve(directory);}
 async verify({verifyFiles=true}={}){const root=await safeRoot(this.directory),journal=await readLedger(root),head=checkChain(journal);if(verifyFiles)for(const e of journal)if(e.kind==='snapshot'||e.kind==='restore')await readSnapshot(root,e.hash,e);return {decision:'PASS',entries:journal.length,head,files_verified:verifyFiles,scope:'Local tamper-evident records; local clock is not an external timestamp authority.'};}
 async checkpoint({scope,files,label,kind='snapshot',restored_from=null}){
  if(!scopes.includes(scope)||typeof label!=='string'||!label.trim()||label.length>160||/[\x00-\x1f]/.test(label)||!['snapshot','restore'].includes(kind)||!files||Object.getPrototypeOf(files)!==Object.prototype||!Object.keys(files).length||Object.keys(files).length>250)throw Error('Invalid checkpoint.');
  const root=await safeRoot(this.directory);return locked(root,async()=>{const j=await readLedger(root),prev=checkChain(j);if(j.length)await readSnapshot(root,j.at(-1).hash,j.at(-1));if(j.length>=10000)throw Error('Journal limit reached.');
   const ordered=Object.entries(files).sort(([a],[b])=>a.localeCompare(b)),manifest=[];let total=0;
   for(const [path,value] of ordered){if(!validPath(path)||!(typeof value==='string'||Buffer.isBuffer(value)))throw Error('Invalid checkpoint file.');const bytes=Buffer.isBuffer(value)?value:Buffer.from(value);total+=bytes.length;if(bytes.length>20*1024*1024||total>100*1024*1024)throw Error('Snapshot byte limit.');manifest.push({path,sha256:digest(bytes),size:bytes.length});}
   if(kind==='restore'&&(!validId(restored_from)||!j.some(e=>e.hash===restored_from)))throw Error('Invalid restoration source.');
   const payload={sequence:j.length+1,previous:prev,scope,kind,label,timestamp:new Date().toISOString(),nonce:randomBytes(32).toString('hex'),files:manifest,restored_from,identity:'Fox Architects',signature_state:'UNSIGNED_OWNER_SIGNABLE'};
   const hash=hashJson(payload),entry={...payload,hash},dir=join(root,'snapshots',hash);await mkdir(dir,{recursive:true,mode:0o700});
   for(const [path,value] of ordered){const dest=join(dir,path);await mkdir(dirname(dest),{recursive:true,mode:0o700});await writeFile(dest,value,{mode:0o600,flag:'wx'});}
   await readSnapshot(root,hash,entry);j.push(entry);await atomic(join(root,'journal.json'),j);return entry;
  });
 }
 async restore(hash,destination){
  const root=await safeRoot(this.directory),j=await readLedger(root);checkChain(j);const entry=j.find(e=>e.hash===hash);if(!entry)throw Error('Checkpoint not found.');const files=await readSnapshot(root,hash,entry);
  const target=resolve(destination),rel=relative(root,target);if(rel===''||rel!=='..'&&!rel.startsWith('../')&&!isAbsolute(rel))throw Error('Restore to a new separate directory.');await mkdir(target,{mode:0o700});
  for(const [path,data] of Object.entries(files)){const p=join(target,path);await mkdir(dirname(p),{recursive:true,mode:0o700});await writeFile(p,data,{mode:0o600,flag:'wx'});}
  return this.checkpoint({scope:entry.scope,files,label:'Restored verified checkpoint '+hash.slice(0,12),kind:'restore',restored_from:hash});
 }
 async latest(scope){if(!scopes.includes(scope))throw Error('Unknown scope.');const root=await safeRoot(this.directory),j=await readLedger(root);checkChain(j);const entry=j.findLast(e=>e.scope===scope);if(!entry)return null;return {entry,files:await readSnapshot(root,entry.hash,entry)};}
 async entry(hash){const root=await safeRoot(this.directory),j=await readLedger(root);checkChain(j);const e=j.find(x=>x.hash===hash);if(!e)throw Error('Checkpoint not found.');await readSnapshot(root,hash,e);return e;}
}
