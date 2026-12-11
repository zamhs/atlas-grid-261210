"""Verify completed local VM probe outputs and report quantiles and paired results."""
import csv
import json
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
pair = json.loads((HERE / 'paired-results.json').read_text())
records = pair['records']
def distribution(rows, key, cast):
    values = sorted(cast(r[key]) for r in rows)
    return {name: values[int((len(values)-1)*p)] for name,p in [('p50',.5),('p95',.95),('p99',.99),('p999',.999),('max',1)]}

results = {'rules':pair['rules'],'nativeSource':'QuickJS 2021-03-27 from quickjs 1.19.4 sdist','localTickCallbackLimit':40,'localInitCallbackLimit':4000,'localMemoryLimitBytes':16*1024*1024,'gamesPerVariant':len(records)//2,'maxObservedContacts':pair['maxContacts'],'maxObservedUnits':pair['maxUnits'],'nativeModes':{},'paired':{}}
for mode in ('script','module'):
    rows = list(csv.DictReader((HERE/f'native-{mode}.csv').open()))
    groups = {kind:[r for r in rows if r['kind']==kind] for kind in ('load','draft','hello','tick')}
    assert len(groups['tick']) == pair['recordedTicks'], 'incomplete tick probe'
    for k in ('load','draft','hello'):
        assert len(groups[k]) == results['gamesPerVariant'], f'incomplete {k} probe'
    results['nativeModes'][mode]={k:{'n':len(v),'cpuMs':distribution(v,'cpu_ms',float),'interruptCallbacks':distribution(v,'checks',int),'maxSampledAllocatorBytes':max(int(r['sampled_malloc_bytes']) for r in v)} for k,v in groups.items()}
    assert results['nativeModes'][mode]['tick']['interruptCallbacks']['max']<40
    assert results['nativeModes'][mode]['hello']['interruptCallbacks']['max']<4000
for variant in ('baseline','fast'):
    rows=[r for r in records if r['variant']==variant]
    results['paired'][variant]={'outcomes':dict(Counter(r['result'] for r in rows)),'byFamily':{f:dict(Counter(r['result'] for r in rows if r['family']==f)) for f in pair['seeds']},'directV1':dict(Counter(r['result'] for r in rows if r['foe']=='v1')),'aheadEliminationLosses':sum(r['result']=='loss' and r['reason']=='eliminated' and r['score']>r['opponentScore'] for r in rows)}
print(json.dumps(results,indent=2))
