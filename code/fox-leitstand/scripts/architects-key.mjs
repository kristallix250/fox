// SPDX-License-Identifier: AGPL-3.0-or-later
// Owner-only offline CLI; never accept unlock secrets from arguments, environment variables or chat.
import {homedir} from 'node:os';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createMasterKey,signRelease,verifyRelease} from '../src/architects-signing.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),defaultDir=join(homedir(),'.config','fox-architects'),manifest=join(root,'FOX-ARCHITECTS-SIGNABLE.json');
import {promptSecret} from './private-prompt.mjs';
function usage(){console.log('Usage: npm run architects:key -- init [private-dir]\n       npm run architects:key -- sign [private-dir] [manifest] [signature-output]\n       npm run architects:key -- verify <public-key.der> <trusted-sha256-fingerprint> <signature-file> [manifest]\nThe unlock PIN/passphrase is requested privately in the terminal.');}
const [command,...args]=process.argv.slice(2);
try{
 if(!command||command==='--help'){usage();}
 else if(command==='init'&&args.length<=1){const pin=await promptSecret('Private unlock code (16+ random digits or 20+ character passphrase): '),again=await promptSecret('Confirm: ');if(pin!==again)throw Error('Unlock codes do not match.');console.log(JSON.stringify(await createMasterKey(args[0]??defaultDir,pin),null,2));}
 else if(command==='sign'&&args.length<=3){const pin=await promptSecret('Private unlock code: ');console.log(JSON.stringify(await signRelease({directory:args[0]??defaultDir,pin,manifestPath:args[1]??manifest,signaturePath:args[2]}),null,2));}
 else if(command==='verify'&&args.length>=3&&args.length<=4){console.log(JSON.stringify(await verifyRelease({publicKeyPath:args[0],expectedFingerprint:args[1],signaturePath:args[2],manifestPath:args[3]??manifest}),null,2));}
 else {usage();process.exitCode=2;}
}catch(e){console.error(e.message);process.exitCode=1;}
