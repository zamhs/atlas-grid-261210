// Original controller for the battle.training game simulator (Season 3).
// No network, external state or non-public information.
const FP=65536, TURN=4096;
let map,rules,side,fields,objectives,assignments,stuck;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const angle=(x,y)=>Math.round(Math.atan2(y,x)*TURN/(2*Math.PI))&4095;
const diff=(a,b)=>((a-b+2048)&4095)-2048;
const idx=(x,y)=>y*map.width+x;
const valid=(x,y)=>x>=0&&y>=0&&x<map.width&&y<map.height&&(rules.terrainSpeed[map.terrain[idx(x,y)]]||0)>0;
function clear(x,y,r){
  return valid(Math.floor(x),Math.floor(y))&&valid(Math.floor(x-r),Math.floor(y))&&valid(Math.floor(x+r),Math.floor(y))&&valid(Math.floor(x),Math.floor(y-r))&&valid(Math.floor(x),Math.floor(y+r));
}
// Multi-source flow field from every navigable cell in the capture area.
function weightedField(o){
  const w=map.width,h=map.height,n=w*h,d=new Int32Array(n),buckets=[];d.fill(-1);
  const push=(i,c)=>{if(!buckets[c])buckets[c]=[];buckets[c].push(i);};
  const x0=o.x/FP,y0=o.y/FP,r=Math.max(.5,o.radius/FP-1.2);
  for(let y=Math.max(0,Math.floor(y0-r));y<Math.min(h,Math.ceil(y0+r));y++)for(let x=Math.max(0,Math.floor(x0-r));x<Math.min(w,Math.ceil(x0+r));x++)if(valid(x,y)&&Math.hypot(x+.5-x0,y+.5-y0)<=r){const i=idx(x,y);d[i]=0;push(i,0);}
  if(!buckets.length&&valid(Math.floor(x0),Math.floor(y0))){const i=idx(Math.floor(x0),Math.floor(y0));d[i]=0;push(i,0);}
  const offsets=[[1,0],[-1,0],[0,1],[0,-1]];
  for(let c=0;c<buckets.length;c++){const q=buckets[c];if(!q)continue;while(q.length){const i=q.pop();if(d[i]!==c)continue;const x=i%w,y=(i/w)|0;const step=Math.max(1,Math.round(4*FP/rules.terrainSpeed[map.terrain[i]]));for(const [dx,dy] of offsets){const xx=x+dx,yy=y+dy;if(!valid(xx,yy))continue;const j=idx(xx,yy),nc=c+step;if(d[j]<0||nc<d[j]){d[j]=nc;push(j,nc);}}}}
  return d;
}
function uniformField(o){
  const w=map.width,h=map.height,n=w*h,d=new Int32Array(n),q=new Int32Array(n);d.fill(-1);
  let head=0,tail=0;const x0=o.x/FP,y0=o.y/FP,r=Math.max(0.5,o.radius/FP-1.2);
  for(let y=Math.max(0,Math.floor(y0-r));y<Math.min(h,Math.ceil(y0+r));y++)for(let x=Math.max(0,Math.floor(x0-r));x<Math.min(w,Math.ceil(x0+r));x++){
    if(valid(x,y)&&Math.hypot(x+.5-x0,y+.5-y0)<=r){let i=idx(x,y);d[i]=0;q[tail++]=i;}
  }
  if(!tail&&valid(Math.floor(x0),Math.floor(y0))){let i=idx(Math.floor(x0),Math.floor(y0));d[i]=0;q[tail++]=i;}
  while(head<tail){const i=q[head++],x=i%w,y=(i/w)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(!valid(xx,yy))continue;const j=idx(xx,yy);if(d[j]!==-1)continue;d[j]=d[i]+1;q[tail++]=j;}}
  return d;
}
let fieldScale=1;
function field(o){return fieldScale===4?weightedField(o):uniformField(o);}
function route(u,k){
  const o=objectives[k],f=fields[k],x=u.x/FP,y=u.y/FP,ix=Math.floor(x),iy=Math.floor(y),r=Math.min(.8,(rules.units[u.kind].radius||FP)/FP*.7);
  if(dist(u,o)<o.radius-FP*.5)return null;
  const here=f[idx(ix,iy)];let best=null,score=Infinity;
  // Look ahead only through navigable cells, favor progress and avoid sharp turns.
  for(let j=0;j<16;j++){const a=j*TURN/16,rad=a*Math.PI*2/TURN,dx=Math.cos(rad),dy=Math.sin(rad);let ok=true,v=here;
    for(const l of [.65,1.3,2.0]){const xx=x+dx*l,yy=y+dy*l;if(!clear(xx,yy,r)){ok=false;break;}v=f[idx(Math.floor(xx),Math.floor(yy))];}
    if(!ok||v<0)continue;const s=v/fieldScale+Math.abs(diff(a,u.heading))/900;if(s<score){score=s;best=a;}}
  if(best===null){for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){if(!valid(ix+dx,iy+dy))continue;const v=f[idx(ix+dx,iy+dy)];if(v>=0&&v/fieldScale<score){score=v/fieldScale;best=angle(ix+dx+.5-x,iy+dy+.5-y);}}}
  return best===null?angle(o.x-u.x,o.y-u.y):best;
}
function allocate(units){
  const counts=objectives.map(()=>0), result={};
  const order=units.filter(u=>u.alive).sort((a,b)=> (a.kind==='apc'?-1:0)-(b.kind==='apc'?-1:0));
  for(const u of order){let best=-1,score=-Infinity;const i=idx(Math.floor(u.x/FP),Math.floor(u.y/FP));for(let k=0;k<objectives.length;k++){const d=fields[k][i];if(d<0)continue;const o=objectives[k],s=(o.weight*(u.kind==='apc'?1.3:1))/(1+counts[k]*1.35)-d*.026/fieldScale;if(s>score){score=s;best=k;}}if(best<0)best=0;result[u.id]=best;counts[best]++;}return result;
}
function targetFor(u,obs,spec){let best=null,score=-Infinity;for(const c of obs.contacts){if(c.kind==='drone'&&!spec.gun.antiAir)continue;const d=dist(u,c);if(d>spec.gun.maxRange*1.15)continue;let s=3*(1-c.hpFrac/FP)-d/spec.gun.maxRange+(c.kind==='apc'?1.5:0)+(c.kind==='mbt'?1:0);if(s>score){score=s;best=c;}}return best;}
function friendlyLane(u,t,units){const dx=t.x-u.x,dy=t.y-u.y,l2=dx*dx+dy*dy;for(const f of units){if(!f.alive||f.id===u.id||f.kind==='drone')continue;const p=((f.x-u.x)*dx+(f.y-u.y)*dy)/Math.max(l2,1);if(p>0&&p<1&&Math.hypot(f.x-u.x-p*dx,f.y-u.y-p*dy)<(rules.units[f.kind].radius||FP)+FP*.25)return false;}return true;}
globalThis.controller={
  draft(h){const a=['apc','apc','mbt','scout'];return a.every(k=>h.draft.roster.includes(k))&&a.reduce((s,k)=>s+h.draft.costs[k],0)<=h.draft.budget?a:undefined;},
  hello(h){map=h.map;rules=h.rules;side=h.side;objectives=h.objectives;fieldScale=(map.family==='city'||map.family==='bridge')?4:1;fields=objectives.map(field);assignments=allocate(h.units);stuck={};},
  tick(o){const units=[];if(o.tick%240===0)assignments=allocate(o.units);for(const u of o.units){if(!u.alive)continue;const spec=rules.units[u.kind],order={id:u.id},k=assignments[u.id]??0,goal=objectives[k],t=targetFor(u,o,spec);let want=route(u,k);let shoot=false;
      if(t){const d=dist(u,t),aim=angle(t.x-u.x,t.y-u.y);order.aimAt=[t.x,t.y];const tolerance=spec.gun.aimTolerance||80;
        shoot=u.reload===0&&u.ammo!==0&&d<=spec.gun.maxRange&&d>=spec.gun.minRange&&Math.abs(diff(aim,u.turret))<=tolerance&&friendlyLane(u,t,o.units);
        if(shoot)order.fire=[t.x,t.y];
        if(want===null||u.kind==='mbt'&&d<spec.gun.maxRange*.65&&u.reload<12)want=aim;
      }
      const hold=dist(u,goal)<goal.radius-FP*.5;
      if(o.canMove&&want!==null){const delta=diff(want,u.heading);order.steer=Math.round(clamp(delta/spec.turnRate,-1,1)*FP);order.throttle=hold||shoot?0:Math.abs(delta)>500?0:Math.abs(delta)>200?Math.round(FP*.35):FP;
        stuck[u.id]=u.blocked?(stuck[u.id]||0)+1:Math.max(0,(stuck[u.id]||0)-1);if(stuck[u.id]>10&&!hold){order.throttle=-FP;order.steer=(u.id%2?1:-1)*FP;if(stuck[u.id]>30)stuck[u.id]=0;}}
      units.push(order);
    }return {units};}
};
