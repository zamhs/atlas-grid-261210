// Balanced benchmark with the server's exact published rules and fresh seeds.
import fs from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {runMatch,makeHouseBot,urbanFamilyFor} from '../../arena-sim.mjs';
const rules=JSON.parse(fs.readFileSync(new URL('./rules-s3.0.1.json',import.meta.url))).rules;
const [candidate,rawCount='1',rawOffset='16000']=process.argv.slice(2);
const count=Number(rawCount),offset=Number(rawOffset);
if(!candidate||!Number.isSafeInteger(count)||count<1||count>20||!Number.isSafeInteger(offset))throw Error('Usage: candidate seeds-per-family offset');
const files=new Map();
function load(file){if(!files.has(file))files.set(file,fs.readFileSync(file,'utf8'));const context=createContext({});runInContext(files.get(file),context,{filename:file});const c=context.controller;if(!c?.tick)throw Error('Controller missing');return c;}
const families=['nature','city','bridge'];const seeds=Object.fromEntries(families.map(f=>[f,[]]));
for(let i=offset;families.some(f=>seeds[f].length<count);i++){const seed=(Math.imul(i,2654435761)^0x7f4a7c15)>>>0;const f=urbanFamilyFor(seed,rules.urban.families);if(seeds[f].length<count)seeds[f].push(seed);}
const foes=['brawler','holder','hunter','starter','v1'];
const result={candidate,rules:rules.version,seeds,byFamily:{},byOpponent:{},wins:0,losses:0,draws:0,games:0,records:[]};
function inc(o,k){o[k]=(o[k]||0)+1;}
for(const family of families){result.byFamily[family]={};for(const seed of seeds[family])for(const foe of foes){result.byOpponent[foe]??={};for(const side of [0,1]){
 const me=load(candidate),other=foe==='starter'?load('starter.js'):foe==='v1'?load('controller.js'):makeHouseBot({style:foe,seed:7});
 const {final}=runMatch(seed,...(side===0?[me,other]:[other,me]),{rules});
 const k=final.winner===side?'wins':final.winner===1-side?'losses':'draws';inc(result,k);inc(result.byFamily[family],k);inc(result.byOpponent[foe],k);result.games++;
 result.records.push({family,seed,foe,side,result:k,ticks:final.tick,reason:final.reason,score:final.score[side],opponentScore:final.score[1-side]});
}}console.error(family,JSON.stringify(result.byFamily[family]));}
console.log(JSON.stringify(result,null,2));
