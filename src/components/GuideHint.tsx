"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { modeByKey, type Mode } from "@/lib/modes";

/**
 * A small note on a mode's map, pointing a first-time visitor to the mode's guide (Jeffrey, 4 Nov 2026). It shows once
 * per mode in a browser, a moment after the map opens, and never on a link to a particular view (a URL with a query or a
 * tower's page), where the visitor came for something already. Following it or closing it stops it for good.
 * On a phone it sits low on the map, above the dock (globals.css), and is lifted clear of whatever else stands at the
 * foot of the map: the map's credit line, open until the first drag, and IndustryMap's key to the circles.
 */
export default function GuideHint({ mode, skip = false }: { mode: Mode; skip?: boolean }) {
  const m = modeByKey(mode);
  const key = `infographica.guide-seen.${mode}`;
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (skip || location.search) return;
    try { if (localStorage.getItem(key)) return; } catch { return; }
    const t = setTimeout(() => setShow(true), 1500);
    return () => clearTimeout(t);
  }, [key, skip]);
  // on a phone, lift the note above the credit line and IndustryMap's key where they stand where it would go
  useLayoutEffect(() => {
    const el = ref.current, app = el?.closest<HTMLElement>(".app");
    if (!show || !el || !app || typeof ResizeObserver === "undefined") return;
    const below = Array.from(app.querySelectorAll<HTMLElement>(".ind-legend, .maplibregl-ctrl-attrib"));
    const phone = matchMedia("(max-width: 720px)");
    const place = () => {
      el.style.bottom = "";
      if (!phone.matches) return;
      const a = app.getBoundingClientRect(), n = el.getBoundingClientRect();
      let top = Infinity;
      for (const b of below) {
        const r = b.getBoundingClientRect();
        if (r.height && r.right > n.left && r.left < n.right && r.bottom > n.top) top = Math.min(top, r.top);
      }
      if (top < n.bottom + 6) el.style.bottom = `${Math.round(a.bottom - top + 10)}px`;
    };
    place();
    const ro = new ResizeObserver(place);
    for (const b of below) ro.observe(b);
    ro.observe(app);
    return () => ro.disconnect();
  }, [show]);
  const seen = () => { setShow(false); try { localStorage.setItem(key, "1"); } catch { /* storage unavailable */ } };
  if (!show) return null;
  return (
    <div className="guide-hint" role="note" ref={ref}>
      <a href={m.guide} onClick={seen}>New to {m.name}? <b>See what it shows and how to use it</b></a>
      <button className="x" onClick={seen} aria-label="Dismiss">×</button>
    </div>
  );
}
