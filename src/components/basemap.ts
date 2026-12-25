"use client";
import { Map as MLMap, AttributionControl, NavigationControl, ScaleControl, setWorkerUrl, type MapOptions } from "maplibre-gl";

/* The basemap every mode draws on (OpenFreeMap Positron, re-tinted warm), its satellite switch, and the map set-up the
 * four modes share (createBaseMap). Each mode's own layers register here (registerOwnLayer) so the re-tint and the
 * satellite switch leave them alone. */

export const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE || "https://tiles.openfreemap.org/styles/positron";
/** The site's pale sand background; the basemap's land is drawn in exactly this colour. */
const LAND = "#E6D6CF";
/** Used if the basemap style cannot be fetched: the data still renders on a plain ground. */
export const BLANK_STYLE = {
  version: 8 as const,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {},
  layers: [{ id: "bg", type: "background" as const, paint: { "background-color": LAND } }],
};
/** The site's ink and the light halo behind map labels; the time capsule's new-this-year orange. */
export const INK = "#2B1D17";
export const HALO = "#FAF4F1";
export const NEW_COLOR = "#E2560F";

/** Satellite basemap: Esri World Imagery raster tiles under each mode's own layers. */
export type Basemap = "map" | "satellite";
const SAT_ID = "esri-imagery";
export const SAT_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export const SAT_ATTR = 'Imagery © <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a>, Maxar, Earthstar Geographics';
/** Layers the modes add themselves (see registerOwnLayer). */
const OWN_LAYERS = new Set<string>();

let workerSet = false;
/**
 * A map on the warm basemap, set up as every mode has it: the worker, no hash, the attribution folded to its button
 * (bottom right) with the distance scale above it, zoom buttons bottom left, and a plain ground if the style can't be
 * fetched (offline, provider down). `options` carries what differs per mode (zoom range, world copies, rotation);
 * `onStyle` runs after the re-tint each time the basemap style loads (CartaHistoria hides all but the water).
 */
export function createBaseMap(container: HTMLDivElement, center: [number, number], zoom: number, o: {
  options: Partial<MapOptions>; attribution: string; blank?: object; onStyle?: (map: MLMap) => void;
}): MLMap {
  if (!workerSet) { setWorkerUrl("/maplibre/maplibre-gl-worker.mjs"); workerSet = true; }
  const map = new MLMap({ container, style: STYLE_URL, center, zoom, attributionControl: false, hash: false, ...o.options });
  // If the style fails (offline, provider down), fall back to a blank ground so the data still shows.
  let styleFailed = false;
  // Positron is all neutral greys; re-tint it to the site's warm palette as soon as the style is parsed (before tiles draw).
  map.on("style.load", () => {
    if (styleFailed) return;
    warmBasemap(map);
    o.onStyle?.(map);
  });
  map.on("error", (e) => {
    if (styleFailed || map.isStyleLoaded()) return;
    const err = (e as unknown as { error?: Error & { url?: string } }).error;
    if (!err?.url || !err.url.startsWith(STYLE_URL)) return;
    styleFailed = true;
    console.warn("Basemap style failed, using blank ground:", err.message);
    map.setStyle((o.blank ?? BLANK_STYLE) as unknown as string);
  });
  map.addControl(new AttributionControl({ compact: true, customAttribution: o.attribution }), "bottom-right");
  // Distance scale in m / km, redrawn by MapLibre on every move and zoom; added after the attribution, so it sits just above it.
  map.addControl(new ScaleControl({ maxWidth: 120, unit: "metric" }), "bottom-right");
  map.addControl(new NavigationControl({ showCompass: false }), "bottom-left");
  (window as unknown as { __map?: MLMap }).__map = map;
  return map;
}

/* ---- warm basemap ----
 * Every colour in the (neutral grey) Positron style is re-mapped by its lightness onto a warm brown ramp whose
 * land tone is exactly the site background; water gets a light slate blue (rendered about #9CB4BC). Expressions (zoom interpolations)
 * are walked so every colour inside them is mapped too. */
