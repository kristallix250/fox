// SPDX-License-Identifier: AGPL-3.0-or-later
import {openIpc} from './ipc-client.mjs';
import {readFile} from 'node:fs/promises';
const w=openIpc('bank',{timeout:10000});
try{
 const [command,file]=process.argv.slice(2);
 if(!command||command==='--list'){console.log(JSON.stringify(await w.call('fox_command_catalog',{}),null,2));}
 else{let text=command;if(file){const data=await readFile(file);if(data.length>23000)throw Error('Input exceeds limit.');text+=' '+JSON.stringify(JSON.parse(data));}const r=await w.call('fox_command_run',{command:text});console.log(JSON.stringify(r,null,2));if(r.decision==='FAIL')process.exitCode=1;}
}catch(e){console.error(e.message);process.exitCode=1;}finally{w.close();}
