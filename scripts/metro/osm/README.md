# Station structures from the OpenStreetMap planet

These scripts read the planet file on Amazon S3 (`https://osm-pds.s3.amazonaws.com/planet-latest.osm.pbf`, the
15 Oct 2026 copy for the first run; pbf.py now names the 14 Dec 2026 copy, used to rebuild three systems) by byte range, so nothing larger than about 1 GB is ever held, and write the
extracts `scripts/metro/build_structures.py` reads. Each takes the working folder as its first argument and writes
into `<folder>/data/`. They need pyosmium and numpy. The section offsets in them (`SIZE` in pbf.py, `FIRST_WAY`,
`FIRST_REL`) belong to that planet: rerun `find.py` and update them for a newer one.

1. `find.py DIR` finds where the ways and relations sections start.
2. `bounds.py DIR A B NAME` cuts a section into blob-aligned 1 GB chunks (way_bounds.json, node_bounds.json).
3. `rels.py DIR` downloads the relations section (0.9 GB) and keeps stop areas and station, platform and indoor
   multipolygons; `relsel.py DIR` keeps the stop areas of the page's stations (metro/db/metro_stations.csv) with
   their groups, and lists the ways and nodes they need.
4. `ways.py DIR PART NP` (run NP of them, PART 0..NP-1) keeps platforms, station and indoor areas, underground
   footways, steps and corridors, entrances, and the member ways from step 3.
5. `need.py DIR` lists the nodes those ways need; `nodes.py DIR PART NP` keeps their coordinates (nxy.*.npy) and
   every entrance node with its tags (nodes.*.jsonl).
6. `ents.py DIR PART NP` keeps every entrance=* node near a page station (ents.*.jsonl); the builder takes the
   ones that say they are a metro exit (entrance_marker:subway, or a name such as "A口" or "Exit 2").

Then, from the site's root:

    python3 scripts/metro/build_metro.py METRO_DB public/metro/metro.json DIR/station_index.json
    python3 scripts/metro/build_structures.py METRO_DB public/metro/metro.json DIR/station_index.json DIR/data public/metro/structures COVERAGE.csv

## Rebuilding a few systems (December 2026)

When lines are added to the database, `build_metro.py` renumbers stations and lines, so every structure file must
follow. Rather than rebuild all of them, `scripts/metro/reindex_structures.py` renumbers the files of the systems
that did not change (matching stations by their OpenStreetMap stop area, lines by id), and only the changed systems
are rebuilt from a newer planet with `ONLY=`:

    python3 scripts/metro/reindex_structures.py OLD_METRO_JSON OLD_INDEX NEW_METRO_JSON NEW_INDEX public/metro/structures OUT_DIR changed,systems

For the rebuilt systems, steps 1 to 3 as above, then the second pass, which also finds station buildings by name:

1. `rels2.py DIR METRO_DB/metro_stations.csv SYSTEMS` keeps building multipolygons named like one of those systems'
   stations, or below ground (data2/rels2.jsonl, data2/names.json).
2. `ways12.py DIR PART NP` is step 4 plus the second pass: named or underground buildings and the members from
   step 1 (data2/ways2.*.jsonl).
3. `need2.py DIR` lists the nodes both passes need; `nodes2.py DIR PART NP` does steps 5 and 6 in one scan.

Then build with `ONLY=system,... OSM2=DIR/data2 python3 scripts/metro/build_structures.py ...` into a scratch folder
and copy those systems' files over.

