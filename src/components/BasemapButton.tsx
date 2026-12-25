"use client";
import { useCallback, useEffect, useState } from "react";
import type { Basemap } from "./basemap";

/** Map or satellite imagery: one choice for every mode, remembered in this browser. */
const KEY = "scrapermap.basemap";

/** The basemap choice: the map until the stored choice is read (after the first render, so the server's HTML matches). */
export function useBasemap(): [Basemap, () => void] {
  const [basemap, setBasemap] = useState<Basemap>("map");
  useEffect(() => {
    try { if (localStorage.getItem(KEY) === "satellite") setBasemap("satellite"); } catch { /* storage unavailable */ }
  }, []);
  const toggle = useCallback(() => setBasemap(b => b === "satellite" ? "map" : "satellite"), []);
  return [basemap, toggle];
}

/** Remember the choice once the map shows it. */
export function saveBasemap(basemap: Basemap) {
  try { localStorage.setItem(KEY, basemap); } catch { /* storage unavailable */ }
}

/** The top bar's map / satellite switch: a globe for imagery, a folded map to go back. */
export default function BasemapButton({ basemap, onToggle }: { basemap: Basemap; onToggle: () => void }) {
  const sat = basemap === "satellite";
  return (
    <button className={"btn basemap" + (sat ? " on" : "")} onClick={onToggle}
      aria-pressed={sat} title={sat ? "Switch to the map" : "Switch to satellite imagery"}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        {sat
          ? <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14" strokeLinejoin="round" />
          : <><circle cx="12" cy="12" r="9" /><path d="M3.5 9h17M3.5 15h17M12 3c2.5 2.6 3.6 5.6 3.6 9s-1.1 6.4-3.6 9c-2.5-2.6-3.6-5.6-3.6-9S9.5 5.6 12 3Z" /></>}
      </svg>
      <span className="bm-label">{sat ? "Map" : "Satellite"}</span>
    </button>
  );
}
