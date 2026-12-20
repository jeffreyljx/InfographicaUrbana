"use client";
import { useCallback, useMemo, useState } from "react";
import { norm } from "@/lib/client";
import { yearsSpan, typeLabel, loadAltNames, type HistStates } from "@/lib/history";
import SearchBox from "./SearchBox";

const fold = (s: string) => norm(s).replace(/['’`ʻʼ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Find a state by any of its names (English, native, other spellings, Cliopatria's); picking one jumps to it. */
export default function HistorySearch({ st, onPick }: { st: HistStates | null; onPick: (owner: number) => void }) {
  // the other names come in their own file, fetched when the box is first touched; until then it searches main names
  const [alt, setAlt] = useState<string[][] | null>(null);
  const wantAlt = () => { if (!alt) loadAltNames().then(setAlt, () => {}); };

  const hay = useMemo(() => {
    if (!st) return [];
    const out: { i: number; key: string; name: string; alt: string }[] = [];
    for (let k = 0; k < st.count; k++) {
      if (!st.slug[k] || st.first[k] === null) continue;   // only states drawn on the map
      const other = alt?.[k] ?? [];
      out.push({ i: k + 1, key: fold([st.name[k], ...other].join(" | ")), name: fold(st.name[k]), alt: other.join(" ") });
    }
    return out;
  }, [st, alt]);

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
    <SearchBox search={search} onPick={r => onPick(r.i)} itemKey={r => r.i} disabled={!st} onFirstUse={wantAlt}
      placeholder={st ? "Search a state, empire, dynasty or culture…" : "Loading the states…"} label="Search states by name"
      item={r => {
        const k = r.i - 1, s = st!;   // results only exist once the states have loaded
        return <>
          <span className="rn"><i className="m-sw" style={{ background: s.colour[k] }} />{s.name[k]}</span>
          <span className="rm">{typeLabel(s.type[k])} · {yearsSpan(s.first[k], s.last[k])}{r.alt ? <span className="muted"> · {r.alt.slice(0, 60)}</span> : null}</span>
        </>;
      }} />
  );
}
