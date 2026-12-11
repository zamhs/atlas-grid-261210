// Fresh paired local cases; record actual controller inputs/outputs for native VM replay.
import fs from 'node:fs';
import {runMatch,makeHouseBot,urbanFamilyFor} from '../../arena-sim.mjs';
const rules=JSON.parse(fs.readFileSync(new URL('../round4/rules-s3.0.1.json',import.meta.url))).rules;
const load=p=>new Function('globalThis',fs.readFileSync(p,'utf8')+'\nreturn globalThis.controller;');
const original=load('controller.js'),fast=load('experiments/round13/v8-lead-gated.js');
const families=['nature','city','bridge'],seeds={};
for(let i=103000;Object.keys(seeds).length<3;i++){const s=(Math.imul(i,2654435761)^0x7f4a7c15)>>>0;seeds[urbanFamilyFor(s,rules.urban.families)]??=s;}
const fd=fs.openSync(new URL('./development-fixtures.jsonl',import.meta.url),'w'),put=x=>fs.writeSync(fd,JSON.stringify(x)+'\n');
const records=[];let maxContacts=0,maxUnits=0,recordedTicks=0;
function opponent(name){if(name==='v1')return original({});const c=makeHouseBot({style:name==='five-piece-holder'?'holder':name,seed:19});if(name==='five-piece-holder')c.draft=()=>['apc','apc','scout','scout','scout'];return c;}
try{for(const family of families)for(const foe of ['hunter','v1','five-piece-holder'])for(const side of [0,1])for(const variant of ['baseline','fast']){
 const seed=seeds[family],c=(variant==='fast'?fast:original)({}),other=opponent(foe);const record=variant==='fast';
 const wrapped={draft(h){const order=c.draft(h);if(record)put({kind:'draft',input:h,expected:order});return order;},hello(h){if(record)put({kind:'hello',input:h});c.hello(h);},tick(o){const order=c.tick(o);if(record){maxContacts=Math.max(maxContacts,o.contacts.length);maxUnits=Math.max(maxUnits,o.units.length);recordedTicks++;put({kind:'tick',input:o,expected:order});}return order;}};
 const {final}=runMatch(seed,...(side===0?[wrapped,other]:[other,wrapped]),{rules});
 records.push({family,seed,foe,side,variant,result:final.winner===side?'win':final.winner===1-side?'loss':'draw',reason:final.reason,ticks:final.tick,score:final.score[side],opponentScore:final.score[1-side]});
}}finally{fs.closeSync(fd);}
console.log(JSON.stringify({rules:rules.version,seeds,recordedTicks,maxContacts,maxUnits,records},null,2));
