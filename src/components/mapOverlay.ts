"use client";
import type { Map as MLMap, LayerSpecification } from "maplibre-gl";
import { registerOwnLayer } from "./basemap";

/* What the ScraperMap overlays (skyline extent, metro footprint) share: where in the basemap their layers go, the
 * copies of the basemap's water drawn over their fills, and the bits of their popups. */

/** tower layers whose click wins over an overlay's own */
export const TOWER_CLICK_LAYERS = ["clusters", "pins", "tower-icons", "capsule-lost"];

/**
 * Where an overlay's layers go in the style. Basemap layers are the ones below the site's own (the first of which is
 * the boundary outline), less the satellite imagery and any `skip`ped id. The fill goes under the first label,
 * building, road or rail layer; the outline under the run of label layers at the top of the basemap.
 */
export function basemapSlots(map: MLMap, skip: (id: string) => boolean = () => false) {
  const layers = map.getStyle().layers;
  const firstOwn = layers.findIndex(l => l.id === "boundary-line");
  const base = (firstOwn < 0 ? layers : layers.slice(0, firstOwn)).filter(l => l.id !== "esri-imagery" && !skip(l.id));
  const ownAnchor = firstOwn < 0 ? undefined : "boundary-line";
  const fill = base.find(l => l.type === "symbol" || l.type === "fill-extrusion"
    || (l.type === "line" && !/water/.test(l.id)) || /building/.test(l.id))?.id ?? ownAnchor;
  let lastShape = -1;
  base.forEach((l, i) => { if (l.type !== "symbol") lastShape = i; });
  const line = base[lastShape + 1]?.id ?? ownAnchor;
  return { base, fill, line };
}

/** Copy each of the basemap's water fills over an overlay's fill (hidden until shown), so rivers keep their colour. */
export function addWaterMasks(map: MLMap, base: LayerSpecification[], before: string | undefined, idOf: (l: LayerSpecification, i: number) => string): string[] {
  const ids: string[] = [];
  base.forEach((l, i) => {
    if (l.type !== "fill" || !/water/.test(l.id)) return;
    const id = idOf(l, i);
    const { visibility: _v, ...layout } = (l.layout ?? {}) as Record<string, unknown>;
    map.addLayer({ ...l, id, layout: { ...layout, visibility: "none" } } as LayerSpecification, before);
    registerOwnLayer(id);
    ids.push(id);
  });
  return ids;
}

/** text for a popup's HTML */
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
