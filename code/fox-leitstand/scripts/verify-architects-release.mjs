// SPDX-License-Identifier: AGPL-3.0-or-later
// Manifest integrity only. For an authenticated release use architects:key verify.
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {checkSignableManifest} from '../src/architects-signing.mjs';
const manifest=fileURLToPath(new URL('../FOX-ARCHITECTS-SIGNABLE.json',import.meta.url));
const p=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')),r=await checkSignableManifest(manifest);
if(r.m.version!==p.version||r.m.license!==p.license)throw Error('Release manifest metadata mismatch.');
console.log(JSON.stringify({decision:'PASS',version:p.version,checked_files:r.checked_files,manifest_sha256:r.manifest_sha256,license:p.license,project_signature:'Fox Architects',scope:'File integrity only. Run architects:key verify with a trusted public fingerprint to authenticate a detached signature.'}));
