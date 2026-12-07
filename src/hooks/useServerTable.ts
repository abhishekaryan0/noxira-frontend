"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { apiRequest } from "@/lib/api-client";
import {
  parseTableUrlState,
  serializeBackendApiQuery,
  serializeCleanUrlQuery,
  type TableUrlDefaults,
} from "@/lib/url-state/query-state";

export interface ServerPaginationMeta {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

interface UseServerTableOptions {
  endpoint: string;
  defaultSortBy?: string;
  defaultSortOrder?: "asc" | "desc";
  defaultLimit?: number;
  initialFilters?: Record<string, string>;
  syncUrl?: boolean;
  enabled?: boolean;
}

export function useServerTable<T = any>({
  endpoint,
  defaultSortBy = "createdAt",
  defaultSortOrder = "desc",
  defaultLimit = 10,
  initialFilters = {},
  syncUrl = true,
  enabled = true,
}: UseServerTableOptions) {
  const defaults = useMemo<TableUrlDefaults>(
    () => ({
      page: 1,
      limit: defaultLimit,
      sortBy: defaultSortBy,
      sortOrder: defaultSortOrder,
      filters: initialFilters,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [defaultLimit, defaultSortBy, defaultSortOrder],
  );

  const initialState = useMemo(() => {
    if (typeof window === "undefined" || !syncUrl) {
      return parseTableUrlState("", defaults);
    }
    return parseTableUrlState(window.location.search, defaults);
  }, [defaults, syncUrl]);

  const [page, setPageState] = useState<number>(initialState.page);
  const [limit, setLimitState] = useState<number>(initialState.limit);
  const [search, setSearchState] = useState<string>(initialState.search);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialState.search);
  const [sortBy, setSortBy] = useState<string>(initialState.sortBy);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">(initialState.sortOrder);
  const [filters, setFilters] = useState<Record<string, string>>(initialState.filters);

  const [data, setData] = useState<T[]>([]);
  const [pagination, setPagination] = useState<ServerPaginationMeta>({
    page: 1,
    limit: defaultLimit,
    totalRecords: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isPopStateRef = useRef(false);
  const pendingHistoryModeRef = useRef<"push" | "replace">("replace");

  // Debounce search input (300ms) using replace-style URL updates
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Listen to browser Back / Forward navigation
  useEffect(() => {
    if (!syncUrl || typeof window === "undefined") return;
    const onPopState = () => {
      isPopStateRef.current = true;
      const parsed = parseTableUrlState(window.location.search, defaults);
      setPageState(parsed.page);
      setLimitState(parsed.limit);
      setSearchState(parsed.search);
      setDebouncedSearch(parsed.search);
      setSortBy(parsed.sortBy);
      setSortOrder(parsed.sortOrder);
      setFilters(parsed.filters);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [defaults, syncUrl]);

  const setPage = useCallback((newPage: number) => {
    pendingHistoryModeRef.current = "push";
    setPageState(newPage);
  }, []);

  const setSearch = useCallback((value: string) => {
    pendingHistoryModeRef.current = "replace";
    setSearchState(value);
    setPageState(1);
  }, []);

  const setLimit = useCallback((newLimit: number) => {
    pendingHistoryModeRef.current = "push";
    setLimitState(newLimit);
    setPageState(1);
  }, []);

  const setFilter = useCallback((key: string, value: string) => {
    pendingHistoryModeRef.current = "push";
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPageState(1);
  }, []);

  const clearFilters = useCallback(() => {
    pendingHistoryModeRef.current = "push";
    setSearchState("");
    setDebouncedSearch("");
    setFilters(defaults.filters || {});
    setSortBy(defaults.sortBy);
    setSortOrder(defaults.sortOrder);
    setLimitState(defaults.limit);
    setPageState(1);
  }, [defaults]);

  const toggleSort = useCallback(
    (columnKey: string) => {
      pendingHistoryModeRef.current = "push";
      if (sortBy === columnKey) {
        setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setSortBy(columnKey);
        setSortOrder("asc");
      }
      setPageState(1);
    },
    [sortBy],
  );

  const fetchData = useCallback(async () => {
    if (!enabled) return;

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    const currentState = {
      page,
      limit,
      search: debouncedSearch,
      sortBy,
      sortOrder,
      filters,
    };

    if (syncUrl && typeof window !== "undefined") {
      if (isPopStateRef.current) {
        isPopStateRef.current = false;
      } else {
        const cleanQuery = serializeCleanUrlQuery(currentState, defaults);
        const nextUrl = `${window.location.pathname}${cleanQuery}`;
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (nextUrl !== currentUrl) {
          if (pendingHistoryModeRef.current === "push") {
            window.history.pushState(null, "", nextUrl);
          } else {
            window.history.replaceState(null, "", nextUrl);
          }
        }
        pendingHistoryModeRef.current = "replace";
      }
    }

    const backendQuery = serializeBackendApiQuery(currentState);

    try {
      const res = await apiRequest<T[]>(`${endpoint}?${backendQuery}`, {
        signal: controller.signal,
        cache: "no-store",
      });

      if (controller.signal.aborted) return;

      if (res.success && Array.isArray(res.data)) {
        setData(res.data);
        if (res.meta?.pagination) {
          setPagination(res.meta.pagination);
        } else {
          setPagination({
            page,
            limit,
            totalRecords: res.data.length,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: page > 1,
          });
        }
      } else {
        setError(res.error || "Failed to load records");
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setError(err?.message || "Network error while loading records");
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [
    enabled,
    endpoint,
    page,
    limit,
    debouncedSearch,
    sortBy,
    sortOrder,
    filters,
    syncUrl,
    defaults,
  ]);

  useEffect(() => {
    fetchData();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchData]);

  return {
    data,
    pagination,
    isLoading,
    error,
    refetch: fetchData,
    page,
    setPage,
    limit,
    setLimit,
    search,
    setSearch,
    filters,
    setFilter,
    clearFilters,
    sortBy,
    sortOrder,
    toggleSort,
  };
}
