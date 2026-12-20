"use client";
import type { FeatureCollection, Point } from "geojson";
import type { Map as MLMap, GeoJSONSource, MapMouseEvent } from "maplibre-gl";
import { createBaseMap, registerOwnLayer, INK, HALO, NEW_COLOR } from "./basemap";
/** The basemap and its satellite switch, shared by all four modes, live in basemap.ts. */
export { STYLE_URL, warmBasemap, registerOwnLayer, setBasemap, type Basemap } from "./basemap";
import type { TowerIndex, TowerRow } from "@/lib/types";
import { BAND_COLORS, BAND_STROKE, CLUSTER_COLORS } from "@/lib/colors";

export const CLUSTER_MAX_ZOOM = 15;

const TOWER_LAYERS = new Set(["clusters", "cluster-count", "glow", "pins", "capsule-new-clusters", "capsule-new", "capsule-lost", "selected", "labels", "capsule-lost-label"]);
/** Time capsule: the ghost ring left where a tower came down, in the year it did. */
const GHOST_COLOR = "#5E4E47";
const NEVER: NonNullable<Parameters<MLMap["setFilter"]>[1]> = ["==", ["get", "id"], -1];
/** Outline of the city or district opened on the map (red dashed line, drawn under the pins). */
const BOUNDARY_ID = "boundary";
for (const id of [...TOWER_LAYERS, "boundary-line"]) registerOwnLayer(id);
const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };

export interface MapCallbacks {
  onSelect: (id: number) => void;
  onChoose: (ids: number[], at: { x: number; y: number }) => void;
  onMoveEnd?: () => void;
}

/** `gone` (time capsule): lost towers' ids -> the year they came down, kept as `g` for their labels. */
export function rowsToGeoJSON(rows: TowerRow[], gone?: Map<number, number>): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: rows.map(r => ({
      type: "Feature",
      id: r[0],
      geometry: { type: "Point", coordinates: [r[3], r[2]] },
      properties: { id: r[0], n: r[1], h: r[4], b: r[4] >= 400 ? 3 : r[4] >= 300 ? 2 : r[4] >= 200 ? 1 : 0, p: r[11], sp: r[12], y: r[8] ?? 0, g: gone?.get(r[0]) ?? 0 },
    })),
  };
}

