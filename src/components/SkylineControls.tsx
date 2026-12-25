"use client";
import { useEffect, useState } from "react";
import { setUrlParams } from "@/lib/url";
import { ChipGroup } from "./Threshold";

export type SkylineSortKey = "area" | "towers" | "tallest" | "city";
const SORTS: [SkylineSortKey, string][] = [["area", "Area"], ["towers", "Towers"], ["tallest", "Tallest"], ["city", "City"]];
/** zoom factor over Fit (the widest city fills the column), and the scale bar's length in km at that zoom */
const ZOOMS: [number, string, number][] = [[1, "Fit", 10], [2, "2×", 5], [4, "4×", 2], [8, "8×", 1]];

/** Sort and zoom switches for the skylines page. Each drawing carries its position under every sort as a CSS variable and
 *  its size in km, so these only flip data-sort and --zoom on the wrapper; the choices are mirrored into ?sort= and ?zoom=
 *  (the defaults leave the URL clean). */
export default function SkylineControls() {
  const [sort, setSort] = useState<SkylineSortKey>("area");
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const s = q.get("sort") as SkylineSortKey | null, z = Number(q.get("zoom"));
    if (s && SORTS.some(([k]) => k === s)) setSort(s);
    if (ZOOMS.some(([k]) => k === z)) setZoom(z);
  }, []);
  useEffect(() => {
    const wrap = document.getElementById("skygrid");
    const bar = ZOOMS.find(([k]) => k === zoom)![2];
    if (wrap) {
      wrap.dataset.sort = sort;
      wrap.style.setProperty("--zoom", String(zoom));
      wrap.style.setProperty("--bar", String(bar));
    }
    const label = document.getElementById("skyscale-label");
    if (label) label.textContent = `${bar} km`;
    setUrlParams({ sort: sort === "area" ? null : sort, zoom: zoom === 1 ? null : String(zoom) });
  }, [sort, zoom]);
  return (
    <div className="skyctl">
      <ChipGroup className="threshold skysort" ariaLabel="Sort cities by" label="Sort by" options={SORTS} value={sort} onPick={setSort} />
      <ChipGroup className="threshold skysort" ariaLabel="Zoom" label="Zoom" options={ZOOMS} value={zoom} onPick={setZoom} />
    </div>
  );
}
