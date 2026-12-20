# Ways pass: stream the ways section in blob-aligned ~1 GB chunks and keep station structure candidates:
# platforms, station and concourse areas, indoor areas and corridors, underground footways, entrances, and every way
# that a kept relation names as a member. Then the second pass (data2/ways2.*.jsonl). Usage: ways12.py DIR PART NP
import sys, json, os, time
sys.path.insert(0, sys.argv[1]); D=sys.argv[1]+'/data'
from pbf import *
import osmium
FIRST_WAY=64674713726; FIRST_REL=95529750235
PART=int(sys.argv[2]); NP=int(sys.argv[3])
want=set(json.load(open(D+'/rel_way_ids.json')))
want2=set(json.load(open(sys.argv[1]+'/data2/rel2_way_ids.json')))
NAMES=json.load(open(sys.argv[1]+'/data2/names.json'))
B2=[('location','underground')]+[(k,v) for k in ('layer','level') for v in ('-1','-2','-3','-4','-5','-1;0','-2;-1','0;-1','-1;-2','-0.5','-1.5')]
def below(t):
    return t.get('location')=='underground' or t.get('layer','0').strip().startswith('-') or t.get('level','0').strip().startswith('-')
import re
_NRE=re.compile('|'.join(re.escape(x) for x in sorted(NAMES, key=len, reverse=True)))
def named(t):
    n=(t.get('name') or '').lower()
    return bool(n) and _NRE.search(n) is not None
TAGS=[('railway','platform'),('public_transport','platform'),('public_transport','station'),('railway','station'),('railway','halt'),
      ('building','train_station'),('railway','subway_entrance'),('railway','train_station_entrance'),('public_transport','entrance'),
      ('highway','corridor'),('highway','elevator'),('indoor','corridor'),('indoor','area'),('indoor','room'),('indoor','yes'),('indoor','level'),
      ('tunnel','yes'),('tunnel','building_passage'),('location','underground'),('station','subway'),('subway','yes'),('railway','traverser'),
      ('layer','-1'),('layer','-2'),('layer','-3'),('layer','-4'),('layer','-5'),
      ('level','-1'),('level','-2'),('level','-3'),('level','-4'),('level','-1;0'),('level','-2;-1'),('level','0;-1'),('level','-1;-2')]
FOOT={'footway','steps','corridor','path','pedestrian','elevator','platform','service'}
def keep(t):
    r=t.get('railway'); pt=t.get('public_transport'); hw=t.get('highway')
    if r in ('platform','station','halt','subway_entrance','train_station_entrance') or pt in ('platform','station','entrance'): return True
    if t.get('building')=='train_station' or t.get('station')=='subway' or t.get('subway')=='yes': return True
    if 'indoor' in t: return True
    if hw in FOOT:
        if hw in ('corridor','elevator'): return True
        if t.get('tunnel') in ('yes','building_passage') or t.get('location')=='underground': return True
        if t.get('layer','0').startswith('-') or t.get('level','0').startswith('-'): return True
    return False
bounds=json.load(open(D+'/way_bounds.json'))
H=header()
out=open(f'{D}/ways.{PART}.jsonl','w'); found=0; t0=time.time()
out2=open(sys.argv[1]+f'/data2/ways2.{PART}.jsonl','w'); found2=0
for k in range(len(bounds)-1):
    if k%NP!=PART: continue
    a,b=bounds[k],bounds[k+1]
    buf=H+prng(a,b)
    seen=set()
    for o in osmium.FileProcessor(osmium.io.FileBuffer(buf,'pbf'), osmium.osm.WAY).with_filter(osmium.filter.TagFilter(*TAGS)):
        t={x.k:x.v for x in o.tags}
        if keep(t) or o.id in want:
            out.write(json.dumps({'id':o.id,'nodes':[n.ref for n in o.nodes],'tags':t}, ensure_ascii=False)+'\n'); found+=1; seen.add(o.id)
    # second pass: buildings named like a station of the rebuilt systems or below ground, and rels2 members
    seen2=set()
    for flt in (osmium.filter.KeyFilter('name'), osmium.filter.TagFilter(*B2)):
        for o in osmium.FileProcessor(osmium.io.FileBuffer(buf,'pbf'), osmium.osm.WAY).with_filter(osmium.filter.KeyFilter('building')).with_filter(flt):
            if o.id in seen or o.id in seen2: continue
            t={x.k:x.v for x in o.tags}
            if named(t) or below(t) or o.id in want2:
                out2.write(json.dumps({'id':o.id,'nodes':[n.ref for n in o.nodes],'tags':t}, ensure_ascii=False)+'\n'); found2+=1; seen2.add(o.id)
    rest2=want2-seen2-seen
    if rest2:
        for o in osmium.FileProcessor(osmium.io.FileBuffer(buf,'pbf'), osmium.osm.WAY).with_filter(osmium.filter.IdFilter(rest2)):
            out2.write(json.dumps({'id':o.id,'nodes':[n.ref for n in o.nodes],'tags':{x.k:x.v for x in o.tags}}, ensure_ascii=False)+'\n'); found2+=1
    out2.flush()
    if want:
        for o in osmium.FileProcessor(osmium.io.FileBuffer(buf,'pbf'), osmium.osm.WAY).with_filter(osmium.filter.IdFilter(want)):
            if o.id in seen: continue
            out.write(json.dumps({'id':o.id,'nodes':[n.ref for n in o.nodes],'tags':{x.k:x.v for x in o.tags}}, ensure_ascii=False)+'\n'); found+=1
    del buf
    out.flush()
    print(k, a, found, found2, round(time.time()-t0), flush=True)
out.close()
print('done', found, round(time.time()-t0), flush=True)
