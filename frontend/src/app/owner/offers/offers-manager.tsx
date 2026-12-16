"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown, ArrowUp, CalendarDays, Check, ExternalLink, Eye, EyeOff, Gift, Loader2, Pencil, Plus,
  Snowflake, Sparkles, Trash2, X,
} from "lucide-react";
import { ownerFetch } from "@/lib/owner-fetch";
import { cn } from "@/lib/utils";
import MediaUploadButton from "@/components/owner/media-upload-button";
import { Select } from "@/components/ui/select";
import { FESTIVALS, FESTIVAL_KEYS, festivalLook, type FestiveTheme } from "@/lib/festivals";

type Festival = FestiveTheme;

interface Promo {
  id: number;
  kind: "OFFER" | "EVENT";
  festival: Festival;
  title: string;
  description: string;
  image_url: string;
  badge: string;
  trip_id: number | null;
  trip_slug: string;
  trip_title: string;
  price: number | null;
  original_price: number | null;
  location: string;
  event_date: string | null;
  starts_on: string | null;
  ends_on: string | null;
  cta_label: string;
  is_published: boolean;
  ordering: number;
}

interface Theme {
  theme: "AUTO" | FestiveTheme;
  active: FestiveTheme;
  custom_banner_text: string;
  banner_text: string;
  banner_link: string;
  snow: boolean;
}

interface TripOption { id: number; title: string; slug: string }

interface Draft {
  id?: number;
  kind: "OFFER" | "EVENT";
  festival: Festival;
  title: string;
  description: string;
  image_url: string;
  badge: string;
  trip_id: number | null;
  price: string;
  original_price: string;
  location: string;
  event_date: string;
  starts_on: string;
  ends_on: string;
  cta_label: string;
  is_published: boolean;
}

const EMPTY: Draft = {
  kind: "OFFER", festival: "NONE", title: "", description: "", image_url: "", badge: "", trip_id: null, price: "",
  original_price: "", location: "", event_date: "", starts_on: "", ends_on: "", cta_label: "Book now",
  is_published: true,
};

const THEMES: { value: Theme["theme"]; label: string; hint: string }[] = [
  { value: "AUTO", label: "Automatic", hint: "Festive look only while an offer/event tagged Christmas or New Year is live (recommended)" },
  ...FESTIVAL_KEYS.map((k) => ({ value: k, label: `${FESTIVALS[k].emoji} ${FESTIVALS[k].name}`, hint: "Always on" })),
  { value: "NONE", label: "Off", hint: "Never show the festive look" },
];

const field =
  "sa-3d-input w-full px-3.5 py-2.5 text-base sm:text-sm text-slate-900";

const toDraft = (p: Promo): Draft => ({
  id: p.id, kind: p.kind, festival: p.festival, title: p.title, description: p.description, image_url: p.image_url,
  badge: p.badge, trip_id: p.trip_id, price: p.price?.toString() ?? "",
  original_price: p.original_price?.toString() ?? "", location: p.location, event_date: p.event_date ?? "",
  starts_on: p.starts_on ?? "", ends_on: p.ends_on ?? "", cta_label: p.cta_label, is_published: p.is_published,
});

function status(p: Promo): { label: string; tone: string } {
  const today = new Date().toISOString().slice(0, 10);
  if (!p.is_published) return { label: "Hidden", tone: "bg-slate-100 text-slate-500" };
  if (p.ends_on && p.ends_on < today) return { label: "Ended", tone: "bg-slate-100 text-slate-500" };
  if (p.event_date && p.event_date < today) return { label: "Past event", tone: "bg-slate-100 text-slate-500" };
  if (p.starts_on && p.starts_on > today) return { label: `Starts ${p.starts_on}`, tone: "bg-amber-50 text-amber-700" };
  return { label: "Live", tone: "bg-emerald-50 text-emerald-700" };
}

