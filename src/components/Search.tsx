"use client";
import { useCallback, useMemo } from "react";
import type { TowerIndex } from "@/lib/types";
import { norm } from "@/lib/client";
import SearchBox from "./SearchBox";
import { fmtHeight } from "@/lib/format";

type Hit = { id: number; name: string; h: number; city: string; district: string; key: string; nn: string };

export default function Search({ idx, onPick }: { idx: TowerIndex | null; onPick: (id: number) => void }) {
  const hay = useMemo<Hit[]>(() => idx ? idx.rows.map(r => ({ id: r[0], name: r[1], h: r[4], city: idx.cities[r[5]], district: idx.districts[r[6]][1], key: norm(r[1] + " " + idx.cities[r[5]] + " " + idx.districts[r[6]][1]), nn: norm(r[1]) })) : [], [idx]);

  const search = useCallback((q: string) => {
    const n = norm(q.trim());
    if (n.length < 2 || !hay.length) return [];
    const terms = n.split(/\s+/);
    const out = hay.filter(t => terms.every(term => t.key.includes(term)));
    // prefer name-prefix matches, then taller
    out.sort((a, b) => (a.nn.startsWith(n) ? 0 : 1) - (b.nn.startsWith(n) ? 0 : 1) || b.h - a.h);
    return out.slice(0, 10);
  }, [hay]);

  return (
    <SearchBox search={search} onPick={r => onPick(r.id)} itemKey={r => r.id} disabled={!idx} label="Search towers"
      placeholder={idx ? `Search ${idx.rows.length.toLocaleString("en-US")} towers, cities, districts…` : "Loading…"}
      item={r => <>
        <span className="rn">{r.name}</span>
        <span className="rm"><span className="place">{r.city}</span> · <span className="place">{r.district}</span> · {fmtHeight(r.h)}</span>
      </>} />
  );
}
