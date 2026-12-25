# Node ids the kept ways (both passes) and our stop areas need
import json, glob, sys, numpy as np
D=sys.argv[1]+'/data'; D2=sys.argv[1]+'/data2'
s=set(json.load(open(D+'/rel_node_ids.json')))
nw=0
for f in glob.glob(D+'/ways.*.jsonl')+glob.glob(D2+'/ways2.*.jsonl'):
    for l in open(f):
        s.update(json.loads(l)['nodes']); nw+=1
for l in open(D2+'/rels2.jsonl'):
    for m in json.loads(l).get('members',[]):
        if m[0]=='n': s.add(m[1])
a=np.array(sorted(s), dtype=np.int64); np.save(D+'/need_nodes.npy', a); print(nw, 'ways', len(a), 'nodes')
