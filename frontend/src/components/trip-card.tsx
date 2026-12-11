"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Heart, Star, Clock, MapPin, ArrowRight, Sparkles, MessageCircle } from "lucide-react";
import { Trip } from "@/lib/types";
import { formatCurrency, cn } from "@/lib/utils";
import { smartCase } from "@/lib/readable-text";
import { canPlayPreviews, cardVideoUrl, isVideoUrl } from "@/lib/media";
import { isPlainClick, openTripWithTransition } from "@/lib/view-transition";
import { SPOTLIGHT, trackSpotlight } from "@/components/motion/spotlight";
import { whatsappUrl, tripMessage } from "@/lib/whatsapp";

interface TripCardProps {
  trip: Trip;
  priority?: boolean;
}

const FALLBACK_COVER =
  "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341325/spirit_adventures/shorts/dandeli_rafting_poster.jpg";

const LOCAL_VIDEO_MAP: Record<string, string> = {
  "dandeli-river-rafting-jungle-expedition": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341176/spirit_adventures/shorts/dandeli_rafting.mp4",
  "gokarna-beach-cliff-trek": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341208/spirit_adventures/shorts/gokarna_beach.mp4",
  "coorg-tadiandamol-coffee-trail": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341227/spirit_adventures/shorts/coorg_mist.mp4",
  "chikmagalur-mullayanagiri-ridge-trek": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341233/spirit_adventures/shorts/chikmagalur_peak.mp4",
  "ooty-nilgiri-pine-forest-expedition": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341289/spirit_adventures/shorts/ooty_train.mp4",
  "wayanad-chembra-peak-waterfall-trail": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341310/spirit_adventures/shorts/wayanad_waterfall.mp4",
  "leh-ladakh-motorcycle-odyssey": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341157/spirit_adventures/hero/ladakh_bike.mp4",
  "kedarkantha-trek": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341160/spirit_adventures/hero/mountain_trek.mp4",
  "hampta-pass-trek": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341160/spirit_adventures/hero/mountain_trek.mp4",
  "kashmir-great-lakes-trek": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341162/spirit_adventures/nature/waterfall.mp4",
  "spiti-valley-road-trip": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341157/spirit_adventures/hero/ladakh_bike.mp4",
  "sandhan-valley-trek": "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341162/spirit_adventures/nature/waterfall.mp4",
};

const SAVED_KEY = "spirit_saved_trips";
/** Window event naming the trip card whose preview is playing, so the others stop. */
const ACTIVE_EVENT = "spirit:card-preview";

function readSaved(): number[] {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
  } catch {
    return [];
  }
}

