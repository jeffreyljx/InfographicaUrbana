"use client";
import { useCallback, useMemo } from "react";
import { fold, stationLabel, type MetroData } from "@/lib/metro";
import type { MetroPick } from "./MetroPanel";
import SearchBox from "./SearchBox";

/** key: what a query is matched against; head: the title folded, filled in the first time a search ranks the hit */
type Hit = { pick: MetroPick; title: string; head?: string; sub: string; colour?: string; key: string; rank: number };
const headOf = (h: Hit) => h.head ??= fold(h.title);
const KIND = { system: "System", line: "Line", station: "Station" } as const;

/** Search the metro map: cities and systems, lines, and stations (by their English or local name). */
export default function MetroSearch({ data, onPick }: { data: MetroData | null; onPick: (p: MetroPick) => void }) {
  const hay = useMemo<Hit[]>(() => {
    if (!data) return [];
    const out: Hit[] = [];
    for (const s of data.systems) out.push({ pick: { kind: "system", i: s.i }, title: s.name, sub: `${s.city}, ${s.country}`, key: fold(`${s.name} ${s.city} ${s.country}`), rank: 0 });
    for (const l of data.lines) {
      const s = data.systems[l.sys];
      out.push({ pick: { kind: "line", i: l.i }, title: l.name, sub: `${s.city} · ${s.name}`, colour: l.colour, key: fold(`${l.name} ${l.local} ${s.city} ${s.name}`), rank: 1 });
    }
    for (const st of data.stations) {
      const s = data.systems[st.sys];
      out.push({ pick: { kind: "station", i: st.i }, title: stationLabel(st), sub: `${st.en && st.en !== st.name ? st.name + " · " : ""}${s.city}`, colour: data.lines[st.lines[0][0]].colour, key: fold(`${st.en} ${st.name} ${s.city}`), rank: 2 });
    }
    return out;
  }, [data]);

  const search = useCallback((q: string) => {
    const n = fold(q);
    if (n.length < 2 || !hay.length) return [];
    const terms = n.split(" ");
    const found = hay.filter(h => terms.every(t => h.key.includes(t)));
    found.sort((a, b) => (headOf(a).startsWith(n) ? 0 : 1) - (headOf(b).startsWith(n) ? 0 : 1) || a.rank - b.rank || a.title.length - b.title.length);
    return found.slice(0, 12);
  }, [hay]);

  return (
    <SearchBox search={search} onPick={h => onPick(h.pick)} itemKey={r => `${r.pick.kind}${r.pick.i}`} disabled={!data}
      placeholder={data ? "Search a city, line or station…" : "Loading the metro map…"} label="Search metro systems, lines and stations"
      item={r => <>
        <span className="rn">{r.colour && <i className="m-sw" style={{ background: r.colour }} />}{r.title}</span>
        <span className="rm">{KIND[r.pick.kind]} · <span className="place">{r.sub}</span></span>
      </>} />
  );
}
