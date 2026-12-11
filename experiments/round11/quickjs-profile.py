"""Local QuickJS compatibility and CPU time-limit probe, not hosted certification."""
import json
import pathlib
import time
import quickjs

HERE = pathlib.Path(__file__).resolve().parent
SOURCES = {'original': HERE.parent / 'round10' / 'v7-state-planner.js', 'optimized': HERE / 'v7-fast.js'}
def percentile(values, p):
    seq = sorted(values)
    return round(seq[int((len(seq)-1)*p)], 6) if seq else None
def stats(values):
    return {'n': len(values), 'p50': percentile(values,.5), 'p95': percentile(values,.95), 'p99': percentile(values,.99), 'p999': percentile(values,.999), 'max': percentile(values,1)}
results = {k: {'helloCpuMs': [], 'tickCpuMs': [], 'tickWallMs': [], 'timeouts': 0, 'errors': 0, 'nodeMismatches': 0} for k in SOURCES}
contexts = {}; fns = {}; cross = 0; compared = 0; max_contacts = 0; games = 0; active = {}
for line in (HERE/'quickjs-fixtures.jsonl').open():
    row=json.loads(line)
    if row['kind']=='hello':
        games += 1
        for label,path in SOURCES.items():
            ctx=quickjs.Context(); ctx.set_memory_limit(64*1024*1024); ctx.set_time_limit(1.0)
            ctx.eval(path.read_text()); ctx.eval('function load(s){controller.hello(JSON.parse(s));} function callTick(s){return JSON.stringify(controller.tick(JSON.parse(s)));}')
            contexts[label]=ctx; fns[label]=ctx.get('callTick'); active[label]=True
            t=time.process_time_ns(); ctx.get('load')(json.dumps(row['h'],separators=(',',':'))); results[label]['helloCpuMs'].append((time.process_time_ns()-t)/1e6)
            ctx.set_time_limit(.01)
        continue
    obs=row['o']; max_contacts=max(max_contacts,len(obs['contacts'])); inp=json.dumps(obs,separators=(',',':')); output={}
    for label,fn in fns.items():
        if not active[label]: continue
        cpu=time.process_time_ns(); wall=time.perf_counter_ns()
        try:
            output[label]=json.loads(fn(inp))
        except quickjs.JSException as e:
            key='timeouts' if 'interrupt' in str(e).lower() else 'errors'; results[label][key]+=1; active[label]=False
            continue
        results[label]['tickCpuMs'].append((time.process_time_ns()-cpu)/1e6)
        results[label]['tickWallMs'].append((time.perf_counter_ns()-wall)/1e6)
        if output[label]!=row['order']: results[label]['nodeMismatches']+=1
    if len(output)==2:
        compared+=1; cross+=output['original']!=output['optimized']
summary={'runtime':'quickjs Python binding 1.19.4, local CPU time limit (not hosted interrupt-unit accounting)','games':games,'maxObservedContacts':max_contacts,'comparedTicks':compared,'crossMismatches':cross,'profiles':{k:{**{field:stats(v[field]) for field in ('helloCpuMs','tickCpuMs','tickWallMs')},**{field:v[field] for field in ('timeouts','errors','nodeMismatches')}} for k,v in results.items()}}
print(json.dumps(summary,indent=2))
