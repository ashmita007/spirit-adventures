"use client";

import { ownerFetch } from "@/lib/owner-fetch";
import React, { useState } from "react";
import MediaUploadButton from "@/components/owner/media-upload-button";
import Image from "next/image";
import Link from "next/link";
import { 
  Mountain, Plus, Edit3, Trash2, Save, X, Video, MapPin, 
  CheckCircle2, Clock, Footprints, Utensils, Home, ArrowRight,
  Layers, Check, Eye, ExternalLink, Star
} from "lucide-react";
import { OwnerOverviewData, TripSummary, updateTripConfig } from "@/lib/api";
import { Trip, TripItinerary } from "@/lib/types";
import { formatCurrency, cn } from "@/lib/utils";
import { TablePagination } from "@/components/ui/table-pagination";
import { Select } from "@/components/ui/select";

const AVAILABLE_LOCAL_VIDEOS = [
  { label: "Dandeli Kali River Rafting", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341176/spirit_adventures/shorts/dandeli_rafting.mp4", poster: "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341325/spirit_adventures/shorts/dandeli_rafting_poster.jpg", region: "Karnataka" },
  { label: "Gokarna Coastal Trail & Om Beach", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341208/spirit_adventures/shorts/gokarna_beach.mp4", poster: "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341326/spirit_adventures/shorts/gokarna_beach_poster.jpg", region: "Karnataka" },
  { label: "Coorg Misty Coffee Highlands", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341227/spirit_adventures/shorts/coorg_mist.mp4", poster: "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341327/spirit_adventures/shorts/coorg_mist_poster.jpg", region: "Karnataka" },
  { label: "Chikmagalur Mullayanagiri Clouds", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341233/spirit_adventures/shorts/chikmagalur_peak.mp4", poster: "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341328/spirit_adventures/shorts/chikmagalur_peak_poster.jpg", region: "Karnataka" },
  { label: "Ooty Nilgiri Mountain Train & Pines", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341289/spirit_adventures/shorts/ooty_train.mp4", poster: "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341329/spirit_adventures/shorts/ooty_train_poster.jpg", region: "Tamil Nadu" },
  { label: "Wayanad Chembra Peak & Heart Lake", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341310/spirit_adventures/shorts/wayanad_waterfall.mp4", poster: "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341330/spirit_adventures/shorts/wayanad_waterfall_poster.jpg", region: "Kerala" },
  { label: "Ladakh Himalayan Motorcycle Pass", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341157/spirit_adventures/hero/ladakh_bike.mp4", poster: "https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80", region: "Himalayas" },
  { label: "Kedarkantha Alpine Snow Summit", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341160/spirit_adventures/hero/mountain_trek.mp4", poster: "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80", region: "Uttarakhand" },
  { label: "Western Ghats Waterfall Plunge", value: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341162/spirit_adventures/nature/waterfall.mp4", poster: "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341314/spirit_adventures/hero/maldives_travel_poster.jpg", region: "Western Ghats" },
];

export default function PackagesClientPage({ initialData }: { initialData: OwnerOverviewData }) {
  const [data, setData] = useState<OwnerOverviewData>(initialData);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [editorTab, setEditorTab] = useState<"itinerary" | "general" | "media" | "inclusions">("itinerary");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSearchChange = (val: string) => {
    setSearchTerm(val);
    setCurrentPage(1);
  };

  const filteredTrips = data.trips.filter((t) => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return t.title.toLowerCase().includes(s) || t.destination_name.toLowerCase().includes(s);
  });

  const paginatedTrips = filteredTrips.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Placeholder content, only used if the real trip can't be loaded
  const buildTemplateTrip = (summary: TripSummary): Trip => {
    const isSouthIndia = ["Dandeli", "Gokarna", "Coorg", "Chikmagalur", "Ooty", "Wayanad"].some(r => summary.destination_name.includes(r));
    
    const fullTrip: Trip = {
      id: summary.id,
      title: summary.title,
      slug: summary.slug,
      destination_name: summary.destination_name,
      destination_slug: summary.slug,
      category_name: summary.category_name,
      short_description: "Immersive nature and wilderness expedition with certified mountain leaders and local hospitality.",
      full_description: "Explore uncharted trails, pristine rivers, and mountain peaks with full safety gear, local homestays, and campfire nights.",
      duration_days: summary.duration_days ?? 3,
      duration_nights: summary.duration_nights ?? 2,
      duration_label: `${summary.duration_days ?? 3}D / ${summary.duration_nights ?? 2}N`,
      difficulty: (summary.difficulty as any) ?? "MODERATE",
      price: summary.price,
      original_price: Math.round(summary.price * 1.3),
      pickup_location: `${summary.destination_name.split(",")[0]} Station Hub (7:00 AM)`,
      drop_location: `${summary.destination_name.split(",")[0]} Station Hub (6:00 PM)`,
      altitude: isSouthIndia ? "5,800 ft Western Ghats" : "14,500 ft High Himalayas",
      trek_distance: "16 km circuit",
      best_season: isSouthIndia ? "Sep to May" : "May to Oct / Dec to Apr",
      cover_image: summary.cover_image || "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341325/spirit_adventures/shorts/dandeli_rafting_poster.jpg",
      hero_video_url: summary.hero_video_url || "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341176/spirit_adventures/shorts/dandeli_rafting.mp4",
      is_featured: summary.is_featured,
      is_bestseller: summary.is_bestseller,
      inclusions: [
        "Certified IRF / IMF expedition leader & safety marshals",
        "All nutritious meals (Breakfast, Packed Trail Lunch, Hot Dinner)",
        "Tents / eco-resort / heritage homestay accommodation",
        "Technical safety gear, life jackets, helmets, permits & first-aid kit"
      ],
      exclusions: [
        "Personal transport to pickup hub",
        "Personal snacks, tips & cafe visits",
        "Optional water sports or bike security deposit"
      ],
      things_to_carry: [
        "Trekking shoes with deep lug grip",
        "Quick-dry synthetic apparel & warm evening fleece",
        "Reusable 1L water bottle & energy bars",
        "Torch / headlamp & power bank"
      ],
      itinerary_days: [
        {
          id: 1,
          day_number: 1,
          title: `Day 1: Arrival & Trail Briefing in ${summary.destination_name.split(",")[0]}`,
          description: "Arrive at base camp. Safety fitting, introductory trail walk, and evening riverside campfire.",
          altitude: "4,200 ft",
          distance: "5 km trail",
          meals: "Lunch, Dinner",
          stay_type: "Riverside Eco Tents"
        },
        {
          id: 2,
          day_number: 2,
          title: "Day 2: Main Mountain Ridge / River Rapids Section",
          description: "Early morning start for main mountain summit ridge or white water rafting stretch with packed trail lunch.",
          altitude: isSouthIndia ? "5,800 ft" : "12,500 ft",
          distance: "10 km trail",
          meals: "Breakfast, Lunch, Dinner",
          stay_type: "Alpine Stargazing Camp"
        },
        {
          id: 3,
          day_number: 3,
          title: "Day 3: Heritage Plantation Trail & Departure",
          description: "Morning celebration breakfast, local plantation walk, and transfer to drop point with memorable moments.",
          altitude: "Base level",
          distance: "3 km walk",
          meals: "Breakfast, Lunch",
          stay_type: "Departure"
        }
      ]
    };
    return fullTrip;
  };

  const [loadingTripId, setLoadingTripId] = useState<number | null>(null);

  // Load the trip's real content so saving never overwrites it with placeholders
  const handleOpenEditTrip = async (summary: TripSummary) => {
    setLoadingTripId(summary.id);
    try {
      const res = await fetch(`/api/v1/trips/${summary.slug}/`);
      const json = res.ok ? await res.json() : null;
      const t = json?.data;
      if (!t) throw new Error("not found");
      setEditingTrip({
        ...t,
        destination_name: t.destination?.name ?? summary.destination_name,
        destination_slug: t.destination?.slug ?? "",
        category_name: t.category?.name ?? summary.category_name,
        itinerary_days: t.itinerary_days ?? [],
        inclusions: t.inclusions ?? [],
        exclusions: t.exclusions ?? [],
        things_to_carry: t.things_to_carry ?? [],
      } as Trip);
    } catch {
      showToast("Couldn't load full trip details, editing with a template instead.");
      setEditingTrip(buildTemplateTrip(summary));
    } finally {
      setLoadingTripId(null);
      setEditorTab("itinerary");
    }
  };

  const destinationOptions = Array.from(new Set(data.trips.map((t) => t.destination_name).filter(Boolean))).sort();
  const categoryOptions = Array.from(new Set(data.trips.map((t) => t.category_name).filter(Boolean))).sort();

  const handleSaveTripForm = async () => {
    if (!editingTrip) return;
    const isNew = !data.trips.some((t) => t.id === editingTrip.id);
    if (!editingTrip.title.trim() || !editingTrip.price || editingTrip.price <= 0) {
      showToast("Add a package title and a price above ₹0 before saving.");
      return;
    }
    let currentTrip = { ...editingTrip };

    try {
      const res = await ownerFetch("/api/v1/owner/packages/save/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // New packages: let the server pick the id and a unique slug from the title
        body: JSON.stringify({
          ...(isNew ? { ...currentTrip, id: null, slug: null } : currentTrip),
          // Only send photos when they were loaded, so a failed detail load never wipes them
          gallery_images: currentTrip.gallery_images ? currentTrip.gallery_images.map((g) => g.image_url) : undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        showToast(json?.message || "Save failed. Nothing was changed.");
        return;
      }
      currentTrip = { ...currentTrip, id: json.data.id, slug: json.data.slug };
    } catch {
      showToast("Can't reach the server. Package was not saved.");
      return;
    }

    setData((prev) => {
      const exists = prev.trips.some((t) => t.id === currentTrip.id);
      let updatedTrips: TripSummary[];
      if (exists) {
        updatedTrips = prev.trips.map((t) =>
          t.id === currentTrip.id
            ? {
                ...t,
                title: currentTrip.title,
                price: currentTrip.price,
                difficulty: currentTrip.difficulty,
                duration_days: currentTrip.duration_days,
                duration_nights: currentTrip.duration_nights,
                is_featured: currentTrip.is_featured,
                is_bestseller: currentTrip.is_bestseller,
                cover_image: currentTrip.cover_image,
                hero_video_url: currentTrip.hero_video_url,
              }
            : t
        );
      } else {
        const newSummary: TripSummary = {
          id: currentTrip.id,
          title: currentTrip.title,
          slug: currentTrip.slug,
          destination_name: currentTrip.destination_name || "Karnataka",
          category_name: currentTrip.category_name || "Treks",
          price: currentTrip.price,
          difficulty: currentTrip.difficulty,
          duration_days: currentTrip.duration_days,
          duration_nights: currentTrip.duration_nights,
          duration_label: `${currentTrip.duration_days}D / ${currentTrip.duration_nights}N`,
          cover_image: currentTrip.cover_image,
          hero_video_url: currentTrip.hero_video_url,
          is_featured: currentTrip.is_featured,
          is_bestseller: currentTrip.is_bestseller,
          is_published: true,
          leads_count: 0
        };
        updatedTrips = [newSummary, ...prev.trips];
      }
      return { ...prev, trips: updatedTrips };
    });
    setEditingTrip(null);
    showToast(`Package "${currentTrip.title}" saved. It is live on the website.`);
  };

  const handleAddItineraryDay = () => {
    if (!editingTrip) return;
    const currentDays = editingTrip.itinerary_days || [];
    const nextNum = currentDays.length + 1;
    const newDay: TripItinerary = {
      id: Date.now(),
      day_number: nextNum,
      title: `Day ${nextNum}: Summit Ridge & Campfire`,
      description: "Trek along scenic ridge viewpoints and relax at mountain camp under stars.",
      altitude: "6,000 ft",
      distance: "8 km trail",
      meals: "All Meals",
      stay_type: "Alpine Tents"
    };
    setEditingTrip({
      ...editingTrip,
      itinerary_days: [...currentDays, newDay]
    });
  };

  const handleDeleteItineraryDay = (indexToRemove: number) => {
    if (!editingTrip) return;
    const filtered = (editingTrip.itinerary_days || []).filter((_, idx) => idx !== indexToRemove);
    const renumbered = filtered.map((day, idx) => ({ ...day, day_number: idx + 1 }));
    setEditingTrip({ ...editingTrip, itinerary_days: renumbered });
  };

  const handleUpdateDayField = (dayIndex: number, field: keyof TripItinerary, value: any) => {
    if (!editingTrip) return;
    const days = [...(editingTrip.itinerary_days || [])];
    days[dayIndex] = { ...days[dayIndex], [field]: value };
    setEditingTrip({ ...editingTrip, itinerary_days: days });
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-[#062c4a] text-white px-5 py-3 rounded-2xl border-2 border-[#ffd60a] shadow-[0_6px_0_#041d31,0_16px_32px_rgba(6,44,74,0.3)] flex items-center space-x-2.5 font-bold text-xs animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-[#ffd60a]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Clean Header with Create Package Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-black text-[#062c4a]">
            Trips
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Prices, dates and the day-by-day plan for every trip on the website.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const newTrip: Trip = {
              id: Date.now(),
              title: "New 3D 2N Wilderness Package",
              slug: "new-wilderness-package",
              destination_name: "Dandeli, Karnataka",
              destination_slug: "dandeli",
              category_name: "Water Sports",
              short_description: "New small-group wilderness adventure from Hyderabad.",
              duration_days: 3,
              duration_nights: 2,
              duration_label: "3D / 2N",
              difficulty: "MODERATE",
              price: 4999,
              original_price: 6999,
              pickup_location: "Hyderabad / Hubli (7:00 PM)",
              drop_location: "Hyderabad / Hubli (6:00 AM)",
              altitude: "2,500 ft",
              trek_distance: "14 km",
              best_season: "Sep to May",
              cover_image: "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341325/spirit_adventures/shorts/dandeli_rafting_poster.jpg",
              hero_video_url: "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341176/spirit_adventures/shorts/dandeli_rafting.mp4",
              is_featured: true,
              is_bestseller: false,
              inclusions: ["All meals", "Certified leader", "Stay", "Safety gear"],
              exclusions: ["Personal travel"],
              things_to_carry: ["Grip trail shoes", "Water bottle"],
              itinerary_days: [
                {
                  id: 1,
                  day_number: 1,
                  title: "Day 1: Arrival & River Rapid Briefing",
                  description: "Check into camp and start preliminary trail exploration.",
                  altitude: "1,500 ft",
                  distance: "5 km",
                  meals: "Lunch, Dinner",
                  stay_type: "Eco Tents"
                }
              ]
            };
            setEditingTrip(newTrip);
            setEditorTab("itinerary");
          }}
          className="sa-3d-btn sa-3d-primary !px-5 !py-2.5 !text-xs !rounded-xl min-h-[44px] w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Add package</span>
        </button>
      </div>

      {/* MASTER PACKAGES INVENTORY TABLE */}
      <div className="sa-3d-card !rounded-2xl overflow-hidden">
        <div className="p-4 border-b-2 border-[#dbe8f4] flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#eef5fb]/60">
          <input
            type="text"
            placeholder="Search packages or destinations..."
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="sa-3d-input w-full sm:w-80 px-4 py-2 text-base sm:text-xs text-slate-900 placeholder:text-slate-400 min-h-[42px]"
          />
          <span className="sa-3d-badge !text-[#062c4a]">{filteredTrips.length} Active Packages</span>
        </div>

        {/* Phones: one card per package */}
        <ul className="md:hidden divide-y-2 divide-[#dbe8f4]">
          {paginatedTrips.map((trip) => (
            <li key={trip.id} className="flex gap-3.5 p-4">
              <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-[#dbe8f4] bg-slate-100">
                <Image
                  src={trip.cover_image || "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341325/spirit_adventures/shorts/dandeli_rafting_poster.jpg"}
                  alt={trip.title}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-extrabold text-sm text-[#062c4a] leading-snug line-clamp-2">{trip.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {trip.destination_name} · {trip.duration_days}D / {trip.duration_nights}N
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="font-display font-black text-[#0b71b3]">{formatCurrency(trip.price)}</span>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/trips/${trip.slug}`}
                      target="_blank"
                      aria-label={`View ${trip.title} on the website`}
                      className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[42px] min-w-[42px]"
                    >
                      <Eye className="h-4 w-4 text-[#0b71b3]" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleOpenEditTrip(trip)}
                      disabled={loadingTripId === trip.id}
                      className="sa-3d-btn sa-3d-primary !px-3.5 !py-2 !rounded-xl text-xs font-extrabold min-h-[42px] disabled:opacity-60"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {loadingTripId === trip.id ? "Loading…" : "Edit"}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-[#eef5fb] border-b-2 border-[#dbe8f4] text-[10px] font-black text-[#062c4a]">
              <tr>
                <th className="py-4 px-4">Preview</th>
                <th className="py-4 px-4">Package Name</th>
                <th className="py-4 px-4">Destination</th>
                <th className="py-4 px-4">Duration</th>
                <th className="py-4 px-4">Difficulty</th>
                <th className="py-4 px-4">Price / Person</th>
                <th className="py-4 px-4">Featured</th>
                <th className="py-4 px-4">Total Inquiries</th>
                <th className="py-4 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedTrips.map((trip) => (
                <tr
                  key={trip.id}
                  className="hover:bg-slate-50/80 transition group"
                >
                  <td className="py-3 px-4">
                    <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shadow-2xs flex-shrink-0">
                        <Image
                          src={trip.cover_image || "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341325/spirit_adventures/shorts/dandeli_rafting_poster.jpg"}
                          alt={trip.title}
                          fill
                          className="object-cover"
                        />
                      <div className="absolute inset-0 bg-black/10" />
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="font-bold text-brand-navy text-sm group-hover:text-brand-ocean transition">
                      {trip.title}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      /trips/{trip.slug}
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <span className="inline-flex whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold border border-slate-200">
                      {trip.destination_name}
                    </span>
                  </td>

                  <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                    {trip.duration_label || `${trip.duration_days}D / ${trip.duration_nights}N`}
                  </td>

                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold border border-slate-200">
                      {trip.difficulty}
                    </span>
                  </td>

                  <td className="py-3 px-4 font-display font-black text-brand-ocean text-sm whitespace-nowrap">
                    {formatCurrency(trip.price)}
                  </td>

                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={async () => {
                        const success = await updateTripConfig(trip.id, { is_featured: !trip.is_featured });
                        if (success) {
                          setData(prev => ({
                            ...prev,
                            trips: prev.trips.map(t => t.id === trip.id ? { ...t, is_featured: !trip.is_featured } : t)
                          }));
                          showToast(trip.is_featured ? "Removed from featured banner" : "Featured on homepage!");
                        }
                      }}
                      className={cn(
                        "sa-3d-btn whitespace-nowrap !px-3 !py-1.5 !rounded-full text-[10px] font-black uppercase min-h-[34px]",
                        trip.is_featured
                          ? "sa-3d-gold"
                          : "sa-3d-light"
                      )}
                    >
                      {trip.is_featured ? "★ Featured" : "☆ Standard"}
                    </button>
                  </td>

                  <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                    {trip.leads_count || 0} Inquiries
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEditTrip(trip)}
                        disabled={loadingTripId === trip.id}
                        className="sa-3d-btn sa-3d-primary !px-3.5 !py-1.5 !rounded-xl text-xs font-extrabold min-h-[38px] disabled:opacity-60"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{loadingTripId === trip.id ? "Loading…" : "Edit plan"}</span>
                      </button>

                      <Link
                        href={`/trips/${trip.slug}`}
                        target="_blank"
                        className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[38px] min-w-[38px]"
                        title="View Live Trip Page"
                        aria-label={`View ${trip.title} live`}
                      >
                        <Eye className="w-4 h-4 text-[#0b71b3]" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Component */}
        <TablePagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={filteredTrips.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="packages"
        />
      </div>

      {/* DAY-WISE ITINERARY EDITOR MODAL */}
      {editingTrip && (
        <div className="fixed inset-0 z-50 bg-[#062c4a]/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6 animate-fade-in overflow-y-auto">
          <div className="sa-3d-card w-full max-w-4xl max-h-[92dvh] !rounded-t-3xl sm:!rounded-3xl flex flex-col overflow-hidden text-slate-800">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b-2 border-[#083D68] flex items-center justify-between bg-[#062c4a] text-white">
              <div className="min-w-0 pr-3">
                <span className="text-[10px] font-extrabold text-[#ffd60a] uppercase tracking-wide">
                  Day-Wise Route Architect
                </span>
                <h3 className="text-lg sm:text-xl font-display font-black text-white mt-0.5 truncate">
                  {editingTrip.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setEditingTrip(null)}
                aria-label="Close"
                className="sa-3d-btn sa-3d-glass !p-2 !rounded-xl min-h-[40px] min-w-[40px] shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex items-center gap-2 px-4 sm:px-6 pt-3 pb-3.5 border-b-2 border-[#dbe8f4] bg-[#eef5fb] overflow-x-auto">
              <button
                type="button"
                onClick={() => setEditorTab("itinerary")}
                className={cn(
                  "sa-3d-btn !px-4 !py-2 !rounded-xl text-xs font-extrabold whitespace-nowrap min-h-[38px]",
                  editorTab === "itinerary"
                    ? "sa-3d-navy !text-[#ffd60a]"
                    : "sa-3d-light"
                )}
              >
                Day-Wise Timeline Table ({(editingTrip.itinerary_days || []).length} Days)
              </button>

              <button
                type="button"
                onClick={() => setEditorTab("general")}
                className={cn(
                  "sa-3d-btn !px-4 !py-2 !rounded-xl text-xs font-extrabold whitespace-nowrap min-h-[38px]",
                  editorTab === "general"
                    ? "sa-3d-navy !text-[#ffd60a]"
                    : "sa-3d-light"
                )}
              >
                Pricing & Logistics
              </button>

              <button
                type="button"
                onClick={() => setEditorTab("media")}
                className={cn(
                  "sa-3d-btn !px-4 !py-2 !rounded-xl text-xs font-extrabold whitespace-nowrap min-h-[38px]",
                  editorTab === "media"
                    ? "sa-3d-navy !text-[#ffd60a]"
                    : "sa-3d-light"
                )}
              >
                Video Loop Selector
              </button>

              <button
                type="button"
                onClick={() => setEditorTab("inclusions")}
                className={cn(
                  "sa-3d-btn !px-4 !py-2 !rounded-xl text-xs font-extrabold whitespace-nowrap min-h-[38px]",
                  editorTab === "inclusions"
                    ? "sa-3d-navy !text-[#ffd60a]"
                    : "sa-3d-light"
                )}
              >
                Inclusions & Gear List
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-grow">
              {/* TAB 1: DAY-WISE ITINERARY TABLE */}
              {editorTab === "itinerary" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-display text-base font-extrabold text-[#062c4a]">Daily Trail Milestones & Activities</h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Configure hiking distance, altitude reached, meals, and overnight accommodation for each day.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddItineraryDay}
                      className="sa-3d-btn sa-3d-primary !px-4 !py-2 !rounded-xl text-xs font-extrabold min-h-[40px]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Day {(editingTrip.itinerary_days || []).length + 1}</span>
                    </button>
                  </div>

                  {/* Day-Wise Rows Table */}
                  <div className="space-y-3">
                    {(editingTrip.itinerary_days || []).map((day, idx) => (
                      <div
                        key={day.id || idx}
                        className="p-4 rounded-2xl bg-[#eef5fb]/60 border-2 border-[#dbe8f4] space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="sa-3d-badge !text-[#062c4a] font-mono">
                            Day {day.day_number} Milestone
                          </span>

                          <button
                            type="button"
                            onClick={() => handleDeleteItineraryDay(idx)}
                            className="sa-3d-btn sa-3d-light !p-2 !rounded-xl !text-rose-600 hover:!bg-rose-50 min-h-[38px] min-w-[38px]"
                            title="Delete this day"
                            aria-label={`Delete Day ${day.day_number}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#062c4a] mb-1">
                            Trail Activity Goal
                          </label>
                          <input
                            type="text"
                            value={day.title}
                            onChange={(e) => handleUpdateDayField(idx, "title", e.target.value)}
                            className="sa-3d-input w-full px-3.5 py-2.5 text-base sm:text-xs font-bold text-slate-900 min-h-[42px]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#062c4a] mb-1">
                            Trail Description
                          </label>
                          <textarea
                            rows={2}
                            value={day.description}
                            onChange={(e) => handleUpdateDayField(idx, "description", e.target.value)}
                            className="sa-3d-input w-full px-3.5 py-2.5 text-base sm:text-xs text-slate-800"
                          />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
                          <div>
                            <label className="block text-[10px] font-bold text-[#062c4a] mb-1">Max Altitude</label>
                            <input
                              type="text"
                              value={day.altitude || ""}
                              onChange={(e) => handleUpdateDayField(idx, "altitude", e.target.value)}
                              placeholder="e.g. 5,735 ft"
                              className="sa-3d-input w-full px-3 py-2 text-base sm:text-xs text-slate-900 min-h-[38px]"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-[#062c4a] mb-1">Trek Distance</label>
                            <input
                              type="text"
                              value={day.distance || ""}
                              onChange={(e) => handleUpdateDayField(idx, "distance", e.target.value)}
                              placeholder="e.g. 9 km"
                              className="sa-3d-input w-full px-3 py-2 text-base sm:text-xs text-slate-900 min-h-[38px]"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-[#062c4a] mb-1">Meals Provided</label>
                            <input
                              type="text"
                              value={day.meals || ""}
                              onChange={(e) => handleUpdateDayField(idx, "meals", e.target.value)}
                              placeholder="e.g. B, L, D"
                              className="sa-3d-input w-full px-3 py-2 text-base sm:text-xs text-slate-900 min-h-[38px]"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-[#062c4a] mb-1">Stay Type</label>
                            <input
                              type="text"
                              value={day.stay_type || ""}
                              onChange={(e) => handleUpdateDayField(idx, "stay_type", e.target.value)}
                              placeholder="e.g. Swiss Tents"
                              className="sa-3d-input w-full px-3 py-2 text-base sm:text-xs text-slate-900 min-h-[38px]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: PRICING & LOGISTICS */}
              {editorTab === "general" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#062c4a] mb-1">
                      Package Title
                    </label>
                    <input
                      type="text"
                      value={editingTrip.title}
                      onChange={(e) => setEditingTrip({ ...editingTrip, title: e.target.value })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-sm font-bold text-slate-900 min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#062c4a] mb-1">
                      Destination Region
                    </label>
                    <input
                      list="owner-destination-options"
                      value={editingTrip.destination_name || ""}
                      placeholder="e.g. Dandeli"
                      onChange={(e) => setEditingTrip({ ...editingTrip, destination_name: e.target.value })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-sm text-slate-900 min-h-[44px]"
                    />
                    <datalist id="owner-destination-options">
                      {destinationOptions.map((d) => <option key={d} value={d} />)}
                    </datalist>
                    <p className="mt-1 text-[10px] text-slate-500">Pick an existing destination so trips group together. A new name creates a new destination.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#062c4a] mb-1">
                      Category
                    </label>
                    <input
                      list="owner-category-options"
                      value={editingTrip.category_name || ""}
                      placeholder="e.g. Treks"
                      onChange={(e) => setEditingTrip({ ...editingTrip, category_name: e.target.value })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-sm text-slate-900 min-h-[44px]"
                    />
                    <datalist id="owner-category-options">
                      {categoryOptions.map((c) => <option key={c} value={c} />)}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#062c4a] mb-1">
                      Difficulty Level
                    </label>
                    <Select
                      value={editingTrip.difficulty}
                      onChange={(e) => setEditingTrip({ ...editingTrip, difficulty: e.target.value as any })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-sm font-bold text-[#062c4a] min-h-[44px]"
                    >
                      <option value="EASY">EASY</option>
                      <option value="MODERATE">MODERATE</option>
                      <option value="CHALLENGING">CHALLENGING</option>
                      <option value="DIFFICULT">DIFFICULT</option>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#062c4a] mb-1">
                      Price per Person (₹ INR)
                    </label>
                    <input
                      type="number"
                      value={editingTrip.price}
                      onChange={(e) => setEditingTrip({ ...editingTrip, price: Number(e.target.value) })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-sm font-black text-[#0b71b3] min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#062c4a] mb-1">
                      Duration (Days & Nights)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="Days"
                        aria-label="Duration in days"
                        min={1}
                        value={editingTrip.duration_days}
                        onChange={(e) => setEditingTrip({ ...editingTrip, duration_days: Number(e.target.value) })}
                        className="sa-3d-input w-full px-3.5 py-2.5 text-base sm:text-sm text-slate-900 min-h-[44px]"
                      />
                      <input
                        type="number"
                        placeholder="Nights"
                        aria-label="Duration in nights"
                        min={0}
                        value={editingTrip.duration_nights}
                        onChange={(e) => setEditingTrip({ ...editingTrip, duration_nights: Number(e.target.value) })}
                        className="sa-3d-input w-full px-3.5 py-2.5 text-base sm:text-sm text-slate-900 min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#062c4a] mb-1">
                      Short Overview Summary
                    </label>
                    <textarea
                      rows={3}
                      value={editingTrip.short_description}
                      onChange={(e) => setEditingTrip({ ...editingTrip, short_description: e.target.value })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-xs text-slate-800"
                    />
                  </div>
                </div>
              )}

              {/* TAB 3: VIDEO BACKGROUND SELECTOR */}
              {editorTab === "media" && (
                <div className="space-y-6">
                  <div>
                    <label htmlFor="owner-cover-image" className="block text-xs font-bold text-[#062c4a] mb-1.5">
                      Cover Image URL (card & share image)
                    </label>
                    <input
                      id="owner-cover-image"
                      type="url"
                      value={editingTrip.cover_image || ""}
                      placeholder="https://res.cloudinary.com/.../photo.jpg"
                      onChange={(e) => setEditingTrip({ ...editingTrip, cover_image: e.target.value })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-sm text-slate-900 min-h-[44px]"
                    />
                    <div className="mt-2.5 flex flex-wrap items-center gap-3">
                      <MediaUploadButton
                        folder="trips"
                        label="Upload cover photo"
                        onUploaded={(r) => setEditingTrip((t) => (t ? { ...t, cover_image: r.url } : t))}
                        onError={showToast}
                      />
                      {editingTrip.cover_image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={editingTrip.cover_image} alt="Cover preview" className="h-12 w-20 rounded-xl object-cover border-2 border-[#dbe8f4]" />
                      )}
                    </div>
                    <p className="mt-1.5 text-[10px] text-slate-500">Upload goes straight to Cloudinary, or paste any https link. Landscape, at least 1200px wide.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0b71b3] mb-1.5">
                      Select Local Looping Video (Card & Banner Background)
                    </label>
                    <Select
                      value={editingTrip.hero_video_url || ""}
                      onChange={(e) => {
                        const selected = AVAILABLE_LOCAL_VIDEOS.find((v) => v.value === e.target.value);
                        setEditingTrip({
                          ...editingTrip,
                          hero_video_url: e.target.value,
                          cover_image: selected ? selected.poster : editingTrip.cover_image
                        });
                      }}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-sm font-bold text-[#062c4a] min-h-[44px]"
                    >
                      <option value="">No video (photo only)</option>
                      {editingTrip.hero_video_url && !AVAILABLE_LOCAL_VIDEOS.some((v) => v.value === editingTrip.hero_video_url) && (
                        <option value={editingTrip.hero_video_url}>⬆️ Uploaded video: {editingTrip.hero_video_url}</option>
                      )}
                      {AVAILABLE_LOCAL_VIDEOS.map((vid) => (
                        <option key={vid.value} value={vid.value}>
                          {vid.label} [{vid.region}]: {vid.value}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <MediaUploadButton
                      folder="videos"
                      accept="video"
                      label="Upload your own video"
                      onUploaded={(r) =>
                        setEditingTrip((t) =>
                          t ? { ...t, hero_video_url: r.url, cover_image: t.cover_image || r.posterUrl || "" } : t
                        )
                      }
                      onError={showToast}
                    />
                    <span className="text-[10px] text-slate-500">MP4 / MOV, up to 100 MB. Short 10-20 second loops play best.</span>
                  </div>

                  {/* Trip photo gallery */}
                  <div className="rounded-2xl border-2 border-[#dbe8f4] bg-[#eef5fb]/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="block text-xs font-bold text-[#062c4a]">Trip photos</span>
                        <span className="text-[10px] text-slate-500">Shown in &ldquo;View Photos&rdquo; on the trip page. Save the package after adding.</span>
                      </div>
                      <MediaUploadButton
                        folder="trips"
                        multiple
                        label="Add trip photos"
                        onUploaded={(r) =>
                          setEditingTrip((t) =>
                            t
                              ? {
                                  ...t,
                                  gallery_images: [
                                    ...(t.gallery_images || []),
                                    { id: -Date.now() - Math.random(), image_url: r.url, caption: t.title, ordering: (t.gallery_images || []).length, is_cover: false },
                                  ],
                                }
                              : t
                          )
                        }
                        onError={showToast}
                      />
                    </div>
                    {(editingTrip.gallery_images || []).length > 0 ? (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                        {(editingTrip.gallery_images || []).map((g, i) => (
                          <div key={`${g.id}-${i}`} className="relative aspect-square overflow-hidden rounded-xl border-2 border-[#dbe8f4] bg-slate-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={g.image_url} alt="" className="h-full w-full object-cover" />
                            <button
                              type="button"
                              aria-label="Remove photo"
                              onClick={() =>
                                setEditingTrip((t) =>
                                  t ? { ...t, gallery_images: (t.gallery_images || []).filter((_, j) => j !== i) } : t
                                )
                              }
                              className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#062c4a]/80 text-xs font-bold text-white hover:bg-rose-600"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">No trip photos yet. The cover photo is used instead.</p>
                    )}
                  </div>

                  {editingTrip.hero_video_url && (
                    <div className="p-4 rounded-2xl bg-[#eef5fb]/60 border-2 border-[#dbe8f4] space-y-2">
                      <span className="text-xs font-bold text-[#062c4a]">Live Video Preview:</span>
                      <div className="relative aspect-[16/9] w-full max-w-md rounded-xl overflow-hidden border-2 border-[#083D68] shadow-sm">
                        <video
                          src={editingTrip.hero_video_url}
                          poster={editingTrip.cover_image}
                          autoPlay
                          muted
                          loop
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: INCLUSIONS & GEAR */}
              {editorTab === "inclusions" && (
                <div className="space-y-5 text-xs">
                  <div>
                    <label className="block text-xs font-bold text-emerald-700 mb-1.5">
                      Included in Package (One item per line)
                    </label>
                    <textarea
                      rows={4}
                      value={(editingTrip.inclusions || []).join("\n")}
                      onChange={(e) => setEditingTrip({ ...editingTrip, inclusions: e.target.value.split("\n").filter(Boolean) })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-xs font-mono text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-rose-700 mb-1.5">
                      Exclusions (One item per line)
                    </label>
                    <textarea
                      rows={3}
                      value={(editingTrip.exclusions || []).join("\n")}
                      onChange={(e) => setEditingTrip({ ...editingTrip, exclusions: e.target.value.split("\n").filter(Boolean) })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-xs font-mono text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0b71b3] mb-1.5">
                      Things to Carry Checklist
                    </label>
                    <textarea
                      rows={3}
                      value={(editingTrip.things_to_carry || []).join("\n")}
                      onChange={(e) => setEditingTrip({ ...editingTrip, things_to_carry: e.target.value.split("\n").filter(Boolean) })}
                      className="sa-3d-input w-full px-4 py-2.5 text-base sm:text-xs font-mono text-slate-900"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Controls */}
            <div className="p-4 sm:p-5 border-t-2 border-[#dbe8f4] bg-[#eef5fb] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setEditingTrip(null)}
                className="sa-3d-btn sa-3d-light !px-5 !py-2.5 !rounded-xl text-xs font-bold min-h-[44px]"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveTripForm}
                className="sa-3d-btn sa-3d-primary !px-7 !py-2.5 !rounded-xl text-xs font-extrabold min-h-[44px]"
              >
                <Save className="w-4 h-4" />
                <span>Save Day-wise Itinerary</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
