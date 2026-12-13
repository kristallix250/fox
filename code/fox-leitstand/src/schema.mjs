// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
export class Invalid extends Error {}
export const stop=message=>{throw new Invalid(message)};
export const str=(max=160,extra={})=>({type:"string",minLength:1,maxLength:max,...extra});
export const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
export const number=(minimum,maximum)=>({type:"number",minimum,maximum});
export const choice=(...values)=>({type:"string",enum:values});
export const arr=(items,minItems,maxItems)=>({type:"array",items,minItems,maxItems});
export const obj=(properties,required=Object.keys(properties))=>({type:"object",properties,required,additionalProperties:false});
export function check(s,v,p="Eingabe",depth=0){
  if(depth>10)stop("Eingabe zu tief verschachtelt.");
  if(s.type==="object"){
    if(v===null||typeof v!=="object"||Array.isArray(v))stop(p+": Objekt erwartet.");
    for(const k of Object.keys(v)){
      if(!Object.hasOwn(s.properties,k))stop(p+": unbekanntes Feld.");
      check(s.properties[k],v[k],p+"."+k,depth+1);
    }
    for(const k of s.required)if(!Object.hasOwn(v,k))stop(p+"."+k+": Pflichtfeld.");
  }else if(s.type==="array"){
    if(!Array.isArray(v)||v.length<s.minItems||v.length>s.maxItems)stop(p+": ungültige Listenlänge.");
    for(let i=0;i<v.length;i++)check(s.prefixItems?.[i]??s.items,v[i],p+"["+i+"]",depth+1);
  }else if(s.type==="string"){
    if(typeof v!=="string"||(!s.enum&&(!v.trim()||[...v].length<(s.minLength??0)||[...v].length>(s.maxLength??Infinity)))||/\p{Cc}/u.test(v))stop(p+": ungültiger Text.");
    if(s.enum&&!s.enum.includes(v))stop(p+": Option nicht zugelassen.");
    if(s.pattern&&!new RegExp(s.pattern,"u").test(v))stop(p+": Textformat nicht zugelassen.");
  }else if(s.type==="boolean"){
    if(typeof v!=="boolean")stop(p+": boolescher Wert erwartet.");
  }else if(s.type==="integer"||s.type==="number"){
    if(typeof v!=="number"||!Number.isFinite(v)||(s.type==="integer"&&!Number.isSafeInteger(v))||v<s.minimum||v>s.maximum)stop(p+": Zahl außerhalb des erlaubten Bereichs.");
  }else throw Error("Interner Schemafehler.");
  return v;
}
