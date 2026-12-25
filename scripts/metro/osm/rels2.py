# Second pass, relations: building multipolygons named like a station of the rebuilt systems or below ground,
# that the first pass did not keep. Writes data2/rels2.jsonl and data2/rel2_way_ids.json. Usage: rels2.py DIR STATIONS_CSV SYSTEMS
import sys, json, csv, re
import osmium
D=sys.argv[1]; SY=set(sys.argv[3].split(','))
names=set()
for r in csv.DictReader(open(sys.argv[2], encoding='utf8')):
    if r['line_id'].split(':')[0] in SY:
        for n in (r['name'], r['name_en']):
            n=(n or '').strip().lower()
            if len(n)>=2: names.add(n)
json.dump(sorted(names), open(D+'/data2/names.json','w'), ensure_ascii=False)
have={json.loads(l)['id'] for l in open(D+'/data/rels_sel.jsonl')}
def below(t):
    return t.get('location')=='underground' or t.get('layer','0').strip().startswith('-') or t.get('level','0').strip().startswith('-')
def named(t):
    n=(t.get('name') or '').lower()
    return bool(n) and any(x in n for x in names)
out=open(D+'/data2/rels2.jsonl','w'); wid=set(); k=0
for r in osmium.FileProcessor(D+'/data/relations.osm.pbf', osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter('building')):
    t={x.k:x.v for x in r.tags}
    if t.get('type') not in ('multipolygon','building') or r.id in have: continue
    if not (named(t) or below(t)): continue
    mem=[(m.type,m.ref,m.role) for m in r.members]
    out.write(json.dumps({'id':r.id,'tags':t,'members':mem}, ensure_ascii=False)+'\n'); k+=1
    wid.update(m[1] for m in mem if m[0]=='w')
out.close(); json.dump(sorted(wid), open(D+'/data2/rel2_way_ids.json','w'))
print('names', len(names), 'rels2', k, 'member ways', len(wid))
