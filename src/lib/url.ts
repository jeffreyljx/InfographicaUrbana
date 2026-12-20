/** Mirror a page's view into its address without a reload: each param is set, or removed where null (the default). */
export function setUrlParams(p: Record<string, string | null>) {
  const u = new URL(location.href);
  for (const [k, v] of Object.entries(p)) {
    if (v === null) u.searchParams.delete(k); else u.searchParams.set(k, v);
  }
  history.replaceState(null, "", u.toString());
}
