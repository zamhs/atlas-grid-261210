"""Check that the local budget harness detects interruption and wrong decisions."""
import json
import pathlib
import subprocess
import tempfile

HERE=pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as directory:
    d=pathlib.Path(directory)
    fixtures=d/'fixture.jsonl'
    fixtures.write_text('\n'.join(json.dumps(row,separators=(',',':')) for row in [{'kind':'draft','input':{},'expected':[]},{'kind':'hello','input':{}},{'kind':'tick','input':{},'expected':{'units':[]}}])+'\n')
    source=d/'test.js'
    outcomes={}
    for label,tick,expected in [('valid','return {units:[]}',0),('wrong','return {units:[1]}',3),('runaway','while(true){}',2)]:
        source.write_text('globalThis.controller={draft(){return []},hello(){},tick(){'+tick+'}};')
        for mode in ('script','module'):
            p=subprocess.run([str(HERE/'native-budget'),str(source),str(fixtures),mode],capture_output=True,text=True,timeout=5)
            assert p.returncode==expected,(label,mode,p.returncode,p.stderr)
            if label=='runaway':assert 'interrupt' in p.stderr.lower(),p.stderr
            outcomes[label+'-'+mode]=p.returncode
    print(json.dumps({'checks':outcomes,'passed':len(outcomes)},indent=2))
