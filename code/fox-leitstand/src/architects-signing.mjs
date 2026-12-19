// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX — Fox Architects.
// Offline release signing. Never expose private keys or unlock secrets to MCP, chat or external providers.
import {generateKeyPairSync,randomBytes,scryptSync,createCipheriv,createDecipheriv,createPrivateKey,createPublicKey,createHash,sign,verify,timingSafeEqual} from 'node:crypto';
import {mkdir,readFile,writeFile,lstat,realpath,open,unlink,rmdir} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve,dirname,relative,isAbsolute,join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
const MAGIC=Buffer.from('FOXKEY01','ascii'),VAULT_MAGIC=Buffer.from('FOXVAULT','ascii'),CONTEXT=Buffer.from('FOX-ARCHITECTS:RELEASE-SIGNATURE:V1\0','ascii');
const SOURCE=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const REPOSITORY=basename(SOURCE)==='fox-leitstand'&&basename(dirname(SOURCE))==='code'?dirname(dirname(SOURCE)):SOURCE;
const SALT=32,NONCE=12,TAG=16,HEADER=MAGIC.length+SALT+NONCE;
const PRIVATE='fox-masterkey.bin',PUBLIC='fox-public-key.der',FINGERPRINT='fox-public-key.sha256';
const SCRYPT={N:131072,r:8,p:1,maxmem:192*1024*1024};
const hash=b=>createHash('sha256').update(b).digest('hex');
const isHex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const ownUid=st=>typeof process.getuid!=='function'||st.uid===process.getuid();
const inTree=(root,path)=>{const r=relative(root,path);return r===''||(!r.startsWith('..'+(process.platform==='win32'?'\\':'/'))&&r!=='..'&&!isAbsolute(r));};
function disallowShared(path){if(inTree(REPOSITORY,path)||/^\/(?:sdcard|storage\/emulated|storage\/self\/primary|mnt\/sdcard)(?:\/|$)/.test(path))throw Error('Use an owner-only key directory outside the repository and Android shared storage.');}
function secretCheck(pin){
 if(typeof pin!=='string'||pin.length>128||!/^[\x20-\x7e]+$/.test(pin))throw Error('Use a printable, private unlock code.');
 if(/^\d+$/.test(pin)){
  if(pin.length<16||/^([0-9])\1+$/.test(pin)||'0123456789012345678901234567890123456789'.includes(pin)||'9876543210987654321098765432109876543210'.includes(pin)||/^(\d{1,8})\1+$/.test(pin))throw Error('Use at least 16 randomly selected digits; short, repeated and sequential PINs are not accepted.');
 }else if(pin.length<20||pin.trim()!==pin||new Set(pin).size<6)throw Error('Use a strong private passphrase of at least 20 characters.');
}
function derive(pin,salt){secretCheck(pin);const p=Buffer.from(pin,'ascii');try{return scryptSync(p,salt,32,SCRYPT);}finally{p.fill(0);}}
function seal(pkcs8,pin,magic=MAGIC){
 const salt=randomBytes(SALT),iv=randomBytes(NONCE),header=Buffer.concat([magic,salt,iv]),key=derive(pin,salt);
 try{const cipher=createCipheriv('aes-256-gcm',key,iv,{authTagLength:TAG});cipher.setAAD(header);const sealed=Buffer.concat([cipher.update(pkcs8),cipher.final()]);return Buffer.concat([header,cipher.getAuthTag(),sealed]);}
 finally{key.fill(0);}
}
function unseal(blob,pin,magic=MAGIC,max=2048){
 if(!Buffer.isBuffer(blob)||blob.length<HEADER+TAG+32||blob.length>max||!blob.subarray(0,MAGIC.length).equals(magic))throw Error('Invalid master-key binary envelope.');
 const header=blob.subarray(0,HEADER),salt=blob.subarray(MAGIC.length,MAGIC.length+SALT),iv=blob.subarray(MAGIC.length+SALT,HEADER),tag=blob.subarray(HEADER,HEADER+TAG),key=derive(pin,salt);
 try{const decipher=createDecipheriv('aes-256-gcm',key,iv,{authTagLength:TAG});decipher.setAAD(header);decipher.setAuthTag(tag);return Buffer.concat([decipher.update(blob.subarray(HEADER+TAG)),decipher.final()]);}
 catch{throw Error('Unlock failed: wrong code or corrupted key envelope.');}finally{key.fill(0);}
}
async function privateDir(dir){
 const path=resolve(dir);disallowShared(path);const actual=await realpath(path);disallowShared(actual);const st=await lstat(path);
 if(!st.isDirectory()||st.isSymbolicLink()||!ownUid(st)||(st.mode&0o077)!==0)throw Error('Key directory must be a non-symlink owner-only directory (chmod 700).');
 return actual;
}
async function boundedRead(path,{max=2*1024*1024,privateFile=false}={}){
 const before=await lstat(path);if(!before.isFile()||before.isSymbolicLink()||before.size<1||before.size>max||(privateFile&&(!ownUid(before)||(before.mode&0o077)!==0)))throw Error('File is missing, oversized, not regular or not private.');
 const fh=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const now=await fh.stat();if(now.ino!==before.ino||now.dev!==before.dev||now.size!==before.size||now.size>max||(privateFile&&(!ownUid(now)||(now.mode&0o077)!==0)))throw Error('File changed while opening.');
 const bytes=await fh.readFile();if(bytes.length!==now.size)throw Error('File changed while reading.');return bytes;}finally{await fh.close();}
}
export async function createMasterKey(directory,pin){
 secretCheck(pin);const requested=resolve(directory);disallowShared(requested);const parent=dirname(requested);await mkdir(parent,{recursive:true,mode:0o700});const resolvedParent=await realpath(parent);const path=join(resolvedParent,basename(requested));disallowShared(path);
 await mkdir(path,{mode:0o700});const written=[];
 try{
  await privateDir(path);
  const {privateKey,publicKey}=generateKeyPairSync('ed25519');const pk=privateKey.export({format:'der',type:'pkcs8'}),pub=publicKey.export({format:'der',type:'spki'});
  let blob;try{blob=seal(pk,pin);}finally{pk.fill(0);}
  const fingerprint=hash(pub);
  for(const [name,data,mode] of [[PRIVATE,blob,0o600],[PUBLIC,pub,0o644],[FINGERPRINT,fingerprint+'\n',0o644]]){
   const f=join(path,name);await writeFile(f,data,{mode,flag:'wx'});written.push(f);
  }
  return {algorithm:'Ed25519',fingerprint,public_key:join(path,PUBLIC),encrypted_key:join(path,PRIVATE),fingerprint_file:join(path,FINGERPRINT),signature_owner:'Fox Architects',note:'Keep private vault and PIN separate; share only the public key and verified fingerprint.'};
 }catch(e){for(const f of written)await unlink(f).catch(()=>{});await rmdir(path).catch(()=>{});throw e;}
}
function parseManifest(bytes){
 let m;try{m=JSON.parse(bytes.toString('utf8'));}catch{throw Error('Invalid release manifest JSON.');}
 if(!m||typeof m!=='object'||Array.isArray(m)||m.project_signature!=='Fox Architects'||m.license!=='AGPL-3.0-or-later'||!Array.isArray(m.files)||m.files.length<1||m.files.length>250||typeof m.version!=='string'||!/^\d+\.\d+\.\d+$/.test(m.version))throw Error('Invalid Fox Architects release manifest.');
 return m;
}
export async function checkSignableManifest(path){
 const manifestPath=resolve(path),bytes=await boundedRead(manifestPath,{max:256000}),m=parseManifest(bytes),root=await realpath(dirname(manifestPath)),seen=new Set();
 if(await realpath(manifestPath)!==join(root,basename(manifestPath)))throw Error('Manifest must not traverse symlinks.');
 for(const e of m.files){if(!e||typeof e.path!=='string'||!/^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+$/.test(e.path)||e.path.split('/').some(v=>v==='.'||v==='..')||seen.has(e.path)||!isHex(e.sha256))throw Error('Invalid manifest entry.');
  seen.add(e.path);const p=resolve(root,e.path),actual=await realpath(p);if(!inTree(root,actual)||p!==actual||p===manifestPath)throw Error('Manifest entry outside release or symlinked.');
  if(hash(await boundedRead(p,{max:20*1024*1024}))!==e.sha256)throw Error('Release file integrity mismatch: '+e.path);
 }
 // By contract, author license, terms and integrity manifest must be part of the signed files.
 if(!seen.has('FOX-ARCHITECTS-EULA.md')||!seen.has('FOX-ARCHITECTS-RELEASE.json'))throw Error('Release must include terms and previous release manifest.');
 return {bytes,m,manifest_sha256:hash(bytes),checked_files:seen.size};
}
function signedBytes(bytes){return Buffer.concat([CONTEXT,bytes]);}
export async function signRelease({directory,pin,manifestPath,signaturePath}){
 const release=await checkSignableManifest(manifestPath),dir=await privateDir(directory),blob=await boundedRead(join(dir,PRIVATE),{max:2048,privateFile:true}),pub=await boundedRead(join(dir,PUBLIC),{max:1024});
 const pk=unseal(blob,pin);
 try{
  const key=createPrivateKey({key:pk,format:'der',type:'pkcs8'});if(key.asymmetricKeyType!=='ed25519')throw Error('Unsupported key type.');
  const actual=createPublicKey(key).export({format:'der',type:'spki'});if(actual.length!==pub.length||!timingSafeEqual(actual,pub))throw Error('Public key does not correspond to master key.');
  const signature=sign(null,signedBytes(release.bytes),key);if(signature.length!==64||!verify(null,signedBytes(release.bytes),createPublicKey(key),signature))throw Error('Signature self-check failed.');
  const destination=resolve(signaturePath??join(dir,'fox-release-'+release.m.version+'.sig'));if(destination===resolve(manifestPath)||destination===join(dir,PRIVATE))throw Error('Invalid signature output.');
  await writeFile(destination,signature,{mode:0o644,flag:'wx'});
  return {decision:'SIGNED',version:release.m.version,algorithm:'Ed25519',manifest_sha256:release.manifest_sha256,public_fingerprint:hash(pub),signature_file:destination,signature_bytes:signature.length,checked_files:release.checked_files};
 }finally{pk.fill(0);}
}
export async function verifyRelease({publicKeyPath,expectedFingerprint,manifestPath,signaturePath}){
 if(!isHex(expectedFingerprint))throw Error('A separately trusted SHA-256 public-key fingerprint is required.');
 const release=await checkSignableManifest(manifestPath),pub=await boundedRead(resolve(publicKeyPath),{max:1024}),sig=await boundedRead(resolve(signaturePath),{max:64}),fingerprint=hash(pub);
 if(!timingSafeEqual(Buffer.from(fingerprint,'hex'),Buffer.from(expectedFingerprint,'hex')))throw Error('Public-key fingerprint mismatch.');
 const key=createPublicKey({key:pub,format:'der',type:'spki'});if(key.asymmetricKeyType!=='ed25519'||sig.length!==64||!verify(null,signedBytes(release.bytes),key,sig))throw Error('Release signature invalid.');
 return {decision:'PASS',version:release.m.version,algorithm:'Ed25519',manifest_sha256:release.manifest_sha256,public_fingerprint:fingerprint,checked_files:release.checked_files,scope:'Signature validates these exact manifest bytes against the separately trusted public key; not proof of legal identity or qualification.'};
}

