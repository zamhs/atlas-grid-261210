// Compare two completed game-simulator evaluations on identical inputs.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [basePath,candidatePath]=process.argv.slice(2);
assert(basePath&&candidatePath,'Usage: node compare-paired.mjs baseline.json candidate.json');
const base=JSON.parse(fs.readFileSync(basePath)),candidate=JSON.parse(fs.readFileSync(candidatePath));
assert.equal(base.rules,candidate.rules,'different rules');
const key=r=>`${r.family}:${r.seed}:${r.foe}:${r.side}`;
const indexed=new Map(base.records.map(r=>[key(r),r]));
assert.equal(indexed.size,base.records.length,'duplicate baseline cases');
assert.equal(candidate.records.length,indexed.size,'different case counts');
assert.equal(new Set(candidate.records.map(key)).size,indexed.size,'duplicate candidate cases');
const val=r=>({wins:1,draws:.5,losses:0})[r.result];
const summary={games:indexed.size,improved:0,worse:0,unchanged:0,baselinePoints:0,candidatePoints:0,byFamily:{},byOpponent:{},aheadElimination:{baseline:0,candidate:0},health:{baseline:{calls:0,exceptions:0,nullOrders:0,over2ms:0},candidate:{calls:0,exceptions:0,nullOrders:0,over2ms:0}},weightedScoreRate:null};
for(const c of candidate.records){const b=indexed.get(key(c));assert(b,`Missing baseline case ${key(c)}`);const x=val(b),y=val(c);assert(Number.isFinite(x)&&Number.isFinite(y));const delta=y-x;summary[delta>0?'improved':delta<0?'worse':'unchanged']++;summary.baselinePoints+=x;summary.candidatePoints+=y;
 for(const [group,name] of [[summary.byFamily,c.family],[summary.byOpponent,c.foe]]){const s=group[name]??={games:0,baseline:0,candidate:0};s.games++;s.baseline+=x;s.candidate+=y;}
 for(const [label,r] of [['baseline',b],['candidate',c]]){if(r.result==='losses'&&r.reason==='eliminated'&&r.score>r.opponentScore)summary.aheadElimination[label]++;for(const metric of ['calls','exceptions','nullOrders','over2ms'])summary.health[label][metric]+=r[metric]??0;}
}
const f=summary.byFamily;const weights={nature:.7,city:.2,bridge:.1};
if(Object.keys(weights).every(k=>f[k]?.games)){summary.weightedScoreRate=Object.fromEntries(['baseline','candidate'].map(label=>[label,Object.keys(weights).reduce((s,k)=>s+weights[k]*f[k][label]/f[k].games,0)]));}
console.log(JSON.stringify(summary,null,2));
