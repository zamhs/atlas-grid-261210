// Produce bounded, deterministic local observation traces with a five-piece opponent.
// These are local test inputs, not ranked games, and not published as raw traces.
import fs from 'node:fs';
import {runMatch,makeHouseBot,urbanFamilyFor} from '../../arena-sim.mjs';
const rules=JSON.parse(fs.readFileSync(new URL('../round4/rules-s3.0.1.json',import.meta.url))).rules;
const source=fs.readFileSync(new URL('./v7-fast.js',import.meta.url),'utf8');
const make=new Function('globalThis',source+'\nreturn globalThis.controller;');
const families=['nature','city','bridge'],seeds={};
for(let i=95000;Object.keys(seeds).length<3;i++){const s=(Math.imul(i,2654435761)^0x7f4a7c15)>>>0,f=urbanFamilyFor(s,rules.urban.families);seeds[f]??=s;}
const fd=fs.openSync(new URL('./quickjs-fixtures.jsonl',import.meta.url),'w');
const put=x=>fs.writeSync(fd,JSON.stringify(x)+'\n');
try{for(const family of families)for(const side of [0,1]){
 const seed=seeds[family],c=make({}),other=makeHouseBot({style:'holder',seed:7});
 other.draft=()=>['apc','apc','scout','scout','scout'];
 const wrapped={draft:h=>c.draft(h),hello(h){put({kind:'hello',family,seed,side,h});c.hello(h);},tick(o){const order=c.tick(o);put({kind:'tick',o,order});return order;}};
 runMatch(seed,...(side===0?[wrapped,other]:[other,wrapped]),{rules,maxTicks:1200});
}}finally{fs.closeSync(fd);}
