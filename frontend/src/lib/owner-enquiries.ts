"use client";

import { useCallback, useEffect, useState } from "react";
import { ownerFetch } from "@/lib/owner-fetch";
import type { OwnerEnquiry, OwnerOverviewData } from "@/lib/api";

export interface OwnerEnquiryFilters {
  q?: string;
  status?: string;
  priority?: string;
  destination?: string;
}

interface Pagination {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

const SEARCH_DELAY_MS = 300;

/** Query string for /owner/enquiries/ and its CSV export. "ALL" and blanks are left out. */
export function ownerEnquiryQuery(filters: OwnerEnquiryFilters, extra: Record<string, number> = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    const v = (value || "").trim();
    if (v && v !== "ALL") params.set(key, v);
  }
  for (const [key, value] of Object.entries(extra)) params.set(key, String(value));
  return params.toString();
}

/** Downloads every lead matching the filters as CSV, built by the server. */
export async function downloadOwnerEnquiriesCsv(filters: OwnerEnquiryFilters): Promise<boolean> {
  const query = ownerEnquiryQuery(filters);
  try {
    const res = await ownerFetch(`/api/v1/owner/enquiries/export/${query ? `?${query}` : ""}`);
    if (!res.ok) return false;
    const url = URL.createObjectURL(await res.blob());
    const name = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] || "spirit-leads.csv";
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

/** Fresh dashboard totals after a lead changes stage. Null if the server can't be reached. */
export async function fetchOwnerMetrics(): Promise<OwnerOverviewData["metrics"] | null> {
  try {
    const res = await ownerFetch("/api/v1/owner/overview/");
    const json = await res.json().catch(() => ({}));
    return res.ok && json.success ? json.data.metrics : null;
  } catch {
    return null;
  }
}

/**
 * One page of owner leads, searched, filtered and paginated by the server.
 * Typing in search waits briefly before asking; older answers never overwrite newer ones.
 */
export function useOwnerEnquiries(filters: OwnerEnquiryFilters, page: number, pageSize: number) {
  const [items, setItems] = useState<OwnerEnquiry[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const query = ownerEnquiryQuery(filters, { page, page_size: pageSize });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await ownerFetch(`/api/v1/owner/enquiries/?${query}`, { signal: controller.signal });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) throw new Error(json.message || "Couldn't load leads.");
        if (controller.signal.aborted) return;
        setItems(json.data.items);
        setPagination(json.data.pagination);
        setError("");
      } catch (e) {
        if (controller.signal.aborted) return;
        setError(e instanceof Error && e.message ? e.message : "Couldn't load leads.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, filters.q ? SEARCH_DELAY_MS : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, filters.q, reloadKey]);

  /** Change one row in place after a save, without asking the server again. */
  const patchItem = useCallback((id: number, change: Partial<OwnerEnquiry>) => {
    setItems((rows) => rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
  }, []);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return { items, total: pagination?.total ?? 0, loading, error, patchItem, reload };
}