export function createMap(container: HTMLDivElement, center: [number, number], zoom: number): MLMap {
  return createBaseMap(container, center, zoom, {
    options: { minZoom: 1.2, maxZoom: 19 },
    attribution: 'Building data © <a href="https://www.skyscrapercenter.com/" target="_blank" rel="noopener">CTBUH</a> · Coordinates and boundaries partly © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  });
}

export function addTowerLayers(map: MLMap, data: FeatureCollection, cb: MapCallbacks) {
  map.addSource(BOUNDARY_ID, { type: "geojson", data: EMPTY });
  map.addLayer({
    id: "boundary-line", type: "line", source: BOUNDARY_ID,
    layout: { "line-join": "round", "line-cap": "butt" },
    paint: {
      "line-color": "#B42318",
      "line-opacity": 0.8,
      "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.4, 10, 2, 15, 2.6],
      "line-dasharray": [3, 2],
    },
  });
  map.addSource("towers", {
    type: "geojson",
    data,
    cluster: true,
    clusterRadius: 34,
    clusterMaxZoom: CLUSTER_MAX_ZOOM,
    clusterProperties: { maxb: ["max", ["get", "b"]], maxy: ["max", ["get", "y"]] },
    promoteId: "id",
  });

  map.addLayer({
    id: "clusters", type: "circle", source: "towers", filter: ["has", "point_count"],
    paint: {
      "circle-color": ["step", ["get", "point_count"], CLUSTER_COLORS[0], 10, CLUSTER_COLORS[1], 50, CLUSTER_COLORS[2], 200, CLUSTER_COLORS[3]],
      "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 50, 23, 200, 29, 600, 36],
      "circle-stroke-width": 2,
      "circle-stroke-color": ["match", ["get", "maxb"], 3, BAND_COLORS[3], 2, BAND_COLORS[2], 1, BAND_COLORS[1], BAND_COLORS[0]],
      "circle-opacity": 0.92,
    },
  });
  map.addLayer({
    id: "cluster-count", type: "symbol", source: "towers", filter: ["has", "point_count"],
    layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-allow-overlap": true },
    paint: { "text-color": "#FFF6F0" },
  });
  // glow under supertalls
  map.addLayer({
    id: "glow", type: "circle", source: "towers", filter: ["all", ["!", ["has", "point_count"]], [">=", ["get", "b"], 2]],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 10, 14, 18],
      "circle-color": ["match", ["get", "b"], 3, BAND_COLORS[3], BAND_COLORS[2]],
      "circle-opacity": 0.22, "circle-blur": 1,
    },
  });
  map.addLayer({
    id: "pins", type: "circle", source: "towers", filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, ["match", ["get", "b"], 3, 6, 2, 5, 1, 4, 3.5], 15, ["match", ["get", "b"], 3, 10, 2, 9, 1, 7.5, 6.5]],
      "circle-color": ["case", ["==", ["get", "p"], 4], "rgba(0,0,0,0)", ["match", ["get", "b"], 3, BAND_COLORS[3], 2, BAND_COLORS[2], 1, BAND_COLORS[1], BAND_COLORS[0]]],
      "circle-stroke-width": ["case", ["==", ["get", "p"], 4], 2, 1.25],
      "circle-stroke-color": ["case", ["==", ["get", "p"], 4],
        ["match", ["get", "b"], 3, BAND_COLORS[3], 2, BAND_COLORS[2], 1, BAND_COLORS[1], BAND_COLORS[0]],
        ["match", ["get", "b"], 3, BAND_STROKE[3], 2, BAND_STROKE[2], 1, BAND_STROKE[1], BAND_STROKE[0]]],
      "circle-opacity": 0.95,
    },
  });
  // time capsule: rings around the towers (and the clusters holding towers) completed in the chosen year; see setCapsuleYear
  map.addLayer({
    id: "capsule-new-clusters", type: "circle", source: "towers", filter: NEVER,
    paint: {
      "circle-radius": ["step", ["get", "point_count"], 19, 10, 23, 50, 28, 200, 34, 600, 41],
      "circle-color": "rgba(0,0,0,0)", "circle-stroke-width": 2.5, "circle-stroke-color": NEW_COLOR, "circle-stroke-opacity": 0.95,
    },
  });
  map.addLayer({
    id: "capsule-new", type: "circle", source: "towers", filter: NEVER,
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 9, 15, 14],
      "circle-color": "rgba(226,86,15,0.16)", "circle-stroke-width": 2.2, "circle-stroke-color": NEW_COLOR,
    },
  });
  // time capsule: a ghost ring where a tower came down in the chosen year; see setCapsuleLost
  map.addSource("capsule-lost", { type: "geojson", data: EMPTY });
  map.addLayer({
    id: "capsule-lost", type: "circle", source: "capsule-lost",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 7, 15, 12],
      "circle-color": "rgba(94,78,71,0.1)", "circle-stroke-width": 2, "circle-stroke-color": GHOST_COLOR, "circle-stroke-opacity": 0.9,
    },
  });
  map.addLayer({
    id: "selected", type: "circle", source: "towers", filter: ["==", ["get", "id"], -1],
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 11, 15, 16], "circle-color": "rgba(0,0,0,0)", "circle-stroke-width": 2.5, "circle-stroke-color": INK },
  });
  map.addLayer({
    id: "labels", type: "symbol", source: "towers", filter: ["!", ["has", "point_count"]], minzoom: 14.2,
    layout: {
      // a tower that has since come down (time capsule) says until when it stood
      "text-field": ["case", [">", ["get", "g"], 0], ["concat", ["get", "n"], "\n(until ", ["to-string", ["get", "g"]], ")"], ["get", "n"]],
      "text-font": ["Noto Sans Regular"], "text-size": 11.5,
      "text-offset": [0, 1.15], "text-anchor": "top", "text-optional": true, "text-max-width": 9,
      "symbol-sort-key": ["-", 900, ["get", "h"]],
    },
    paint: { "text-color": INK, "text-halo-color": HALO, "text-halo-width": 1.4 },
  });
  map.addLayer({
    id: "capsule-lost-label", type: "symbol", source: "capsule-lost", minzoom: 11,
    layout: {
      "text-field": ["concat", ["get", "n"], "\n", ["get", "how"], " ", ["to-string", ["get", "g"]]], "text-font": ["Noto Sans Regular"], "text-size": 11.5,
      "text-offset": [0, 1.2], "text-anchor": "top", "text-optional": true, "text-max-width": 10,
    },
    paint: { "text-color": GHOST_COLOR, "text-halo-color": HALO, "text-halo-width": 1.4 },
  });

  const src = map.getSource("towers") as GeoJSONSource;

  map.on("click", "clusters", async (e: MapMouseEvent) => {
    const f = map.queryRenderedFeatures(e.point, { layers: ["clusters"] })[0];
    if (!f) return;
    const clusterId = f.properties!.cluster_id as number;
    const zoom = await src.getClusterExpansionZoom(clusterId);
    if (zoom > CLUSTER_MAX_ZOOM) {
      // Cannot be split further: towers share one point. Offer a list.
      const leaves = await src.getClusterLeaves(clusterId, 100, 0);
      const ids = leaves.map(l => (l.properties as { id: number }).id);
      cb.onChoose(ids, { x: e.point.x, y: e.point.y });
      return;
    }
    const [lng, lat] = (f.geometry as Point).coordinates;
    map.easeTo({ center: [lng, lat], zoom: Math.min(zoom + 0.4, 17), duration: 500 });
  });

  map.on("click", "pins", (e: MapMouseEvent) => {
    const feats = map.queryRenderedFeatures(e.point, { layers: ["pins"] });
    const ids = [...new Set(feats.map(f => f.properties!.id as number))];
    if (ids.length > 1) cb.onChoose(ids, { x: e.point.x, y: e.point.y });
    else if (ids.length === 1) cb.onSelect(ids[0]);
  });

  map.on("click", "capsule-lost", (e: MapMouseEvent) => {
    const f = map.queryRenderedFeatures(e.point, { layers: ["capsule-lost"] })[0];
    if (f) cb.onSelect(f.properties!.id as number);
  });

  for (const l of ["clusters", "pins", "capsule-lost"]) {
    map.on("mouseenter", l, () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", l, () => { map.getCanvas().style.cursor = ""; });
  }
  if (cb.onMoveEnd) map.on("moveend", cb.onMoveEnd);
}