export default function TripCard({ trip, priority = false }: TripCardProps) {
  const [isLiked, setIsLiked] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const difficultyColors = {
    EASY: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    MODERATE: "bg-sky-50 text-sky-700 border-sky-200/80",
    CHALLENGING: "bg-amber-50 text-amber-700 border-amber-200/80",
    DIFFICULT: "bg-rose-50 text-rose-700 border-rose-200/80",
  };

  const difficultyClass = difficultyColors[trip.difficulty] || difficultyColors.MODERATE;
  const rawVideo = trip.hero_video_url || LOCAL_VIDEO_MAP[trip.slug] || "";
  // Only direct video files can preview in a card (a YouTube link cannot)
  const videoSrc = isVideoUrl(rawVideo) ? rawVideo : "";
  const cover = trip.cover_image || FALLBACK_COVER;

  useEffect(() => {
    setIsLiked(readSaved().includes(trip.id));
  }, [trip.id]);

  // Video preview: on desktop while the mouse hovers the card; on phones and
  // tablets when the card settles in the middle of the screen. Only one card
  // plays at a time, using a ~640px / 600 kbps rendition.
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !videoSrc || !canPlayPreviews()) return;

    const start = () => {
      setHovering(true);
      window.dispatchEvent(new CustomEvent(ACTIVE_EVENT, { detail: trip.id }));
    };
    const stop = () => {
      setHovering(false);
      setVideoReady(false);
    };
    const onOtherActive = (e: Event) => {
      if ((e as CustomEvent<number>).detail !== trip.id) stop();
    };
    window.addEventListener(ACTIVE_EVENT, onOtherActive);

    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      el.addEventListener("pointerenter", start);
      el.addEventListener("pointerleave", stop);
      return () => {
        window.removeEventListener(ACTIVE_EVENT, onOtherActive);
        el.removeEventListener("pointerenter", start);
        el.removeEventListener("pointerleave", stop);
      };
    }

    // Touch: play once the card is mostly visible inside the middle band of the
    // screen for a moment (a fast flick past it loads nothing).
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (entry.intersectionRatio >= 0.6) timer = setTimeout(start, 350);
        else stop();
      },
      { rootMargin: "-15% 0px -15% 0px", threshold: [0, 0.6] }
    );
    io.observe(el);
    return () => {
      clearTimeout(timer);
      io.disconnect();
      window.removeEventListener(ACTIVE_EVENT, onOtherActive);
    };
  }, [videoSrc, trip.id]);

  const router = useRouter();

  const handleCardClick = (e: React.MouseEvent) => {
    // If user clicked heart button or any interactive element, do not trigger card push
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("a")) return;
    openTrip();
  };

  // The card photo grows into the trip page's hero (falls back to a normal navigation).
  const openTrip = () => openTripWithTransition(router, trip.slug, cardRef.current?.querySelector<HTMLElement>("[data-card-media]") ?? null);
  const onTripLink = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    openTrip();
  };

  const toggleSaved = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const saved = new Set(readSaved());
    if (saved.has(trip.id)) saved.delete(trip.id);
    else saved.add(trip.id);
    localStorage.setItem(SAVED_KEY, JSON.stringify([...saved]));
    setIsLiked(saved.has(trip.id));
  };

  return (
    <article
      ref={cardRef}
      onClick={handleCardClick}
      onPointerMove={trackSpotlight}
      className="group relative sa-3d-card sa-3d-card-interactive overflow-hidden flex flex-col h-full cursor-pointer select-none"
    >
      <span aria-hidden="true" className={SPOTLIGHT} />

      {/* Top Media Container Link */}
      <Link
        href={`/trips/${trip.slug}`}
        aria-label={`View ${trip.title}`}
        onClick={onTripLink}
        data-card-media
        className={cn("block relative aspect-[16/10] w-full overflow-hidden bg-slate-900 z-10", !imgLoaded && "sa-shimmer")}
      >
        <Image
          src={cover}
          alt={trip.title}
          fill
          priority={priority}
          sizes="(max-width: 640px) 70vw, (max-width: 1024px) 50vw, 33vw"
          onLoad={() => setImgLoaded(true)}
          className={cn(
            "object-cover object-center pointer-events-none transition-[opacity,transform] duration-700 ease-out group-hover:scale-[1.03]",
            imgLoaded ? "opacity-100" : "opacity-0"
          )}
        />

        {videoSrc && hovering && (
          <video
            ref={videoRef}
            src={cardVideoUrl(videoSrc)}
            muted
            loop
            playsInline
            autoPlay
            preload="auto"
            aria-hidden="true"
            onPlaying={() => setVideoReady(true)}
            className={cn(
              "absolute inset-0 w-full h-full object-cover object-center pointer-events-none transition-[opacity,transform] duration-700 ease-out group-hover:scale-[1.03]",
              videoReady ? "opacity-100" : "opacity-0"
            )}
          />
        )}

        {/* Top Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/30 pointer-events-none" />

        {/* Badges on Top */}
        <div className="absolute top-3.5 left-3.5 right-14 flex items-center z-10 pointer-events-none">
          <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
            {trip.is_bestseller && (
              <span className="inline-flex -rotate-6 items-center space-x-1 sa-3d-badge border-[#b45309] bg-gradient-to-b from-[#fde047] to-[#f59e0b] px-2.5 py-1 font-display text-[10px] font-black uppercase text-brand-navy transition-transform duration-300 group-hover:rotate-0 group-hover:scale-105">
                <Sparkles className="w-2.5 h-2.5" aria-hidden />
                <span>Bestseller</span>
              </span>
            )}
            {trip.category_name && (
              <span className="sa-3d-badge border-[#c2d7e8] bg-gradient-to-b from-white to-[#e7f2fa] px-2.5 py-1 text-brand-navy text-[10px] font-bold">
                {trip.category_name}
              </span>
            )}
          </div>
        </div>

        {/* Destination Chip on Bottom Left of Image */}
        <div className="sa-3d-badge border-white/25 bg-brand-navy/85 absolute bottom-3 left-3 flex items-center space-x-1.5 px-2.5 py-1 text-white text-xs font-semibold pointer-events-none">
          <MapPin className="w-3.5 h-3.5 text-brand-sky" aria-hidden />
          <span>{trip.destination_name || "Wilderness"}</span>
        </div>
      </Link>

      {/* Save button sits above the card link */}
      <button
        type="button"
        onClick={toggleSaved}
        aria-pressed={isLiked}
        aria-label={isLiked ? `Remove ${trip.title} from saved` : `Save ${trip.title}`}
        className={cn(
          "sa-3d-btn absolute top-2.5 right-2.5 z-40 w-10 h-10 flex items-center justify-center",
          isLiked
            ? "bg-gradient-to-b from-rose-500 to-rose-600 border-2 border-rose-800 text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_2px_0_#881337]"
            : "sa-3d-glass"
        )}
      >
        <Heart className={cn("w-4 h-4 transition-transform", isLiked && "fill-white text-white scale-110")} />
      </button>

      {/* Card Content Body */}
      <div className="p-5 sm:p-6 flex flex-col flex-grow justify-between z-10">
        <div>
          {/* Metadata Row: Duration, Difficulty & Rating */}
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2.5">
            <div className="flex items-center space-x-2 font-medium">
              <span className="inline-flex items-center space-x-1 text-slate-600 font-semibold">
                <Clock className="w-3.5 h-3.5 text-brand-ocean" />
                <span>{trip.duration_label}</span>
              </span>
              <span className="text-slate-300">•</span>
              <span className={cn("sa-3d-badge px-2.5 py-0.5 text-[10px] font-bold", difficultyClass)}>
                {trip.difficulty}
              </span>
            </div>

            {trip.rating && trip.reviews_count ? (
              <div
                className="sa-3d-badge flex items-center space-x-1 bg-gradient-to-b from-amber-50 to-amber-100 px-2.5 py-0.5 border-amber-300 text-amber-800 font-bold text-xs"
                aria-label={`Rated ${trip.rating} out of 5 from ${trip.reviews_count} reviews`}
              >
                <Star className="w-3 h-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                <span>{trip.rating}</span>
              </div>
            ) : null}
          </div>

          {/* Title */}
          <h3 className="font-display font-extrabold text-base sm:text-lg text-brand-navy leading-snug line-clamp-2 group-hover:text-brand-ocean transition-colors duration-200">
            <Link
              href={`/trips/${trip.slug}`}
              onClick={onTripLink}
              className="hover:text-brand-ocean focus-visible:outline-none transition-colors"
            >
              {smartCase(trip.title)}
            </Link>
          </h3>

          {/* Short Description */}
          <p className="mt-2 text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed font-normal">
            {trip.short_description}
          </p>
        </div>

        {/* Pricing & Dual 3D Tactile CTA Footer */}
        <div className="mt-5 pt-4 border-t border-slate-200/80 space-y-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Starting from</span>
              <div className="flex items-baseline space-x-2">
                <span className="font-display font-black text-xl text-brand-navy tabular-nums">
                  {formatCurrency(trip.price)}
                </span>
                {trip.original_price && (
                  <span className="text-xs text-slate-500 line-through font-medium tabular-nums">
                    {formatCurrency(trip.original_price)}
                  </span>
                )}
              </div>
            </div>

            {trip.original_price && trip.original_price > trip.price ? (
              <span className="sa-3d-badge border-[#ca8a04] bg-gradient-to-b from-[#ffe552] to-[#ffd60a] px-2.5 py-0.5 text-[10px] font-black text-brand-navy">
                Save {Math.round(((trip.original_price - trip.price) / trip.original_price) * 100)}%
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href={`/trips/${trip.slug}`}
              onClick={onTripLink}
              className="sa-3d-btn sa-3d-primary inline-flex min-h-11 items-center justify-center space-x-1.5 px-3 font-bold text-xs tracking-wide"
            >
              <span>Explore</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden />
            </Link>

            <a
              href={whatsappUrl(tripMessage(trip))}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="sa-3d-btn sa-3d-gold inline-flex min-h-11 items-center justify-center space-x-1.5 px-3 font-bold text-xs tracking-wide"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span>Book / Chat</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
