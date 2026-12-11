"use client";

import React, { useState, useEffect, useTransition, useCallback, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  Search, X, Compass, Filter, 
  ArrowUpDown, Check, RotateCcw
} from "lucide-react";

import TripCard from "@/components/trip-card";
import { Trip, Destination, Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/select";

interface TripsExplorerProps {
  initialTrips: Trip[];
  destinations: Destination[];
  categories: Category[];
  initialCategory?: string;
  initialDestination?: string;
  initialDifficulty?: string;
  initialSearch?: string;
}

export default function TripsExplorer({
  initialTrips,
  destinations,
  categories,
  initialCategory = "",
  initialDestination = "",
  initialDifficulty = "",
  initialSearch = "",
}: TripsExplorerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(initialSearch || searchParams.get("search") || "");
  const [category, setCategory] = useState(initialCategory || searchParams.get("category") || "");
  const [destination, setDestination] = useState(initialDestination || searchParams.get("destination") || "");
  const [difficulty, setDifficulty] = useState(initialDifficulty || searchParams.get("difficulty") || "");
  const [sortBy, setSortBy] = useState<string>("featured");

  const [trips, setTrips] = useState<Trip[]>(initialTrips);
  const [isLoading, setIsLoading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const isInitialSearchMount = useRef(true);

  // Function to query backend API with active filter state
  const fetchFilteredTrips = useCallback(async (
    catVal: string,
    destVal: string,
    diffVal: string,
    searchVal: string
  ) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (catVal) params.set("category", catVal);
      if (destVal) params.set("destination", destVal);
      if (diffVal) params.set("difficulty", diffVal);
      if (searchVal) params.set("search", searchVal);

      const queryString = params.toString();
      const apiUrl = `/api/v1/trips/${queryString ? `?${queryString}` : ""}`;

      const res = await fetch(apiUrl, {
        headers: { "Accept": "application/json" },
      });

      if (res.ok) {
        const json = await res.json();
        const data = json.data || json;
        if (Array.isArray(data)) {
          setTrips(data);
        }
      }
    } catch (err) {
      console.error("Failed to fetch filtered trips:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Update browser URL query params without reloading
  const updateUrlParams = useCallback((
    catVal: string,
    destVal: string,
    diffVal: string,
    searchVal: string
  ) => {
    const params = new URLSearchParams();
    if (catVal) params.set("category", catVal);
    if (destVal) params.set("destination", destVal);
    if (diffVal) params.set("difficulty", diffVal);
    if (searchVal) params.set("search", searchVal);

    const newUrl = params.toString() ? `/trips?${params.toString()}` : "/trips";
    window.history.replaceState(null, "", newUrl);
  }, []);

  // Debounced live search: auto-queries as the user types
  useEffect(() => {
    if (isInitialSearchMount.current) {
      isInitialSearchMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      updateUrlParams(category, destination, difficulty, search.trim());
      fetchFilteredTrips(category, destination, difficulty, search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search, category, destination, difficulty, updateUrlParams, fetchFilteredTrips]);

  // Handle Search Input submit / change
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateUrlParams(category, destination, difficulty, search.trim());
    fetchFilteredTrips(category, destination, difficulty, search.trim());
  };

  const handleCategorySelect = (slug: string) => {
    const newCategory = category === slug ? "" : slug;
    setCategory(newCategory);
    updateUrlParams(newCategory, destination, difficulty, search.trim());
    fetchFilteredTrips(newCategory, destination, difficulty, search.trim());
  };

  const handleDestinationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDest = e.target.value;
    setDestination(newDest);
    updateUrlParams(category, newDest, difficulty, search.trim());
    fetchFilteredTrips(category, newDest, difficulty, search.trim());
  };

  const handleDifficultyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDiff = e.target.value;
    setDifficulty(newDiff);
    updateUrlParams(category, destination, newDiff, search.trim());
    fetchFilteredTrips(category, destination, newDiff, search.trim());
  };

  const handleResetFilters = () => {
    setSearch("");
    setCategory("");
    setDestination("");
    setDifficulty("");
    setSortBy("featured");
    updateUrlParams("", "", "", "");
    fetchFilteredTrips("", "", "", "");
  };

  // Sort trips client-side after backend filtering
  const sortedTrips = [...trips].sort((a, b) => {
    if (sortBy === "price_asc") return a.price - b.price;
    if (sortBy === "price_desc") return b.price - a.price;
    if (sortBy === "duration_asc") return (a.duration_days || 0) - (b.duration_days || 0);
    if (sortBy === "rating") return (b.rating || 5.0) - (a.rating || 5.0);
    return 0; // default featured / backend ordering
  });

  // Re-animate the result cards whenever filters/sort change the list
  const gridRef = useRef<HTMLDivElement>(null);
  const resultKey = sortedTrips.map((t) => t.id).join(",");
  useGSAP(
    () => {
      if (!gridRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.fromTo(
        gridRef.current.querySelectorAll("[data-explorer-card]"),
        { opacity: 0, y: 40, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: "expo.out", stagger: 0.07, clearProps: "transform" }
      );
    },
    { dependencies: [resultKey, sortBy], scope: gridRef }
  );

  const hasActiveFilters = Boolean(category || destination || difficulty || search);

  return (
    <div className="w-full space-y-5 sm:space-y-8">
      {/* 1. Universal Search & Category Console (Mobile & Desktop) */}
      <div className="sa-3d-card p-4 sm:p-6">
        <form onSubmit={handleSearchSubmit} className="sa-3d-input rounded-full px-2 py-1.5 relative flex items-center">
          <div className="pl-2.5 sm:pl-3 text-slate-400">
            <Search className="w-5 h-5 text-brand-ocean" />
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Gokarna, Dandeli, Kedarkantha…"
            aria-label="Search adventures"
            enterKeyHint="search"
            className="w-full bg-transparent px-3 sm:px-4 py-2 sm:py-2.5 text-sm text-brand-navy placeholder:text-slate-400 focus:outline-none font-medium"
          />

          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                updateUrlParams(category, destination, difficulty, "");
                fetchFilteredTrips(category, destination, difficulty, "");
              }}
              className="sa-3d-btn sa-3d-light p-1.5 mr-2 text-slate-500"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="submit"
            className="sa-3d-btn sa-3d-primary flex-shrink-0 inline-flex items-center space-x-1.5 min-h-[42px] px-4 sm:px-7 py-2 sm:py-3 text-xs sm:text-sm tracking-wide"
          >
            <Search className="w-4 h-4 sm:hidden" />
            <span className="hidden sm:inline">Search Adventures</span>
          </button>
        </form>

        {/* Category Quick-Filter 3D Pills (swipeable on mobile, matching kashiiupdatez batch rail) */}
        {categories.length > 0 && (
          <div className="mt-3 -mx-1 px-1 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap">
            <button
              type="button"
              onClick={() => handleCategorySelect("")}
              className={cn(
                "sa-3d-btn shrink-0 min-h-[40px] px-4 py-1.5 text-xs",
                !category ? "sa-3d-navy !text-[#ffd60a]" : "sa-3d-light"
              )}
            >
              All Categories
            </button>
            {categories.map((cat) => {
              const active = category === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategorySelect(cat.slug)}
                  className={cn(
                    "sa-3d-btn shrink-0 min-h-[40px] px-4 py-1.5 text-xs",
                    active ? "sa-3d-navy !text-[#ffd60a]" : "sa-3d-light"
                  )}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}

        {/* 2. Dropdown Filters: Horizontal pill strip on phones (no text truncation!), 3-col grid on sm+ */}
        <div className="mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-slate-200/70 flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1.5 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible">
          {/* Destination Dropdown */}
          <div className="relative shrink-0 min-w-[132px] sm:min-w-0">
            <label htmlFor="f-dest" className="sr-only sm:not-sr-only sm:block text-[11px] font-bold text-slate-500 mb-1.5">
              Destination
            </label>
            <Select
              id="f-dest"
              value={destination}
              onChange={handleDestinationChange}
              className="sa-3d-btn sa-3d-light w-full min-h-[44px] sm:min-h-[42px] px-3.5 sm:px-4 py-2 text-xs font-bold text-brand-navy"
            >
              <option value="">All places</option>
              {destinations.map((d) => (
                <option key={d.id} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Difficulty Dropdown */}
          <div className="relative shrink-0 min-w-[132px] sm:min-w-0">
            <label htmlFor="f-diff" className="sr-only sm:not-sr-only sm:block text-[11px] font-bold text-slate-500 mb-1.5">
              Difficulty
            </label>
            <Select
              id="f-diff"
              value={difficulty}
              onChange={handleDifficultyChange}
              className="sa-3d-btn sa-3d-light w-full min-h-[44px] sm:min-h-[42px] px-3.5 sm:px-4 py-2 text-xs font-bold text-brand-navy"
            >
              <option value="">Any level</option>
              <option value="easy">Easy / Beginners</option>
              <option value="moderate">Moderate</option>
              <option value="challenging">Challenging / High Altitude</option>
            </Select>
          </div>

          {/* Sort By Dropdown */}
          <div className="relative shrink-0 min-w-[136px] sm:min-w-0">
            <label htmlFor="f-sort" className="sr-only sm:not-sr-only sm:block text-[11px] font-bold text-slate-500 mb-1.5">
              Sort By
            </label>
            <Select
              id="f-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="sa-3d-btn sa-3d-light w-full min-h-[44px] sm:min-h-[42px] px-3.5 sm:px-4 py-2 text-xs font-bold text-brand-navy"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="duration_asc">Duration: Shortest First</option>
              <option value="rating">Highest Rated</option>
            </Select>
          </div>
        </div>
      </div>

      {/* 4. Active Filters Bar & Result Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
        <div className="flex items-center space-x-2">
          <span className="text-sm font-bold text-brand-navy">
            {isLoading ? "Searching backend..." : `Showing ${sortedTrips.length} ${sortedTrips.length === 1 ? "Adventure" : "Adventures"}`}
          </span>

          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="sa-3d-btn sa-3d-light inline-flex items-center space-x-1.5 px-3.5 py-1.5 text-xs ml-2"
            >
              <RotateCcw className="w-3 h-3 text-brand-ocean" />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>

        {/* Active Filter Tags */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2">
            {category && (
              <span className="sa-3d-badge inline-flex items-center space-x-1 px-3 py-1 bg-gradient-to-b from-white to-[#e7f2fa] text-brand-ocean text-[11px] font-bold border-[#c2d7e8]">
                <span>Category: {category}</span>
                <button
                  onClick={() => handleCategorySelect("")}
                  className="hover:text-red-500"
                  aria-label="Remove category filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {destination && (
              <span className="sa-3d-badge inline-flex items-center space-x-1 px-3 py-1 bg-gradient-to-b from-white to-[#e7f2fa] text-brand-ocean text-[11px] font-bold border-[#c2d7e8]">
                <span>Destination: {destination}</span>
                <button
                  onClick={() => {
                    setDestination("");
                    updateUrlParams(category, "", difficulty, search);
                    fetchFilteredTrips(category, "", difficulty, search);
                  }}
                  className="hover:text-red-500"
                  aria-label="Remove destination filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {difficulty && (
              <span className="sa-3d-badge inline-flex items-center space-x-1 px-3 py-1 bg-gradient-to-b from-white to-[#e7f2fa] text-brand-ocean text-[11px] font-bold border-[#c2d7e8]">
                <span>Difficulty: {difficulty}</span>
                <button
                  onClick={() => {
                    setDifficulty("");
                    updateUrlParams(category, destination, "", search);
                    fetchFilteredTrips(category, destination, "", search);
                  }}
                  className="hover:text-red-500"
                  aria-label="Remove difficulty filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {search && (
              <span className="sa-3d-badge inline-flex items-center space-x-1 px-3 py-1 bg-gradient-to-b from-white to-[#e7f2fa] text-brand-ocean text-[11px] font-bold border-[#c2d7e8]">
                <span>Search: &ldquo;{search}&rdquo;</span>
                <button
                  onClick={() => {
                    setSearch("");
                    updateUrlParams(category, destination, difficulty, "");
                    fetchFilteredTrips(category, destination, difficulty, "");
                  }}
                  className="hover:text-red-500"
                  aria-label="Remove search keyword"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      {/* 5. Trips Grid / Loading Shimmer / Empty State */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 py-6" aria-busy="true" aria-label="Loading adventures">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="rounded-3xl overflow-hidden border border-slate-200/70 bg-white">
              <div className="aspect-[16/10] sa-shimmer" />
              <div className="p-5 sm:p-6 space-y-3 animate-pulse">
                <div className="h-3 w-1/3 rounded-full bg-slate-100" />
                <div className="h-5 w-4/5 rounded-full bg-slate-200" />
                <div className="h-3 w-full rounded-full bg-slate-100" />
                <div className="h-3 w-2/3 rounded-full bg-slate-100" />
                <div className="pt-4 mt-2 border-t border-slate-100 flex justify-between">
                  <div className="h-6 w-24 rounded-full bg-slate-200" />
                  <div className="h-8 w-20 rounded-full bg-slate-100" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : sortedTrips.length > 0 ? (
        <div ref={gridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedTrips.map((trip, idx) => (
            <div key={trip.id} className="w-full" data-explorer-card>
              <TripCard trip={trip} priority={idx < 3} />
            </div>
          ))}
        </div>
      ) : (
        <div className="sa-3d-card text-center py-20 px-4">
          <Compass className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="font-display font-bold text-lg text-brand-navy">
            No matching adventures found
          </h3>
          <p className="text-slate-500 text-sm mt-1 max-w-sm mx-auto">
            Try adjusting your search keyword, category, or destination filter.
          </p>
          <button
            onClick={handleResetFilters}
            className="sa-3d-btn sa-3d-navy inline-flex items-center space-x-2 mt-5 px-6 py-2.5 text-xs uppercase tracking-wide"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All Filters</span>
          </button>
        </div>
      )}
    </div>
  );
}