type RGBA = { r: number; g: number; b: number; a: number };
function parseColor(c: string): RGBA | null {
  const s = c.trim().toLowerCase();
  let m = /^#([0-9a-f]{3,8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map(x => x + x).join("");
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0) / 255, g: n(2) / 255, b: n(4) / 255, a: h.length === 8 ? n(6) / 255 : 1 };
  }
  m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m) {
    const p = m[1].split(",").map(x => parseFloat(x));
    return { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p[3] ?? 1 };
  }
  m = /^hsla?\(([^)]+)\)$/.exec(s);
  if (m) {
    const p = m[1].split(",").map(x => parseFloat(x));
    const [h, sat, l] = [p[0], p[1] / 100, p[2] / 100];
    const k = (n: number) => (n + h / 30) % 12, a = sat * Math.min(l, 1 - l);
    const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return { r: f(0), g: f(8), b: f(4), a: p[3] ?? 1 };
  }
  return null;
}
const RAMP: [number, number][] = [[0, 0.12], [0.4, 0.34], [0.7, 0.6], [0.85, 0.74], [0.945, 0.857], [1, 0.955]];
function rampL(l: number) {
  for (let i = 1; i < RAMP.length; i++) {
    const [x0, y0] = RAMP[i - 1], [x1, y1] = RAMP[i];
    if (l <= x1) return y0 + (y1 - y0) * (l - x0) / (x1 - x0);
  }
  return RAMP[RAMP.length - 1][1];
}
function warmColor(c: string, water: boolean): string {
  const v = parseColor(c);
  if (!v) return c;
  const max = Math.max(v.r, v.g, v.b), min = Math.min(v.r, v.g, v.b), l = (max + min) / 2, d = max - min;
  const srcS = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 18, sat = 0.32;                                   // the hue and saturation of the sand background
  if (water) { hue = 200; sat = 0.18; }
  else if (srcS > 0.15) {                                     // a coloured source (blue water labels): keep its hue
    const hr = max === v.r ? ((v.g - v.b) / d) % 6 : max === v.g ? (v.b - v.r) / d + 2 : (v.r - v.g) / d + 4;
    hue = (hr * 60 + 360) % 360; sat = Math.min(srcS, 0.35);
  }
  const L = rampL(l);
  if (L < 0.4 && !water) sat = Math.min(sat, 0.28);
  return `hsla(${hue.toFixed(0)},${(sat * 100).toFixed(0)}%,${(L * 100).toFixed(1)}%,${+v.a.toFixed(3)})`;
}
function warmValue(v: unknown, water: boolean): unknown {
  if (typeof v === "string") return warmColor(v, water);
  if (Array.isArray(v)) return v.map(x => warmValue(x, water));
  return v;
}
export function warmBasemap(map: MLMap) {
  const style = map.getStyle();
  if (!style) return;
  for (const l of style.layers) {
    if (OWN_LAYERS.has(l.id) || l.id === SAT_ID || !("paint" in l) || !l.paint) continue;
    const water = /water/.test(l.id) && l.type !== "symbol";
    for (const [prop, val] of Object.entries(l.paint as Record<string, unknown>)) {
      if (!prop.endsWith("color")) continue;
      const key = prop as Parameters<MLMap["setPaintProperty"]>[1];
      map.setPaintProperty(l.id, key, (l.type === "background" ? LAND : warmValue(val, water)) as Parameters<MLMap["setPaintProperty"]>[2]);
    }
  }
}

/**
 * Switch between the vector map and satellite imagery. In satellite mode the imagery sits below
 * everything, the basemap's fills and lines are hidden, and its place/road labels stay on top of
 * the imagery for orientation. Tower layers, clusters and clicks are untouched.
 */
export function setBasemap(map: MLMap, mode: Basemap) {
  const style = map.getStyle();
  if (!style) return;
  const base = style.layers.filter(l => !OWN_LAYERS.has(l.id) && l.id !== SAT_ID);
  if (mode === "satellite") {
    if (!map.getSource(SAT_ID)) {
      map.addSource(SAT_ID, { type: "raster", tiles: [SAT_TILES], tileSize: 256, maxzoom: 19, attribution: SAT_ATTR });
    }
    if (!map.getLayer(SAT_ID)) {
      map.addLayer({ id: SAT_ID, type: "raster", source: SAT_ID, paint: { "raster-fade-duration": 150 } }, base[0]?.id ?? style.layers.find(l => OWN_LAYERS.has(l.id))?.id);
    }
    for (const l of base) {
      const keep = l.type === "symbol" && !/housenumber|poi|aeroway|transit/i.test(l.id);
      // remember the style's own visibility the first time, so switching back restores it exactly
      if (!origVis.has(l.id)) origVis.set(l.id, (l.layout as { visibility?: "visible" | "none" } | undefined)?.visibility ?? "visible");
      map.setLayoutProperty(l.id, "visibility", keep ? origVis.get(l.id)! : "none");
    }
  } else {
    if (map.getLayer(SAT_ID)) map.removeLayer(SAT_ID);
    if (map.getSource(SAT_ID)) map.removeSource(SAT_ID);
    for (const l of base) {
      const v = origVis.get(l.id);
      if (v) map.setLayoutProperty(l.id, "visibility", v);
    }
  }
}
const origVis = new Map<string, "visible" | "none">();

/** Layers a mode adds itself (towers, metro lines, circles, the skyline extent…): the basemap re-tint and the satellite switch leave them alone. */
export function registerOwnLayer(id: string) {
  OWN_LAYERS.add(id);
}

