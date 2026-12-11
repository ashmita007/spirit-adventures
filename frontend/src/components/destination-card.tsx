"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Compass } from "lucide-react";
import { Destination } from "@/lib/types";

interface DestinationCardProps {
  destination: Destination;
}

const FALLBACK_COVER =
  "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341327/spirit_adventures/shorts/coorg_mist_poster.jpg";

export default function DestinationCard({ destination }: DestinationCardProps) {
  const [loaded, setLoaded] = useState(false);
  const count = destination.trip_count || 0;

  return (
    <Link
      href={`/destinations/${destination.slug}`}
      className={cn(
        "group relative block aspect-[4/5] sm:aspect-[3/4] w-full sa-3d-card-dark sa-3d-card-interactive overflow-hidden",
        !loaded && "sa-shimmer"
      )}
    >
      {/* Background Image */}
      <Image
        src={destination.cover_image || destination.hero_image || FALLBACK_COVER}
        alt={destination.name}
        fill
        onLoad={() => setLoaded(true)}
        sizes="(max-width: 640px) 70vw, (max-width: 1024px) 50vw, 33vw"
        className={cn(
          "object-cover object-center group-hover:scale-[1.03] transition-[transform,opacity] duration-700 ease-out",
          loaded ? "opacity-100" : "opacity-0"
        )}
      />

      {/* Atmospheric Gradients */}
      <div className="absolute inset-0 bg-gradient-to-t from-brand-navy via-brand-navy/30 to-black/20 group-hover:via-brand-navy/40 transition-colors duration-300" />

      {/* Content Overlay */}
      <div className="absolute inset-0 p-6 flex flex-col justify-between z-10">
        {/* Top Tag */}
        <div className="flex justify-between items-center">
          <span className="sa-3d-badge border-white/30 bg-brand-navy/85 px-3 py-1 text-white text-[11px] font-bold">
            {count ? `${count} ${count === 1 ? "Adventure" : "Adventures"}` : "Explore"}
          </span>

          <div className="sa-3d-btn sa-3d-glass w-9 h-9 flex items-center justify-center">
            <Compass className="w-4 h-4 transition-transform duration-700 group-hover:rotate-180" aria-hidden />
          </div>
        </div>

        {/* Bottom Title & Action */}
        <div>
          <span className="text-[11px] font-bold text-brand-sky block mb-1">
            Region
          </span>
          <h3 className="font-display font-black text-2xl sm:text-3xl text-white tracking-wide uppercase leading-tight">
            {destination.name}
          </h3>
          {destination.subtitle && (
            <p className="text-xs text-slate-300 mt-1 line-clamp-1 font-light">
              {destination.subtitle}
            </p>
          )}

          <div className="sa-3d-btn sa-3d-glass mt-4 inline-flex items-center space-x-2 px-4 py-2 text-xs font-bold">
            <span>Explore Adventures</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </div>
        </div>
      </div>
    </Link>
  );
}
