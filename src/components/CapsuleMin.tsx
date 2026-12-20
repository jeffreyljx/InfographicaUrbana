"use client";
import { useEffect, useRef, useState } from "react";

/**
 * What the year docks share (ScraperMap's time capsule, TransitMap's and CartaHistoria's year docks).
 *
 * Collapsing a dock into a short bar, so that dragging the map
 * can't catch the slider. With a storage key the choice is remembered in this browser.
 */
export function useCapsuleMin(storageKey?: string): [boolean, (min: boolean) => void] {
  const [min, setMinState] = useState(false);
  useEffect(() => {
    if (!storageKey) return;
    try { if (localStorage.getItem(storageKey) === "min") setMinState(true); } catch { /* storage unavailable */ }
  }, [storageKey]);
  const setMin = (v: boolean) => {
    setMinState(v);
    if (storageKey) try { localStorage.setItem(storageKey, v ? "min" : "open"); } catch { /* storage unavailable */ }
  };
  return [min, setMin];
}

/** The dock's top-right button: a bar to collapse it, a chevron to open it again. */
export default function CapsuleMin({ min, onToggle, what }: { min: boolean; onToggle: () => void; what: string }) {
  const label = min ? `Expand the ${what}` : `Collapse the ${what}`;
  return (
    <button className="x cap-min" onClick={onToggle} aria-label={label} title={label} aria-expanded={!min}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        {min
          ? <path d="M3 8.8 7 4.8l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          : <path d="M3 7h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
      </svg>
    </button>
  );
}

/** The dock's height, as --capsule-h on the map app (its parent), so the map's corner controls can sit above it on a phone. */
export function useDockHeight() {
  const dock = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = dock.current, app = el?.parentElement;
    if (!el || !app || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => app.style.setProperty("--capsule-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => { ro.disconnect(); app.style.removeProperty("--capsule-h"); };
  }, []);
  return dock;
}

/** The dock's round Play / Pause button; `from` names where Play starts over once the last year is reached. */
export function CapPlay({ playing, onClick, from }: { playing: boolean; onClick: () => void; from: string | null }) {
  return (
    <button className="cap-play" onClick={onClick} aria-label={playing ? "Pause" : from !== null ? "Play from " + from : "Play"} title={playing ? "Pause" : "Play through the years"}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        {playing ? <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor" /> : <path d="M4.5 2.2v11.6L13.6 8z" fill="currentColor" />}
      </svg>
    </button>
  );
}
