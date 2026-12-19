// SPDX-License-Identifier: AGPL-3.0-or-later
// Bounded local command routing and Termux-compatible language adapters. No arbitrary shell evaluation.
import {spawn} from 'node:child_process';
import {mkdir,writeFile,readFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
const demoArgs=Object.freeze({javascript:['node',[]],python:['python3',['-I','-S']],perl:['perl',[]],bash:['bash',['--noprofile','--norc']],ruby:['ruby',['--disable-gems']],php:['php',['-n']],lua:['lua',['-E']],deno:['deno',['run','--no-prompt']]});
const languages=Object.freeze({
 javascript:['node',['--version'],'main.mjs','console.log("FOX Architects");\n'],
 typescript:['tsc',['--version'],'main.ts','const message: string = "FOX Architects";\nconsole.log(message);\n'],
 python:['python3',['--version'],'main.py','print("FOX Architects")\n'],
 c:['clang',['--version'],'main.c','#include <stdio.h>\nint main(void){puts("FOX Architects");return 0;}\n'],
 cpp:['clang++',['--version'],'main.cpp','#include <iostream>\nint main(){std::cout << "FOX Architects\\n";}\n'],
 rust:['rustc',['--version'],'main.rs','fn main(){println!("FOX Architects");}\n'],
 go:['go',['version'],'main.go','package main\nimport "fmt"\nfunc main(){fmt.Println("FOX Architects")}\n'],
 java:['javac',['-version'],'Main.java','public class Main {public static void main(String[] args){System.out.println("FOX Architects");}}\n'],
 kotlin:['kotlinc',['-version'],'Main.kt','fun main(){println("FOX Architects")}\n'],
 csharp:['dotnet',['--version'],'Program.cs','System.Console.WriteLine("FOX Architects");\n'],
 ruby:['ruby',['--version'],'main.rb','puts "FOX Architects"\n'],
 php:['php',['--version'],'main.php','<?php echo "FOX Architects\\n";\n'],
 perl:['perl',['-v'],'main.pl','print "FOX Architects\\n";\n'],
 lua:['lua',['-v'],'main.lua','print("FOX Architects")\n'],
 swift:['swift',['--version'],'main.swift','print("FOX Architects")\n'],
 dart:['dart',['--version'],'main.dart','void main(){print("FOX Architects");}\n'],
 zig:['zig',['version'],'main.zig','const std = @import("std");\npub fn main() void {std.debug.print("FOX Architects\\n", .{});}\n'],
 haskell:['ghc',['--version'],'Main.hs','main :: IO ()\nmain = putStrLn "FOX Architects"\n'],
 r:['Rscript',['--version'],'main.R','cat("FOX Architects\\n")\n'],
 bash:['bash',['--version'],'main.sh','#!/usr/bin/env bash\nprintf "%s\\n" "FOX Architects"\n'],
 elixir:['elixir',['--version'],'main.exs','IO.puts("FOX Architects")\n'],
 julia:['julia',['--version'],'main.jl','println("FOX Architects")\n'],
 deno:['deno',['--version'],'main.ts','console.log("FOX Architects");\n'],
 nim:['nim',['--version'],'main.nim','echo "FOX Architects"\n']
});
export function terminalAdapters(){return Object.entries(languages).map(([language,[command,args,file]])=>({language,command,version_args:args,scaffold_file:file,installation:'owner-managed; availability checked locally',arbitrary_code_execution:false,builtin_demo_supported:Object.hasOwn(demoArgs,language)}));}
export function probeLanguage(language,{timeout=3000}={}){
 const a=languages[language];if(!Object.hasOwn(languages,language)||!Number.isSafeInteger(timeout)||timeout<1000||timeout>10000)throw Error('Unknown language or invalid probe budget.');
 return new Promise(ok=>{const [command,args]=a,started=performance.now(),env={PATH:process.env.PATH??'',LANG:'C',LC_ALL:'C'},child=spawn(command,args,{shell:false,env,stdio:['ignore','pipe','pipe']});let done=false,bytes=0,chunks=[];
  const finish=(status,code=null)=>{if(done)return;done=true;clearTimeout(timer);const version=Buffer.concat(chunks).toString('utf8').replace(/[\x00-\x1f\x7f]+/g,' ').slice(0,180);ok({language,command,status,code,version:status==='AVAILABLE'?version:null,elapsed_ms:Math.round((performance.now()-started)*1000)/1000,scope:'Fixed version probe, not arbitrary source execution.'});};
  const timer=setTimeout(()=>{child.kill('SIGKILL');finish('TIMEOUT');},timeout);
  const collect=b=>{bytes+=b.length;if(bytes>8192){child.kill('SIGKILL');finish('OUTPUT_LIMIT');}else chunks.push(b);};
  child.stdout.on('data',collect);child.stderr.on('data',collect);child.on('error',()=>finish('UNAVAILABLE'));child.on('close',(code)=>finish(code===0?'AVAILABLE':'FAILED',code));
 });
}
export async function scaffoldLanguage(language,directory){if(!Object.hasOwn(languages,language))throw Error('Unknown adapter.');const [, ,file,source]=languages[language],dir=resolve(directory);await mkdir(dir,{recursive:false,mode:0o700});await writeFile(join(dir,file),source,{mode:0o600,flag:'wx'});return {language,file:join(dir,file),created:true,execution:'not run; use separately authorized runtime or sandbox'};}

export async function runBuiltinDemo(language){
 if(!Object.hasOwn(demoArgs,language))throw Error('No safe built-in execution adapter for this language; use scaffold and separately approved runtime.');
 const [command,args]=demoArgs[language],file=languages[language][2],source=languages[language][3],dir=await mkdtemp(join(tmpdir(),'fox-known-demo-'));
 try{await writeFile(join(dir,file),source,{mode:0o600,flag:'wx'});
  return await new Promise(ok=>{const start=performance.now(),env={PATH:process.env.PATH??'',HOME:dir,LANG:'C',LC_ALL:'C'},child=spawn(command,[...args,join(dir,file)],{cwd:dir,shell:false,env,stdio:['ignore','pipe','pipe']});let done=false,out=[],size=0;
   const finish=(status,code=null)=>{if(done)return;done=true;clearTimeout(timer);const output=Buffer.concat(out).toString('utf8').trim();ok({language,status:status==='EXIT'&&code===0&&output==='FOX Architects'?'PASS':status==='EXIT'?'FAIL':status,code,output:status==='EXIT'?output.slice(0,200):null,elapsed_ms:Math.round((performance.now()-start)*1000)/1000,scope:'Only fixed original built-in source; not an arbitrary-code sandbox.'});};
   const timer=setTimeout(()=>{child.kill('SIGKILL');finish('TIMEOUT');},5000),collect=b=>{size+=b.length;if(size>4096){child.kill('SIGKILL');finish('OUTPUT_LIMIT');}else out.push(b);};
   child.stdout.on('data',collect);child.stderr.on('data',collect);child.on('error',()=>finish('UNAVAILABLE'));child.on('close',code=>finish('EXIT',code));
  });
 }finally{await rm(dir,{recursive:true,force:true});}
}
