"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

/**
 * The search box at the top left of each map (ScraperMap, TransitMap, CartaHistoria): the list opens as you type, the
 * arrow keys and Enter pick from it, a click picks too, and Escape or a click elsewhere closes it. `search` gives the
 * results for the typed text, best first; keep it stable (useCallback), as it reruns whenever it changes.
 */
export default function SearchBox<T>({ search, onPick, placeholder, label, disabled, itemKey, item, onFirstUse }: {
  search: (q: string) => T[];
  onPick: (r: T) => void;
  placeholder: string;
  label: string;
  disabled: boolean;
  itemKey: (r: T) => string | number;
  /** a result's two lines in the list (.rn and .rm) */
  item: (r: T) => ReactNode;
  /** called whenever the box is touched (focus, typing, pointer down), so a caller can fetch more to search on first use */
  onFirstUse?: () => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const results = useMemo(() => search(q), [search, q]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h);
  }, []);
  const pick = (r: T) => { onPick(r); setOpen(false); setQ(""); };

  return (
    <div className="search" ref={box}>
      <input
        type="search" placeholder={placeholder} value={q}
        onChange={e => { setQ(e.target.value); setOpen(true); onFirstUse?.(); }} onFocus={() => { setOpen(true); onFirstUse?.(); }} onPointerDown={onFirstUse}
        onKeyDown={e => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && results[active]) pick(results[active]);
          else if (e.key === "Escape") setOpen(false);
        }}
        aria-label={label} disabled={disabled}
      />
      {open && results.length > 0 && (
        <ul className="results" role="listbox">
          {results.map((r, i) => (
            <li key={itemKey(r)} role="option" aria-selected={i === active} className={i === active ? "active" : ""} onMouseDown={() => pick(r)}>{item(r)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