/** Time capsule: ring the towers completed in `year` (and the clusters that hold one); null clears the rings. */
export function setCapsuleYear(map: MLMap, year: number | null) {
  if (!map.getLayer("capsule-new")) return;
  map.setFilter("capsule-new", year === null ? NEVER : ["all", ["!", ["has", "point_count"]], ["==", ["get", "y"], year]]);
  map.setFilter("capsule-new-clusters", year === null ? NEVER : ["all", ["has", "point_count"], ["==", ["get", "maxy"], year]]);
}

/** Time capsule: ghost rings for the towers that came down in the chosen year (`rows`, with `how` per id); none clears them. */
export function setCapsuleLost(map: MLMap, rows: TowerRow[], gone: Map<number, number>, how: (id: number) => string) {
  const src = map.getSource("capsule-lost") as GeoJSONSource | undefined;
  if (!src) return;
  const data = rowsToGeoJSON(rows, gone);
  for (const f of data.features) f.properties!.how = how(f.properties!.id as number);
  src.setData(data);
}

export function setSelected(map: MLMap, id: number | null) {
  if (!map.getLayer("selected")) return;
  map.setFilter("selected", ["==", ["get", "id"], id ?? -1]);
}

/* ---- hide towers ----
 * Every tower marker (clusters and their counts, pins, glows, the selected and time-capsule rings, names and the
 * tower icons) can be hidden at once, leaving the basemap, the skyline extents, the city outline and the scale.
 * Hidden layers draw nothing and take no clicks, so a click inside a skyline extent opens its note. */
const HIDEABLE = new Set(TOWER_LAYERS);
let towersShown = true;

export function setTowersVisible(map: MLMap, shown: boolean) {
  towersShown = shown;
  for (const id of HIDEABLE) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", shown ? "visible" : "none");
  if (!shown) map.getCanvas().style.cursor = "";   // its mouseleave won't fire once the pin under the pointer is gone
}

/** Tower layers added by other modules (the tower icons): hidden and shown with the rest, starting as they are now. */
export function registerTowerLayer(map: MLMap, id: string) {
  HIDEABLE.add(id);
  map.setLayoutProperty(id, "visibility", towersShown ? "visible" : "none");
}

/** Show (or clear, with null) the outline of the opened city or district. */
export function setBoundary(map: MLMap, data: FeatureCollection | null) {
  const src = map.getSource(BOUNDARY_ID) as GeoJSONSource | undefined;
  if (src) src.setData(data ?? EMPTY);
}

export function setTowerData(map: MLMap, data: FeatureCollection) {
  const src = map.getSource("towers") as GeoJSONSource | undefined;
  if (src) src.setData(data);
}

export function idxFromRows(idx: TowerIndex): Map<number, TowerRow> {
  const m = new Map<number, TowerRow>();
  for (const r of idx.rows) m.set(r[0], r);
  return m;
}
