// Local simulation only. Compare decisions on identical fresh observations.
// Measure both elapsed wall time and current-thread CPU; neither is QuickJS's interrupt counter.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {runMatch,makeHouseBot,urbanFamilyFor} from '../../arena-sim.mjs';
const rules=JSON.parse(fs.readFileSync(new URL('../round4/rules-s3.0.1.json',import.meta.url))).rules;
const [original='experiments/round10/v7-state-planner.js',optimized='experiments/round11/v7-fast.js',rawOffset='89000']=process.argv.slice(2);
const compile=p=>new Function('globalThis',fs.readFileSync(p,'utf8')+'\nreturn globalThis.controller;');
const aFactory=compile(original),bFactory=compile(optimized),v1=compile('controller.js'),starter=compile('starter.js');
const families=['nature','city','bridge'],seeds=Object.fromEntries(families.map(f=>[f,[]]));
for(let i=Number(rawOffset);families.some(f=>seeds[f].length<2);i++){const seed=(Math.imul(i,2654435761)^0x7f4a7c15)>>>0,f=urbanFamilyFor(seed,rules.urban.families);if(seeds[f].length<2)seeds[f].push(seed);}
const rows=[],samples=Object.fromEntries(['original','optimized'].map(k=>[k,{tickWall:[],tickCpu:[],helloWall:[],helloCpu:[],worst:[]}]));
let compared=0,mismatches=0,firstMismatch=null,maxUnits=0,maxContacts=0,errors=0;
function measure(label,part,fn,meta){const x=samples[label],c=process.threadCpuUsage(),w=performance.now();let value;try{value=fn();}catch(e){errors++;throw e;}finally{const wall=performance.now()-w,cpu=process.threadCpuUsage(c);const cpuMs=(cpu.user+cpu.system)/1000;x[part+'Wall'].push(wall);x[part+'Cpu'].push(cpuMs);if(part==='tick'&&(x.worst.length<5||wall>x.worst.at(-1).wall)){x.worst.push({...meta,wall,cpuMs});x.worst.sort((a,b)=>b.wall-a.wall);x.worst.length=Math.min(x.worst.length,5);}}return value;}
function eq(a,b,meta){compared++;if(JSON.stringify(a)!==JSON.stringify(b)){mismatches++;firstMismatch??=meta;}}
for(const family of families)for(const seed of seeds[family])for(const foe of ['holder','hunter','starter','v1'])for(const side of [0,1]){
 const a=aFactory({}),b=bFactory({}),other=foe==='v1'?v1({}):foe==='starter'?starter({}):makeHouseBot({style:foe,seed:7});
 const meta={family,seed,foe,side};
 const both={draft(h){const x=a.draft(h),y=b.draft(h);eq(x,y,{...meta,part:'draft'});return y;},hello(h){measure('original','hello',()=>a.hello(h),meta);measure('optimized','hello',()=>b.hello(h),meta);},tick(o){maxUnits=Math.max(maxUnits,o.units.length);maxContacts=Math.max(maxContacts,o.contacts.length);const m={...meta,tick:o.tick,units:o.units.length,contacts:o.contacts.length};let x,y;if(o.tick%2){y=measure('optimized','tick',()=>b.tick(o),m);x=measure('original','tick',()=>a.tick(o),m);}else{x=measure('original','tick',()=>a.tick(o),m);y=measure('optimized','tick',()=>b.tick(o),m);}eq(x,y,m);return y;}};
 const {final}=runMatch(seed,...(side===0?[both,other]:[other,both]),{rules});
 rows.push({...meta,result:final.winner===side?'win':final.winner===1-side?'loss':'draw',reason:final.reason,score:final.score[side],opponentScore:final.score[1-side],ticks:final.tick});
 if(mismatches||errors)throw Error('Controller decisions changed: '+JSON.stringify(firstMismatch));
}
function stats(xs){const a=Float64Array.from(xs).sort(),q=p=>a[Math.floor((a.length-1)*p)]??0;return {n:a.length,p50:q(.5),p95:q(.95),p99:q(.99),p999:q(.999),max:q(1),aboveNodeGuidance:xs.filter(x=>x>.8).length,above10ms:xs.filter(x=>x>10).length};}
const profiles=Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,{tickWall:stats(v.tickWall),tickCpu:stats(v.tickCpu),helloWall:stats(v.helloWall),helloCpu:stats(v.helloCpu),worst:v.worst}]));
const result={rules:rules.version,seeds,games:rows.length,compared,mismatches,errors,maxUnits,maxContacts,profiles,records:rows};
assert.equal(mismatches,0);assert.equal(errors,0);
console.log(JSON.stringify(result,null,2));
