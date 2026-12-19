// SPDX-License-Identifier: AGPL-3.0-or-later
export function promptSecret(label,max=128){
 return new Promise((ok,fail)=>{
  const input=process.stdin,output=process.stderr;if(!input.isTTY||!output.isTTY){fail(Error('An interactive private terminal is required (no PIN through pipes or arguments).'));return;}
  const wasRaw=input.isRaw;let chars=[],finished=false;
  const cleanup=()=>{if(finished)return;finished=true;input.off('data',onData);process.off('SIGTERM',cancel);input.setRawMode(Boolean(wasRaw));input.pause();output.write('\n');};
  const cancel=()=>{chars.fill(0);cleanup();fail(Error('Cancelled.'));};
  const finish=()=>{const result=Buffer.from(chars).toString('ascii');chars.fill(0);cleanup();ok(result);};
  function onData(chunk){for(const x of chunk){if(x===3||x===4){cancel();return;}if(x===13||x===10){finish();return;}if(x===8||x===127){chars.pop();continue;}if(x>=32&&x<=126&&chars.length<max)chars.push(x);}}
  output.write(label);input.setRawMode(true);input.resume();input.on('data',onData);process.once('SIGTERM',cancel);
 });
}