// Domain-separated encrypted credential store; never share with model tools.
export const protectCredentialBytes=(bytes,pin)=>seal(bytes,pin,VAULT_MAGIC);
export const openCredentialBytes=(blob,pin)=>unseal(blob,pin,VAULT_MAGIC,512000);
const MEMORY_MAGIC=Buffer.from('FOXMEM01','ascii');
export const protectMemoryBytes=(bytes,pin)=>seal(bytes,pin,MEMORY_MAGIC);
export const openMemoryBytes=(blob,pin)=>unseal(blob,pin,MEMORY_MAGIC,4096);
export {privateDir as ownerKeyDirectory,boundedRead as readOwnerFile,disallowShared as assertOwnerPrivateLocation};
export async function proveMasterIdentity(directory,pin,expectedFingerprint=null){
 const dir=await privateDir(directory),blob=await boundedRead(join(dir,PRIVATE),{max:2048,privateFile:true}),pub=await boundedRead(join(dir,PUBLIC),{max:1024});
 const fingerprint=hash(pub);if(expectedFingerprint!==null&&(!isHex(expectedFingerprint)||!timingSafeEqual(Buffer.from(fingerprint,'hex'),Buffer.from(expectedFingerprint,'hex'))))throw Error('Owner identity fingerprint mismatch.');
 const pk=unseal(blob,pin);
 try{const key=createPrivateKey({key:pk,format:'der',type:'pkcs8'}),actual=createPublicKey(key).export({format:'der',type:'spki'});
  if(key.asymmetricKeyType!=='ed25519'||actual.length!==pub.length||!timingSafeEqual(actual,pub))throw Error('Owner key mismatch.');
  const challenge=Buffer.concat([Buffer.from('FOX-KEYMASTER:OWNER:V1\0'),randomBytes(32)]);
  const signature=sign(null,challenge,key);if(!verify(null,challenge,createPublicKey(key),signature))throw Error('Owner proof failed.');
  return {fingerprint,directory:dir};
 }finally{pk.fill(0);}
}

