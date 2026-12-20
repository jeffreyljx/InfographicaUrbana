import type { Map as MLMap } from "maplibre-gl";

/**
 * On a phone, MapLibre opens the map's credit line across the bottom of the map until the first drag folds it to its ⓘ
 * button (OpenStreetMap asks that the credit show for a while without the reader doing anything, so it isn't folded
 * sooner). Its height goes in --credit-h on the map's .app, so the zoom buttons and the Time capsule button can sit just
 * above it instead of under it (phone rules in globals.css and timeCapsule.css). Returns a function that stops watching.
 */
export function trackCredit(map: MLMap): () => void {
  const el = map.getContainer().querySelector<HTMLElement>(".maplibregl-ctrl-attrib");
  const app = map.getContainer().closest<HTMLElement>(".app");
  if (!el || !app || typeof ResizeObserver === "undefined") return () => {};
  const set = () => app.style.setProperty("--credit-h", el.classList.contains("maplibregl-compact-show") ? `${el.offsetHeight + 6}px` : "0px");
  const ro = new ResizeObserver(set);
  ro.observe(el);
  const mo = new MutationObserver(set);
  mo.observe(el, { attributes: true, attributeFilter: ["class"] });
  set();
  return () => { ro.disconnect(); mo.disconnect(); app.style.removeProperty("--credit-h"); };
}