export default function OffersManager() {
  const [items, setItems] = useState<Promo[]>([]);
  const [trips, setTrips] = useState<TripOption[]>([]);
  const [theme, setTheme] = useState<Theme | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [themeSaving, setThemeSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; bad?: boolean } | null>(null);

  const say = (msg: string, bad = false) => {
    setToast({ msg, bad });
    window.setTimeout(() => setToast(null), 4000);
  };

  const load = useCallback(async () => {
    const j = await ownerFetch("/api/v1/owner/promotions/").then((r) => r.json()).catch(() => null);
    if (j?.success) {
      setItems(j.data.items);
      setTrips(j.data.trips);
      setTheme(j.data.theme);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const call = async (url: string, method: string, body?: unknown) => {
    const res = await ownerFetch(url, { method, body: body ? JSON.stringify(body) : undefined });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      say(json?.message || "Something went wrong. Try again.", true);
      return null;
    }
    return json;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const { id, trip_id, ...rest } = editing;
    const body = {
      ...rest,
      price: rest.price || null,
      original_price: rest.original_price || null,
      event_date: rest.event_date || null,
      starts_on: rest.starts_on || null,
      ends_on: rest.ends_on || null,
      ...(trip_id ? { trip_id } : id ? { clear_trip: true } : {}),
    };
    const json = await call(id ? `/api/v1/owner/promotions/${id}/` : "/api/v1/owner/promotions/", "POST", body);
    setSaving(false);
    if (!json) return;
    setItems((prev) => (id ? prev.map((p) => (p.id === id ? json.data : p)) : [...prev, json.data]));
    setEditing(null);
    say(json.message);
  };

  const patch = async (p: Promo, body: Record<string, unknown>) => {
    const json = await call(`/api/v1/owner/promotions/${p.id}/`, "POST", body);
    if (json) setItems((prev) => prev.map((x) => (x.id === p.id ? json.data : x)));
  };

  const remove = async (p: Promo) => {
    if (!window.confirm(`Delete "${p.title}"? This can't be undone.`)) return;
    if (await call(`/api/v1/owner/promotions/${p.id}/`, "DELETE")) {
      setItems((prev) => prev.filter((x) => x.id !== p.id));
      say("Deleted");
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    const next = [...items];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    setItems(next);
    await call("/api/v1/owner/promotions/reorder/", "POST", { ids: next.map((p) => p.id) });
  };

  const saveTheme = async (change: Partial<{ theme: string; banner_text: string; banner_link: string; snow: boolean }>) => {
    if (!theme) return;
    setThemeSaving(true);
    const json = await call("/api/v1/owner/promotions/theme/", "POST", change);
    setThemeSaving(false);
    if (json) {
      setTheme((t) => (t ? { ...t, ...json.data, custom_banner_text: change.banner_text ?? t.custom_banner_text } : t));
      say("Site theme saved. The website updates within 5 minutes.");
    }
  };

  const live = items.filter((p) => status(p).label === "Live").length;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setEditing((d) => (d ? { ...d, [k]: v } : d));

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-8 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#062c4a]">Events & Offers</h1>
          <p className="mt-1 text-sm text-slate-600">
            {items.length} created · {live} live on the{" "}
            <Link href="/" target="_blank" className="font-semibold text-[#0b71b3] hover:underline">
              home page <ExternalLink className="inline h-3 w-3" />
            </Link>{" "}
            and{" "}
            <Link href="/offers" target="_blank" className="font-semibold text-[#0b71b3] hover:underline">
              /offers <ExternalLink className="inline h-3 w-3" />
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setEditing({ ...EMPTY, kind: "EVENT", cta_label: "Reserve my spot" })}
            className="sa-3d-btn sa-3d-light !px-4 !py-2.5 !text-sm !rounded-xl min-h-[44px]"
          >
            <CalendarDays className="h-4 w-4 text-[#0b71b3]" /> New event
          </button>
          <button
            type="button"
            onClick={() => setEditing({ ...EMPTY })}
            className="sa-3d-btn sa-3d-primary !px-4 !py-2.5 !text-sm !rounded-xl min-h-[44px]"
          >
            <Plus className="h-4 w-4" /> New offer
          </button>
        </div>
      </div>

      {/* Festive theme */}
      {theme && (
        <section className="sa-3d-card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display font-extrabold text-[#062c4a]">
                <span className="sa-3d-icon flex h-7 w-7 items-center justify-center rounded-lg text-amber-500">
                  <Sparkles className="h-4 w-4" />
                </span>
                Website theme
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Showing now:{" "}
                <span className="font-bold text-[#062c4a]">
                  {festivalLook(theme.active)?.name ?? "Normal look"}
                </span>
              </p>
            </div>
            {themeSaving && <Loader2 className="h-4 w-4 animate-spin text-[#0b71b3]" />}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7" role="radiogroup" aria-label="Website theme">
            {THEMES.map((t) => (
              <button
                type="button"
                key={t.value}
                role="radio"
                aria-checked={theme.theme === t.value}
                onClick={() => saveTheme({ theme: t.value })}
                className={cn(
                  "sa-3d-btn !flex-col !items-start !rounded-xl !p-3 text-left min-h-[68px]",
                  theme.theme === t.value
                    ? "sa-3d-navy !text-[#ffd60a]"
                    : "sa-3d-light"
                )}
              >
                <span className={cn("block text-sm font-extrabold", theme.theme === t.value ? "text-[#ffd60a]" : "text-[#062c4a]")}>{t.label}</span>
                <span className={cn("mt-0.5 block text-[11px] leading-snug font-normal", theme.theme === t.value ? "text-sky-100" : "text-slate-500")}>{t.hint}</span>
              </button>
            ))}
          </div>
          <form
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_200px_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              saveTheme({ banner_text: String(f.get("banner_text") || ""), banner_link: String(f.get("banner_link") || "") });
            }}
          >
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-[#062c4a]">Top banner text (empty = festive greeting)</span>
              <input name="banner_text" maxLength={160} defaultValue={theme.custom_banner_text} placeholder="New Year sale: up to 20% off on Gokarna & Dandeli" className={field} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-[#062c4a]">Banner opens</span>
              <input name="banner_link" maxLength={300} defaultValue={theme.banner_link} placeholder="/offers" className={field} />
            </label>
            <div className="flex items-end gap-3">
              <label className="flex h-11 items-center gap-2 text-sm font-semibold text-slate-700">
                <input type="checkbox" checked={theme.snow} onChange={(e) => saveTheme({ snow: e.target.checked })} />
                <Snowflake className="h-4 w-4 text-sky-500" /> Effects
              </label>
              <button type="submit" className="sa-3d-btn sa-3d-navy min-h-[44px] !rounded-xl !px-5 text-sm font-extrabold !text-[#ffd60a]">Save</button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-[#0b71b3]" />
        </div>
      ) : items.length === 0 ? (
        <div className="sa-3d-card border-dashed py-16 text-center text-sm text-slate-500">
          <Gift className="mx-auto mb-3 h-8 w-8 text-slate-300" />
          No events or offers yet. Create a Christmas or New Year offer and it appears on the home page right away.
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((p, i) => {
            const st = status(p);
            return (
              <li
                key={p.id}
                className={cn(
                  "sa-3d-card flex flex-wrap sm:flex-nowrap items-center gap-3.5 p-3.5",
                  !p.is_published && "opacity-75"
                )}
              >
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-[#dbe8f4] bg-slate-100">
                  {p.image_url ? (
                    <Image src={p.image_url} alt="" fill sizes="96px" className="object-cover" />
                  ) : (
                    <Gift className="absolute inset-0 m-auto h-6 w-6 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", p.kind === "EVENT" ? "bg-violet-50 text-violet-700 border border-violet-200" : "bg-rose-50 text-rose-700 border border-rose-200")}>
                      {p.kind === "EVENT" ? "Event" : "Offer"}
                    </span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", st.tone)}>{st.label}</span>
                    {festivalLook(p.festival) && (
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        {festivalLook(p.festival)!.emoji} {festivalLook(p.festival)!.name}
                      </span>
                    )}
                    {p.badge && <span className="text-[11px] font-bold text-amber-600">{p.badge}</span>}
                  </div>
                  <p className="mt-1 truncate font-display font-extrabold text-[#062c4a]">{p.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    {p.trip_title || "No trip linked (enquiry button)"}
                    {p.event_date ? ` · ${p.event_date}` : ""}
                    {p.ends_on ? ` · until ${p.ends_on}` : ""}
                  </p>
                </div>
                <div className="flex w-full sm:w-auto shrink-0 items-center justify-end gap-1.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#dbe8f4]">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[40px] min-w-[40px] disabled:opacity-35">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move down" className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[40px] min-w-[40px] disabled:opacity-35">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => patch(p, { is_published: !p.is_published })}
                    aria-label={p.is_published ? "Hide from site" : "Show on site"}
                    title={p.is_published ? "Hide from site" : "Show on site"}
                    className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[40px] min-w-[40px]"
                  >
                    {p.is_published ? <Eye className="h-4 w-4 text-[#0b71b3]" /> : <EyeOff className="h-4 w-4 text-slate-400" />}
                  </button>
                  <button type="button" onClick={() => setEditing(toDraft(p))} aria-label="Edit" className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[40px] min-w-[40px]">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => remove(p)} aria-label="Delete" className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[40px] min-w-[40px] !text-rose-600 hover:!bg-rose-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#062c4a]/55 backdrop-blur-[2px] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={editing.id ? "Edit" : "Create"}>
          <form onSubmit={submit} className="sa-3d-card max-h-[92dvh] w-full max-w-xl overflow-y-auto !rounded-t-3xl p-5 sm:!rounded-3xl">
            <div className="mb-4 flex items-center justify-between pb-3 border-b-2 border-[#dbe8f4]">
              <h3 className="font-display text-lg font-extrabold text-[#062c4a]">
                {editing.id ? "Edit" : "New"} {editing.kind === "EVENT" ? "event" : "offer"}
              </h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[44px] min-w-[44px]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Type">
              {(["OFFER", "EVENT"] as const).map((k) => (
                <button
                  type="button"
                  key={k}
                  role="radio"
                  aria-checked={editing.kind === k}
                  onClick={() => set("kind", k)}
                  className={cn(
                    "sa-3d-btn !rounded-xl !py-2.5 text-sm font-extrabold min-h-[44px]",
                    editing.kind === k ? "sa-3d-navy !text-[#ffd60a]" : "sa-3d-light"
                  )}
                >
                  {k === "OFFER" ? "Offer / discount" : "Event / group trip"}
                </button>
              ))}
            </div>

            <div className="mb-4">
              <span className="mb-1.5 block text-[11px] font-bold text-[#062c4a]">Festival theme</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Festival">
                {([["NONE", "None"], ...FESTIVAL_KEYS.map((k) => [k, `${FESTIVALS[k].emoji} ${FESTIVALS[k].name}`])] as [Festival, string][]).map(([v, l]) => (
                  <button
                    type="button"
                    key={v}
                    role="radio"
                    aria-checked={editing.festival === v}
                    onClick={() => set("festival", v)}
                    className={cn(
                      "sa-3d-btn !rounded-xl !py-2 !px-2.5 text-xs font-extrabold min-h-[40px]",
                      editing.festival === v ? "sa-3d-gold" : "sa-3d-light"
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">While this is live, the whole website switches to this festival&apos;s look. It goes back to normal when it ends.</p>
            </div>

            <div className="mb-4 flex items-center gap-4">
              <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                {editing.image_url ? (
                  <Image src={editing.image_url} alt="" fill sizes="128px" className="object-cover" />
                ) : (
                  <Gift className="absolute inset-0 m-auto h-8 w-8 text-slate-300" />
                )}
              </div>
              <div className="space-y-2">
                <MediaUploadButton
                  folder="offers"
                  label={editing.image_url ? "Change image" : "Upload image"}
                  onUploaded={(r) => set("image_url", r.url)}
                  onError={(msg) => say(msg, true)}
                />
                <p className="text-[11px] text-slate-400">Landscape photo. Without one, the linked trip&apos;s cover photo is used.</p>
              </div>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-slate-500">Title *</span>
                <input required maxLength={150} value={editing.title} onChange={(e) => set("title", e.target.value)} placeholder={editing.kind === "EVENT" ? "New Year Eve camp at Dandeli" : "Christmas special: Gokarna & Dandeli"} className={field} />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-slate-500">Details ({editing.description.length}/1000)</span>
                <textarea rows={3} maxLength={1000} value={editing.description} onChange={(e) => set("description", e.target.value)} placeholder="What's included, who it's for, how to book…" className={field} />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">Badge</span>
                  <input maxLength={40} value={editing.badge} onChange={(e) => set("badge", e.target.value)} placeholder="20% OFF · Early bird" className={field} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-[#062c4a]">Linked trip</span>
                  <Select value={editing.trip_id ?? ""} onChange={(e) => set("trip_id", e.target.value ? Number(e.target.value) : null)} className={field}>
                    <option value="">None (button opens enquiry)</option>
                    {trips.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </Select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">Offer price (₹)</span>
                  <input inputMode="decimal" value={editing.price} onChange={(e) => set("price", e.target.value.replace(/[^\d.]/g, ""))} placeholder="3999" className={field} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">Old price (₹, crossed out)</span>
                  <input inputMode="decimal" value={editing.original_price} onChange={(e) => set("original_price", e.target.value.replace(/[^\d.]/g, ""))} placeholder="4999" className={field} />
                </label>
                {editing.kind === "EVENT" && (
                  <>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-slate-500">Event date</span>
                      <input type="date" value={editing.event_date} onChange={(e) => set("event_date", e.target.value)} className={field} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-slate-500">Location</span>
                      <input maxLength={120} value={editing.location} onChange={(e) => set("location", e.target.value)} placeholder="Dandeli, Karnataka" className={field} />
                    </label>
                  </>
                )}
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">Show from</span>
                  <input type="date" value={editing.starts_on} onChange={(e) => set("starts_on", e.target.value)} className={field} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">Hide after</span>
                  <input type="date" value={editing.ends_on} onChange={(e) => set("ends_on", e.target.value)} className={field} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-500">Button text</span>
                  <input maxLength={40} value={editing.cta_label} onChange={(e) => set("cta_label", e.target.value)} placeholder="Book now" className={field} />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={editing.is_published} onChange={(e) => set("is_published", e.target.checked)} />
                Show on the website
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="sa-3d-btn sa-3d-primary mt-5 flex w-full !py-3 text-sm font-extrabold min-h-[46px] disabled:opacity-70"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {editing.id ? "Save changes" : `Create ${editing.kind === "EVENT" ? "event" : "offer"}`}
            </button>
          </form>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={cn(
            "fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xl",
            toast.bad ? "bg-rose-600" : "bg-brand-navy"
          )}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
