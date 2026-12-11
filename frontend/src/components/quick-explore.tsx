"use client";

import React from "react";
import Link from "next/link";
import { Mountain, Tent, Waves, Snowflake, Sun, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface QuickExploreProps {
  activeCategory?: string;
  onSelectCategory?: (slug: string) => void;
  isFilterMode?: boolean;
}

export const CATEGORIES = [
  { name: "Treks", slug: "treks", icon: Mountain },
  { name: "Camping", slug: "camping", icon: Tent },
  { name: "Water", slug: "water", icon: Waves },
  { name: "Snow", slug: "snow", icon: Snowflake },
  { name: "Weekend", slug: "weekend", icon: Sun },
  { name: "Group Trips", slug: "group-trips", icon: Users },
];

export default function QuickExplore({
  activeCategory,
  onSelectCategory,
  isFilterMode = false,
}: QuickExploreProps) {
  return (
    <section className="py-8 sm:py-10 bg-white border-b border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 sm:mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-display text-brand-navy">What are you looking for?</h2>
          </div>
          {!isFilterMode && (
            <Link
              href="/trips"
              className="text-xs font-semibold uppercase tracking-wide text-brand-ocean hover:text-brand-navy transition inline-flex items-center space-x-1"
            >
              <span>View all categories</span>
            </Link>
          )}
        </div>

        {/* Horizontal Chips Scroller */}
        <div className="flex items-center space-x-3 overflow-x-auto no-scrollbar py-3 -mx-4 px-4 sm:mx-0 sm:px-0 scroll-smooth">
          {isFilterMode && (
            <button
              onClick={() => onSelectCategory && onSelectCategory("")}
              className={cn(
                "sa-3d-btn flex-shrink-0 px-5 py-2.5 text-xs",
                !activeCategory ? "sa-3d-navy" : "sa-3d-light"
              )}
            >
              All adventures
            </button>
          )}

          {CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.slug;

            if (isFilterMode && onSelectCategory) {
              return (
                <button
                  key={cat.slug}
                  onClick={() => onSelectCategory(isSelected ? "" : cat.slug)}
                  className={cn(
                    "sa-3d-btn flex-shrink-0 flex items-center space-x-2 px-5 py-2.5 text-xs",
                    isSelected ? "sa-3d-primary" : "sa-3d-light"
                  )}
                >
                  <cat.icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{cat.name}</span>
                </button>
              );
            }

            return (
              <Link
                key={cat.slug}
                href={`/trips?category=${cat.slug}`}
                className="sa-3d-btn sa-3d-light flex-shrink-0 flex items-center space-x-2 px-5 py-2.5 text-xs"
              >
                <cat.icon className="w-4 h-4 shrink-0 text-brand-ocean" aria-hidden="true" />
                <span>{cat.name}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
