"use client";
import { useEffect, useState, type ReactNode } from "react";
import { THRESHOLDS, type Threshold } from "@/lib/types";
import { setUrlParams } from "@/lib/url";
import { useSort, type SortState } from "./SortTh";

/** Height-threshold switch (150 / 200 / 300 m) shared by the Countries and Cities tables.
 *  The choice is mirrored into ?min= so a view can be linked; 150 m is the default and leaves the URL clean. */
export function useThreshold(): [Threshold, (m: Threshold) => void] {
  const [min, setMin] = useState<Threshold>(150);
  useEffect(() => {
    const m = Number(new URLSearchParams(location.search).get("min"));
    if (m === 200 || m === 300) setMin(m);
  }, []);
  const pick = (m: Threshold) => {
    setMin(m);
    setUrlParams({ min: m === 150 ? null : String(m) });
  };
  return [min, pick];
}

/** The Countries and Cities tables' sort: a 200 m+ / 300 m+ sort falls back to Completed when the threshold hides that
 *  column (it is the same count then). */
export function useThresholdSort<K extends string>(keys: readonly K[], min: Threshold): SortState<K> {
  const sort = useSort<K>(keys, "completed" as K);
  const key = (sort.key === "c200" && min >= 200) || (sort.key === "c300" && min >= 300) ? "completed" as K : sort.key;
  return { ...sort, key, toggle: (k: K) => sort.toggle(k, key) };
}

/** League order: completed towers, most first, then name; places with only pipeline towers at the height come last,
 *  ordered by how much they have coming. Also the tie-break for every other sort. */
export const leagueOrder = (a: { completed: number; count: number; c: { name: string } }, b: { completed: number; count: number; c: { name: string } }) =>
  b.completed - a.completed || (a.completed === 0 ? b.count - a.count : 0) || a.c.name.localeCompare(b.c.name);

export function ThresholdSwitch({ min, pick, label }: { min: Threshold; pick: (m: Threshold) => void; label: string }) {
  return <ChipGroup ariaLabel="Minimum height" label={label} options={THRESHOLDS.map(m => [m, <>{m} m</>] as const)} value={min} onPick={pick} />;
}

/** A labelled row of chips, one of them on: the threshold switch here, and the skylines page's sort and zoom. */
export function ChipGroup<T extends string | number>({ className = "threshold", ariaLabel, label, options, value, onPick }: {
  className?: string; ariaLabel: string; label: string;
  /** each chip's value and text (anything after those is ignored) */
  options: readonly (readonly [T, ReactNode, ...unknown[]])[];
  value: T; onPick: (v: T) => void;
}) {
  return (
    <div className={className} role="group" aria-label={ariaLabel}>
      <span className="lbl" style={{ margin: 0 }}>{label}</span>
      <div className="chips">
        {options.map(([k, text]) => (
          <button key={k} type="button" className={"chip" + (k === value ? " on" : "")} aria-pressed={k === value} onClick={() => onPick(k)}>{text}</button>
        ))}
      </div>
    </div>
  );
}
