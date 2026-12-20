// Lighter copies of the data files that the map pages download first (Dec 2026 speed pass). The committed files stay the
// source of truth, and the threads that pack them keep writing them as before; this only derives, so it runs on every
// build, install and `npm run dev` (it takes about a second):
//   src/data/places-map.json      ScraperMap's map and Filters: each city's and district's name, completed count and
//                                 bounding box, instead of bundling all of places.json (574 KB) into the page's JS
//   public/history/states-core.json  CartaHistoria's state table without its other names and Wikipedia titles (about
//                                 half the file); the search box fetches states-alt.json when it is first used
//   public/history/geo-map.bin    CartaHistoria's cell centres to 1/2^19 of the world's width (76 m at the equator,
//                                 under a hundredth of a cell's 9.9 km side, and half a pixel at the map's deepest zoom)
//                                 instead of 1/2^21: the same format, about a fifth smaller
//   public/metro/metro-map.json   TransitMap's metro.json with each run of track replaced by its measured length and
//                                 extent (the page draws `bundles`, so the polylines in `geom` were only ever measured),
//                                 and without what only a line's or station's panel shows (rolling stock, power, sources,
//                                 opening stages, Wikidata ids), which is in metro-more.json, fetched when a panel opens
import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { gunzipSync, gzipSync, constants } from "node:zlib";

const kb = f => `${Math.round(readFileSync(f).length / 1024)} KB`;

export async function buildClientData() {
  if (existsSync("src/data/places.json")) {
    const p = JSON.parse(readFileSync("src/data/places.json", "utf8"));
    const slim = {
      totals: p.totals,
      cities: p.cities.map(c => ({ name: c.name, completed: c.completed, bbox: c.bbox })),
      districts: p.districts.map(d => ({ city: d.city, name: d.name, completed: d.completed, bbox: d.bbox })),
    };
    writeFileSync("src/data/places-map.json", JSON.stringify(slim));
    console.log(`client data: src/data/places-map.json ${kb("src/data/places-map.json")} (places.json ${kb("src/data/places.json")})`);
  }

  if (existsSync("public/history/states.json")) {
    const { alt, wiki, ...core } = JSON.parse(readFileSync("public/history/states.json", "utf8"));
    writeFileSync("public/history/states-core.json", JSON.stringify(core));
    writeFileSync("public/history/states-alt.json", JSON.stringify({ built: core.built, alt: alt ?? [] }));
    void wiki;   // state pages read Wikipedia titles from their own files; the map never used them
    console.log(`client data: public/history/states-core.json ${kb("public/history/states-core.json")} + states-alt.json ${kb("public/history/states-alt.json")}`);
  }

  if (existsSync("public/history/geo.bin")) {
    let raw = readFileSync("public/history/geo.bin");
    if (raw[0] === 0x1f && raw[1] === 0x8b) raw = gunzipSync(raw);
    const N = raw.readUInt32LE(4), Q = raw.readUInt32LE(8), SHIFT = 2;
    if (Q >= 1 << 20) {
      const out = Buffer.alloc(raw.length);
      raw.copy(out, 0, 0, 12);
      out.writeUInt32LE(Q >>> SHIFT, 8);
      const src = raw.subarray(12), dst = out.subarray(12);
      for (let k = 0; k < 2; k++) {       // dx, then dy: delta-coded i32 in four byte planes
        const base = k * 4 * N;
        let acc = 0, prev = 0;
        for (let i = 0; i < N; i++) {
          acc += src[base + i] | (src[base + N + i] << 8) | (src[base + 2 * N + i] << 16) | (src[base + 3 * N + i] << 24);
          const q = Math.round(acc / (1 << SHIFT)), d = q - prev;
          prev = q;
          dst[base + i] = d & 255; dst[base + N + i] = (d >> 8) & 255; dst[base + 2 * N + i] = (d >> 16) & 255; dst[base + 3 * N + i] = (d >> 24) & 255;
        }
      }
      src.copy(dst, 8 * N, 8 * N);        // the rest (CHG2's land share per cell) unchanged
      writeFileSync("public/history/geo-map.bin", gzipSync(out, { level: constants.Z_BEST_COMPRESSION }));
    } else writeFileSync("public/history/geo-map.bin", readFileSync("public/history/geo.bin"));
    console.log(`client data: public/history/geo-map.bin ${kb("public/history/geo-map.bin")} (geo.bin ${kb("public/history/geo.bin")})`);
  }

  if (existsSync("public/metro/metro.json")) {
    const raw = JSON.parse(readFileSync("public/metro/metro.json", "utf8"));
    let done = false;
    if (raw.bundles?.length && raw.geom) {
      try {
        // the page's own measuring code, so the lengths and totals come out exactly as before
        const { measureGeom, MORE_COLS } = await import("../src/lib/metro.ts");
        const { geom, stages, ...rest } = raw;
        // lengths to the millimetre: the totals shown (to the km) come out the same
        const geomKm = measureGeom(geom).map(([line, runs, box]) => [line, runs.map((v, k) => k % 2 ? Math.round(v * 1e6) / 1e6 : v), box]);
        // what only a line's or station's panel shows waits in metro-more.json until a panel first opens
        const lines = raw.lines.map(r => r.map((v, k) => MORE_COLS.includes(k) ? "" : v));
        const { wd, ...stations } = raw.stations;
        writeFileSync("public/metro/metro-map.json", JSON.stringify({ ...rest, lines, stations, geomKm, more: true }));
        writeFileSync("public/metro/metro-more.json", JSON.stringify({ built: raw.built, lines: raw.lines.map(r => MORE_COLS.map(k => r[k])), stages, wd }));
        done = true;
      } catch (e) {
        console.warn(`client data: could not measure the metro track here (${e.message}); serving metro.json unchanged`);
      }
    }
    if (!done) copyFileSync("public/metro/metro.json", "public/metro/metro-map.json");
    console.log(`client data: public/metro/metro-map.json ${kb("public/metro/metro-map.json")}${done ? ` + metro-more.json ${kb("public/metro/metro-more.json")}` : ""} (metro.json ${kb("public/metro/metro.json")})`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await buildClientData();
