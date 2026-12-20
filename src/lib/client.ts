"use client";
import { decodeDetail, type TowerIndex, type TowerDetail, type DetailsFile } from "./types";
import { computeRanks, type Ranks } from "./ranks";

let indexPromise: Promise<TowerIndex> | null = null;
let ranks: Ranks | null = null;
export function loadIndex(): Promise<TowerIndex> {
  if (!indexPromise) indexPromise = fetch("/data/towers.json").then(r => r.json()).then((idx: TowerIndex) => { ranks = computeRanks(idx); return idx; });
  return indexPromise;
}
let detailsPromise: Promise<DetailsFile> | null = null;
export function loadDetails(): Promise<DetailsFile> {
  if (!detailsPromise) detailsPromise = fetch("/data/details.json").then(r => r.json());
  return detailsPromise;
}
export function detailFor(df: DetailsFile | null, id: number, name: string): TowerDetail | undefined {
  if (!df || !ranks) return undefined;
  return decodeDetail(id, name, df.rows[String(id)], { global: ranks.global.get(id) ?? 0, city: ranks.city.get(id) ?? 0, district: ranks.district.get(id) ?? 0 });
}

export function norm(s: string): string {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** A data file fetched the first time it is asked for (null if it can't be had); later calls share that fetch. */
export function fetchJsonOnce<T>(url: string): () => Promise<T | null> {
  let p: Promise<T | null> | null = null;
  return () => (p ??= fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null));
}
