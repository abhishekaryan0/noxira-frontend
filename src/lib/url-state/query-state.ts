export interface TableUrlDefaults {
  page?: number;
  limit: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
  filters?: Record<string, string>;
}

export interface TableUrlState {
  page: number;
  limit: number;
  search: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
  filters: Record<string, string>;
}

/**
 * Parse browser URLSearchParams into validated TableUrlState,
 * falling back to page defaults when omitted.
 * Supports clean `sort` / `order` as well as legacy `sortBy` / `sortOrder`.
 */
export function parseTableUrlState(
  searchString: string,
  defaults: TableUrlDefaults,
): TableUrlState {
  const sp = new URLSearchParams(searchString);

  const rawPage = Number(sp.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : defaults.page ?? 1;

  const rawLimit = Number(sp.get("limit"));
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100
      ? rawLimit
      : defaults.limit;

  const search = (sp.get("search") || "").trim();

  const sortBy = sp.get("sort") || sp.get("sortBy") || defaults.sortBy;
  const rawOrder = sp.get("order") || sp.get("sortOrder");
  const sortOrder: "asc" | "desc" =
    rawOrder === "asc" || rawOrder === "desc" ? rawOrder : defaults.sortOrder;

  const baseFilters = defaults.filters || {};
  const filters: Record<string, string> = { ...baseFilters };
  Object.keys(baseFilters).forEach((key) => {
    const val = sp.get(key);
    if (val !== null && val !== "") {
      filters[key] = val;
    }
  });

  return { page, limit, search, sortBy, sortOrder, filters };
}

/**
 * Serialize TableUrlState into a clean browser query string,
 * omitting all default, empty, null, and "all" values.
 * Returns "" when all state matches defaults (e.g. "/contacts").
 */
export function serializeCleanUrlQuery(
  state: TableUrlState,
  defaults: TableUrlDefaults,
): string {
  const params = new URLSearchParams();

  if (state.search.trim()) {
    params.set("search", state.search.trim());
  }

  const defaultFilters = defaults.filters || {};
  Object.entries(state.filters).forEach(([key, val]) => {
    const clean = (val ?? "").trim();
    if (!clean || clean === "all" || clean === "ALL") return;
    if (defaultFilters[key] === clean) return;
    params.set(key, clean);
  });

  const isDefaultSort =
    state.sortBy === defaults.sortBy && state.sortOrder === defaults.sortOrder;
  if (!isDefaultSort) {
    if (state.sortBy && state.sortBy !== defaults.sortBy) {
      params.set("sort", state.sortBy);
    }
    if (state.sortOrder !== defaults.sortOrder || state.sortBy !== defaults.sortBy) {
      params.set("order", state.sortOrder);
    }
  }

  if (state.limit !== defaults.limit) {
    params.set("limit", String(state.limit));
  }

  if (state.page > 1) {
    params.set("page", String(state.page));
  }

  const str = params.toString();
  return str ? `?${str}` : "";
}

/**
 * Translate TableUrlState into complete backend API query parameters.
 * Always includes page, limit, sortBy, sortOrder even when omitted from browser URL.
 */
export function serializeBackendApiQuery(state: TableUrlState): string {
  const params = new URLSearchParams();
  params.set("page", String(state.page));
  params.set("limit", String(state.limit));
  if (state.search.trim()) params.set("search", state.search.trim());
  if (state.sortBy) params.set("sortBy", state.sortBy);
  if (state.sortOrder) params.set("sortOrder", state.sortOrder);

  Object.entries(state.filters).forEach(([key, val]) => {
    const clean = (val ?? "").trim();
    if (clean && clean !== "all" && clean !== "ALL") {
      params.set(key, clean);
    }
  });

  return params.toString();
}
