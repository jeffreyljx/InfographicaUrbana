"use client";
import { useCallback, useMemo } from "react";
import { norm } from "@/lib/client";
import { yearsSpan, TYPE_LABEL, type HistStates } from "@/lib/history";
import SearchBox from "./SearchBox";

const fold = (s: string) => norm(s).replace(/['’`ʻʼ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Find a state by any of its names (English, native, other spellings, Cliopatria's); picking one jumps to it. */
export default function HistorySearch({ st, onPick }: { st: HistStates | null; onPick: (owner: number) => void }) {
  const hay = useMemo(() => {
    if (!st) return [];
    const out: { i: number; key: string; name: string; alt: string }[] = [];
    for (let k = 0; k < st.count; k++) {
      if (!st.slug[k] || st.first[k] === null) continue;   // only states drawn on the map
      out.push({ i: k + 1, key: fold([st.name[k], ...st.alt[k]].join(" | ")), name: fold(st.name[k]), alt: st.alt[k].join(" ") });
    }
    return out;
  }, [st]);

  const search = useCallback((q: string) => {
    const n = fold(q);
    if (n.length < 2 || !st) return [];
    const terms = n.split(" ");
    const found = hay.filter(h => terms.every(t => h.key.includes(t)));
    const score = (h: (typeof hay)[number]) => (h.name === n ? 0 : h.name.startsWith(n) ? 1 : h.name.includes(n) ? 2 : 3);
    found.sort((a, b) => score(a) - score(b) || st.peak[b.i - 1] - st.peak[a.i - 1]);
    return found.slice(0, 12);
  }, [hay, st]);

  return (
    <SearchBox search={search} onPick={r => onPick(r.i)} itemKey={r => r.i} disabled={!st}
      placeholder={st ? "Search a state, empire, dynasty or culture…" : "Loading the states…"} label="Search states by name"
      item={r => {
        const k = r.i - 1, s = st!;   // results only exist once the states have loaded
        return <>
          <span className="rn"><i className="m-sw" style={{ background: s.colour[k] }} />{s.name[k]}</span>
          <span className="rm">{TYPE_LABEL[s.type[k]] ?? "State"} · {yearsSpan(s.first[k], s.last[k])}{r.alt ? <span className="muted"> · {r.alt.slice(0, 60)}</span> : null}</span>
        </>;
      }} />
  );
}
