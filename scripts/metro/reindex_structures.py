# Renumber the station and line indices in structure files (public/metro/structures) from an old metro.json to a new
# one, for the systems that are not being rebuilt, so adding a line does not mean rebuilding every system. Stations
# are matched by the OpenStreetMap stop areas in the two station indexes (build_metro.py's third argument), lines by id.
#   python3 scripts/metro/reindex_structures.py OLD_JSON OLD_INDEX NEW_JSON NEW_INDEX STRUCT_IN STRUCT_OUT SKIP_SYSTEMS
import json, sys, os, glob, collections
oj, oi, nj, ni, SIN, SOUT, skip = sys.argv[1:8]; skip = set(skip.split(','))
O, OI, N, NI = (json.load(open(p, encoding='utf8')) for p in (oj, oi, nj, ni))
oline = [l[0] for l in O['lines']]; nline = {l[0]: k for k, l in enumerate(N['lines'])}
lmap = {k: nline[lid] for k, lid in enumerate(oline)}
sysid_old = [O['systems'][l[1]][0] for l in O['lines']]
by_osm = {}
for k, rows in enumerate(NI):
    for r in rows: by_osm[r[3]] = k
smap = {}
for k, rows in enumerate(OI):
    c = {by_osm[r[3]] for r in rows if r[3] in by_osm}
    assert len(c) == 1, (k, rows, c)
    smap[k] = c.pop()
oname, nname = O['stations']['name'], N['stations']['name']
os.makedirs(SOUT, exist_ok=True); n = collections.Counter()
for f in sorted(glob.glob(f'{SIN}/*.json')):
    b = os.path.basename(f)
    if b.startswith('_') or b[:-5] in skip: continue
    d = json.load(open(f, encoding='utf8'))
    for key in ('boxes', 'areas', 'paths'):
        for x in d[key]:
            assert nname[smap[x[0]]] == oname[x[0]] and N['lines'][lmap[x[1]]][0] == O['lines'][x[1]][0]
            x[0] = smap[x[0]]; x[1] = lmap[x[1]]; n[key] += 1
    for x in d['exits']:
        assert nname[smap[x[0]]] == oname[x[0]]
        x[0] = smap[x[0]]; n['exits'] += 1
    json.dump(d, open(f'{SOUT}/{b}', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); n['files'] += 1
print(dict(n))
