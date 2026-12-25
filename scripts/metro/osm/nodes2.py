# Nodes pass: stream the nodes section in blob-aligned ~1 GB chunks; keep the coordinates of every node the kept
# ways and stop areas need (need_nodes.npy), every entrance node with its tags, and (as ents.py does) every
# entrance=* node near a page station, in one scan. Usage: nodes2.py DIR PART NP (KS=3,7,... redoes just those
# chunks, PART then only naming the output files). Four workers need about 15 GB: run three where memory is short.
import sys, json, os, time
sys.path.insert(0, sys.argv[1]); D=sys.argv[1]+'/data'
from pbf import *
import osmium, numpy as np
PART=int(sys.argv[2]); NP=int(sys.argv[3])
KS={int(x) for x in os.environ.get('KS','').split(',') if x}   # chunks to do, when set (a rerun)
need=np.load(D+'/need_nodes.npy')
_l=need.tolist(); del need
flt=osmium.filter.IdFilter(_l); del _l
ENTR={'subway_entrance','train_station_entrance','subway_station_entrance'}
ENT=[('railway','subway_entrance'),('railway','train_station_entrance'),('public_transport','entrance'),('railway','subway_station_entrance')]
idx=json.load(open(sys.argv[1]+'/station_index.json'))
G=0.004
cells=set()
for rows in idx:
    for r in rows:
        cx,cy=int(r[1]//G),int(r[2]//G)
        for dx in (-1,0,1):
            for dy in (-1,0,1): cells.add((cx+dx,cy+dy))
eout=open(f'{D}/ents.{PART}.jsonl','a'); ne=0
bounds=json.load(open(D+'/node_bounds.json'))
H=header()
# appended to, so a rerun after a crash keeps what was found
tagged=open(f'{D}/nodes.{PART}.jsonl','a'); t0=time.time(); nfound=0; nent=0
for k in range(len(bounds)-1):
    if (k not in KS) if KS else (k%NP!=PART): continue
    if os.path.exists(f'{D}/nxy.{k}.npy'): continue
    a,b=bounds[k],bounds[k+1]
    m=align((a+b)//2)[0]
    ids=[]; xs=[]; ys=[]
    for pa,pb in ([(a,m),(m,b)] if a<m<b else [(a,b)]):   # two halves, to keep memory near 2.5 GB a worker
        buf=H+prng(pa,pb)
        for o in osmium.FileProcessor(osmium.io.FileBuffer(buf,'pbf'), osmium.osm.NODE).with_filter(flt):
            ids.append(o.id); xs.append(o.location.x); ys.append(o.location.y)
            if len(o.tags):
                tagged.write(json.dumps({'id':o.id,'lon':o.location.lon,'lat':o.location.lat,'tags':{t.k:t.v for t in o.tags}}, ensure_ascii=False)+'\n')
        # one pass for both: railway or public_transport entrances anywhere, and entrance=* near a page station
        for o in osmium.FileProcessor(osmium.io.FileBuffer(buf,'pbf'), osmium.osm.NODE).with_filter(osmium.filter.KeyFilter('entrance','railway','public_transport')):
            tg=o.tags
            isent=tg.get('railway') in ENTR or tg.get('public_transport')=='entrance'
            if isent:
                tagged.write(json.dumps({'id':o.id,'lon':o.location.lon,'lat':o.location.lat,'tags':{t.k:t.v for t in tg},'ent':1}, ensure_ascii=False)+'\n'); nent+=1
            if 'entrance' in tg:
                lon,lat=o.location.lon,o.location.lat
                if (int(lon//G),int(lat//G)) in cells:
                    eout.write(json.dumps({'id':o.id,'lon':lon,'lat':lat,'tags':{t.k:t.v for t in tg}}, ensure_ascii=False)+'\n'); ne+=1
        del buf
    np.save(f'{D}/nxy.{k}.npy', np.array([ids, xs, ys], dtype=np.int64))
    nfound+=len(ids); tagged.flush(); eout.flush(); open(f'{D}/ents.{k}.done','w').close()
    print(k, a, nfound, nent, round(time.time()-t0), flush=True)
tagged.close()
print('done', nfound, nent, round(time.time()-t0), flush=True)
