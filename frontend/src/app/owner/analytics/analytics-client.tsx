"use client";

import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { ownerFetch } from "@/lib/owner-fetch";
import { TablePagination } from "@/components/ui/table-pagination";

interface DestinationStats {
  name: string;
  slug: string;
  subtitle: string;
  trips: number;
  leads: number;
  converted: number;
  win_rate: number;
  booked_value: number;
}

/** Leads, bookings and booked value per destination, counted by the server. */
export function AnalyticsClient() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [rows, setRows] = useState<DestinationStats[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    if (search.trim()) params.set("q", search.trim());
    const timer = setTimeout(async () => {
      try {
        const res = await ownerFetch(`/api/v1/owner/analytics/destinations/?${params}`, { signal: controller.signal });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) throw new Error(json.message || "Couldn't load analytics.");
        setRows(json.data.items);
        setTotal(json.data.pagination.total);
        setError("");
      } catch (e) {
        if (controller.signal.aborted) return;
        setError(e instanceof Error && e.message ? e.message : "Couldn't load analytics.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search ? 300 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, page, pageSize]);

  return (
    <div className="p-3 sm:p-4">
      <div className="sa-3d-card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#ebebeb] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[13px] text-[#666666]">
            <span className="font-medium text-[#333333]">{total}</span> destinations, busiest first
          </p>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search destinations"
              placeholder="Search destinations"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="sa-3d-input w-full !pl-9 pr-3 py-1.5 text-base sm:text-[13px] min-h-[34px]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] text-[#333333]">
            <thead className="border-b border-[#ebebeb] text-xs">
              <tr>
                <th className="py-2.5 px-4">Destination</th>
                <th className="py-2.5 px-4 text-right">Trips</th>
                <th className="py-2.5 px-4 text-right">Leads</th>
                <th className="py-2.5 px-4 text-right">Booked</th>
                <th className="py-2.5 px-4 text-right">Win rate</th>
                <th className="py-2.5 px-4 text-right">Booked value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f1f1]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-[#737373]">
                    {loading ? "Loading…" : error || "No destinations match."}
                  </td>
                </tr>
              ) : (
                rows.map((d) => (
                  <tr key={d.slug || d.name}>
                    <td className="py-2.5 px-4">
                      <div className="font-medium">{d.name}</div>
                      {d.subtitle && <div className="text-xs text-[#737373] truncate max-w-[320px]">{d.subtitle}</div>}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums">{d.trips}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">{d.leads}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">{d.converted}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">{d.leads ? `${d.win_rate}%` : "–"}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums font-medium">{formatCurrency(d.booked_value)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          currentPage={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          itemLabel="destinations"
        />
      </div>
    </div>
  );
}
