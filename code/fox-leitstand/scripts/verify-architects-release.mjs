// SPDX-License-Identifier: AGPL-3.0-or-later
// Integrity check, not a private-key digital signature.
import {readFile,lstat,realpath} from 'node:fs/promises';
import {resolve,dirname,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const manifest=JSON.parse(await readFile(resolve(root,'FOX-ARCHITECTS-RELEASE.json'),'utf8'));
const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
if(manifest.version!==pkg.version||manifest.license!==pkg.license||manifest.project_signature!=='Fox Architects'||manifest.signature_type!=='project attribution; SHA-256 integrity only; not a digital signature'||!Array.isArray(manifest.files)||!manifest.files.length||manifest.files.length>100)throw Error('Release manifest metadata mismatch.');
const seen=new Set();let n=0;
for(const entry of manifest.files){
 if(typeof entry.path!=='string'||!/^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+$/.test(entry.path)||entry.path.split('/').some(part=>part==='.'||part==='..')||seen.has(entry.path)||!/^[a-f0-9]{64}$/.test(entry.sha256))throw Error('Invalid manifest entry.');
 seen.add(entry.path);const path=resolve(root,entry.path),stat=await lstat(path),real=await realpath(path),rel=relative(root,real);
 if(!stat.isFile()||stat.isSymbolicLink()||rel.startsWith('..')||isAbsolute(rel))throw Error('Manifest file outside release: '+entry.path);
 const actual=createHash('sha256').update(await readFile(path)).digest('hex');
 if(actual!==entry.sha256)throw Error('Integrity mismatch: '+entry.path);n++;
}
console.log(JSON.stringify({decision:'PASS',version:pkg.version,checked_files:n,license:pkg.license,project_signature:manifest.project_signature,scope:'Recorded file integrity only, not a cryptographic identity signature.'}));
