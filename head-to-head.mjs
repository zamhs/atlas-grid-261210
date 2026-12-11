// Local comparison against the platform's original starter, on identical seeds and both sides.
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {runMatch,RULES_S3} from './arena-sim.mjs';
const count=Number(process.argv[2]||10);
if(!Number.isSafeInteger(count)||count<1||count>100)throw new Error('Specify 1–100 seeds');
function load(file){const ctx=createContext({});runInContext(readFileSync(file,'utf8'),ctx,{filename:file});if(!ctx.controller?.tick)throw new Error('Invalid controller: '+file);return ctx.controller;}
const result={wins:0,losses:0,draws:0,setsWon:0,setsLost:0,setsDrawn:0,results:[]};
for(let i=1;i<=count;i++){
  // Different seed family from the SDK harness's sequential multiplicative seed sequence.
  const seed=(Math.imul(i+100,2246822519)^3266489917)>>>0;let points=0;
  for(const side of [0,1]){
    const me=load('./controller.js'),starter=load('./starter.js');
    const players=side===0?[me,starter]:[starter,me];
    const {final}=runMatch(seed,...players,{rules:RULES_S3});
    const w=final.winner;
    if(w===side){result.wins++;points++;}else if(w===1-side){result.losses++;}else{result.draws++;points+=.5;}
    result.results.push({seed,side,winner:w,reason:final.reason,score:final.score});
  }
  if(points>1)result.setsWon++;else if(points<1)result.setsLost++;else result.setsDrawn++;
  console.error('seed',seed,'points',points);
}
console.log(JSON.stringify(result,null,2));