// Dedicated context for system-checkpoint identity signatures; never sign via MCP.
const CHECKPOINT_CONTEXT=Buffer.from('FOX-ARCHITECTS:CHECKPOINT:V1\0');
function checkpointBytes(entry){
 const {hash:claimed,...payload}=entry??{};if(!isHex(claimed)||hash(Buffer.from(JSON.stringify(payload)))!==claimed)throw Error('Invalid checkpoint integrity.');
 return Buffer.concat([CHECKPOINT_CONTEXT,Buffer.from(JSON.stringify(entry))]);
}
export async function signCheckpoint({directory,pin,entry}){
 const dir=await privateDir(directory),pub=await boundedRead(join(dir,PUBLIC),{max:1024}),pk=unseal(await boundedRead(join(dir,PRIVATE),{max:2048,privateFile:true}),pin);
 try{const key=createPrivateKey({key:pk,format:'der',type:'pkcs8'}),actual=createPublicKey(key).export({format:'der',type:'spki'});
  if(key.asymmetricKeyType!=='ed25519'||actual.length!==pub.length||!timingSafeEqual(actual,pub))throw Error('Owner key mismatch.');
  const bytes=checkpointBytes(entry),signature=sign(null,bytes,key);if(!verify(null,bytes,createPublicKey(key),signature))throw Error('Checkpoint signing check failed.');
  return {checkpoint_hash:entry.hash,algorithm:'Ed25519',fingerprint:hash(pub),signature_base64:signature.toString('base64'),signed_at:new Date().toISOString(),scope:'Local owner identity signature over exact checkpoint bytes; signed_at is local metadata, not trusted timestamp.'};}
 finally{pk.fill(0);}
}
export async function verifyCheckpointSignature({entry,record,publicKeyPath,expectedFingerprint}){
 const pub=await boundedRead(resolve(publicKeyPath),{max:1024});if(!isHex(expectedFingerprint)||hash(pub)!==expectedFingerprint||record.fingerprint!==expectedFingerprint||record.checkpoint_hash!==entry.hash||record.algorithm!=='Ed25519')throw Error('Checkpoint identity mismatch.');
 const sig=Buffer.from(record.signature_base64,'base64'),key=createPublicKey({key:pub,format:'der',type:'spki'});
 if(key.asymmetricKeyType!=='ed25519'||sig.length!==64||!verify(null,checkpointBytes(entry),key,sig))throw Error('Checkpoint signature invalid.');return {decision:'PASS',checkpoint_hash:entry.hash,fingerprint:expectedFingerprint};
}
