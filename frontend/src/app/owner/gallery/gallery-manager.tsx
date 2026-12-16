"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle, Check, Copy, Eye, EyeOff, ExternalLink, ImagePlus, Link2, Loader2, LifeBuoy, Star, Trash2, X,
} from "lucide-react";
import { ownerFetch } from "@/lib/owner-fetch";
import { cn } from "@/lib/utils";
import MediaUploadButton from "@/components/owner/media-upload-button";

interface GalleryItem {
  id: number;
  title: string;
  category: string;
  image_url: string;
  caption: string;
  location: string;
  ordering: number;
  is_featured: boolean;
  is_published: boolean;
}

const field =
  "sa-3d-input w-full px-3.5 py-2.5 text-base sm:text-sm text-slate-900";

export default function GalleryManager() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [toast, setToast] = useState<{ msg: string; bad?: boolean } | null>(null);
  const [filter, setFilter] = useState("All");
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [newCategory, setNewCategory] = useState("Mountains");
  const [newLocation, setNewLocation] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [others, setOthers] = useState<{ folder: string; type: string; url: string; name: string }[] | null>(null);

  const say = (msg: string, bad = false) => {
    setToast({ msg, bad });
    window.setTimeout(() => setToast(null), 4000);
  };

  const load = useCallback(async () => {
    const [g, s] = await Promise.all([
      ownerFetch("/api/v1/owner/gallery/").then((r) => r.json()).catch(() => null),
      ownerFetch("/api/v1/owner/media/status/").then((r) => r.json()).catch(() => null),
    ]);
    if (g?.success) {
      setItems(g.data.items);
      setCategories(g.data.categories);
    }
    setConfigured(Boolean(s?.data?.configured));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addItems = async (urls: string[], titleFrom: string[] = []) => {
    if (urls.length === 0) return;
    const res = await ownerFetch("/api/v1/owner/gallery/", {
      method: "POST",
      body: JSON.stringify({
        items: urls.map((u, i) => ({
          image_url: u,
          title: titleFrom[i] || "",
          category: newCategory,
          location: newLocation,
        })),
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      say(json?.message || "Could not add the photo.", true);
      return;
    }
    setItems((prev) => [...json.data, ...prev]);
    if (!categories.includes(newCategory)) setCategories((c) => [...c, newCategory].sort());
    say(json.message);
  };

  const save = async (id: number, patch: Partial<GalleryItem>) => {
    const res = await ownerFetch(`/api/v1/owner/gallery/${id}/`, { method: "POST", body: JSON.stringify(patch) });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      say(json?.message || "Could not save.", true);
      return false;
    }
    setItems((prev) => prev.map((g) => (g.id === id ? json.data : g)));
    return true;
  };

  const remove = async (g: GalleryItem) => {
    if (!window.confirm(`Remove "${g.title}" from the gallery?`)) return;
    const res = await ownerFetch(`/api/v1/owner/gallery/${g.id}/`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== g.id));
      say("Photo removed");
    } else say("Could not remove the photo.", true);
  };

  // Lost rows after a database reset: the files are still on Cloudinary
  const recoverUploads = async () => {
    setRecovering(true);
    const res = await ownerFetch("/api/v1/owner/media/recover/", { method: "POST" });
    const json = await res.json().catch(() => null);
    setRecovering(false);
    if (!res.ok || !json?.success) {
      say(json?.message || "Could not reach Cloudinary.", true);
      return;
    }
    if (json.data.gallery_added.length) await load();
    setOthers(json.data.other_uploads);
    say(json.message);
  };

  // Uploaded files are collected and added to the gallery in one go
  const pending = useRef<{ url: string; title: string }[]>([]);

  const shown = filter === "All" ? items : items.filter((g) => g.category === filter);
  const live = items.filter((g) => g.is_published).length;

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#062c4a]">Gallery</h1>
          <p className="mt-1 text-sm text-slate-600">
            {items.length} photos · {live} live on{" "}
            <Link href="/gallery" target="_blank" className="font-semibold text-[#0b71b3] hover:underline">
              /gallery <ExternalLink className="inline h-3 w-3" />
            </Link>
            . New photos show on the site within a minute.
          </p>
        </div>
        {configured && (
          <button
            type="button"
            onClick={recoverUploads}
            disabled={recovering}
            className="sa-3d-btn sa-3d-light !px-4 !py-2.5 !text-xs !rounded-xl min-h-[42px] w-fit disabled:opacity-60"
            title="Puts back gallery photos that are on Cloudinary but missing here"
          >
            {recovering ? <Loader2 className="h-4 w-4 animate-spin" /> : <LifeBuoy className="h-4 w-4 text-[#0b71b3]" />}
            Recover uploads
          </button>
        )}
      </div>

      {others && (
        <section className="sa-3d-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display font-extrabold text-[#062c4a]">Other uploads found on Cloudinary ({others.length})</h2>
            <button type="button" onClick={() => setOthers(null)} aria-label="Close" className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[40px] min-w-[40px]">
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Trip photos, videos and other files that no page uses right now. Copy a link and paste it into the trip under Trips.
          </p>
          {others.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Nothing else to re-attach.</p>
          ) : (
            <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((o) => (
                <li key={o.url} className="flex items-center gap-3 rounded-xl border-2 border-[#dbe8f4] bg-[#eef5fb]/40 p-2.5">
                  <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {o.type === "image" ? (
                      <Image src={o.url} alt="" fill sizes="64px" className="object-cover" />
                    ) : (
                      <video src={o.url} muted preload="metadata" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#062c4a]">{o.name}</p>
                    <p className="text-[10px] font-bold uppercase text-slate-500">{o.folder} · {o.type}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(o.url);
                      say("Link copied");
                    }}
                    aria-label="Copy link"
                    className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[38px] min-w-[38px]"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {configured === false && (
        <div className="flex gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 shadow-[0_4px_0_rgba(217,119,6,0.2)]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Cloudinary is not connected yet, so uploads are off.</p>
            <p className="mt-1 text-amber-900">
              Add <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-xs">CLOUDINARY_URL</code> (from Cloudinary → Settings → API Keys) to the backend
              environment and restart it. Until then you can still add photos by pasting a link.
            </p>
          </div>
        </div>
      )}

      {/* Add photos */}
      <section className="sa-3d-card p-5">
        <div className="flex items-center gap-2.5">
          <span className="sa-3d-icon flex h-8 w-8 items-center justify-center rounded-xl text-[#0b71b3]">
            <ImagePlus className="h-4 w-4" />
          </span>
          <h2 className="font-display font-extrabold text-[#062c4a]">Add gallery photos</h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold text-[#062c4a]">Category</span>
            <input list="gallery-cats" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className={field} />
            <datalist id="gallery-cats">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold text-[#062c4a]">Location (optional)</span>
            <input value={newLocation} onChange={(e) => setNewLocation(e.target.value)} placeholder="e.g. Coorg, Karnataka" className={field} />
          </label>
          <div className="flex flex-wrap gap-2">
            {configured !== false && (
              <MediaUploadButton
                folder="gallery"
                multiple
                label="Add photos"
                onUploaded={(r, f) => pending.current.push({ url: r.url, title: f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") })}
                onError={(m) => say(m, true)}
                onDone={async () => {
                  const batch = pending.current.splice(0);
                  await addItems(batch.map((p) => p.url), batch.map((p) => p.title));
                }}
              />
            )}
            <button
              type="button"
              onClick={() => setShowLink((v) => !v)}
              className="sa-3d-btn sa-3d-light !px-4 !py-2.5 !text-xs !rounded-xl min-h-[42px]"
            >
              <Link2 className="h-4 w-4 text-[#0b71b3]" /> Paste link
            </button>
          </div>
        </div>
        {showLink && (
          <form
            className="mt-3 flex flex-col gap-2 sm:flex-row"
            onSubmit={async (e) => {
              e.preventDefault();
              await addItems([linkUrl.trim()]);
              setLinkUrl("");
            }}
          >
            <input
              type="url"
              required
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/.../photo.jpg"
              className={field}
            />
            <button type="submit" className="sa-3d-btn sa-3d-navy !px-5 !py-2.5 !text-xs !rounded-xl !text-[#ffd60a] min-h-[42px]">Add</button>
          </form>
        )}
        <p className="mt-3 text-[11px] text-slate-500">
          Pick several photos at once. Landscape photos at least 1600px wide look best. Max 10 MB each.
        </p>
      </section>

      {/* Filter */}
      <div className="flex gap-2 overflow-x-auto px-1 pt-1 pb-2.5">
        {["All", ...categories.filter((c) => items.some((g) => g.category === c))].map((c) => (
          <button
            type="button"
            key={c}
            onClick={() => setFilter(c)}
            className={cn(
              "sa-3d-btn whitespace-nowrap !rounded-full !px-4 !py-2 !text-xs font-extrabold min-h-[38px]",
              filter === c ? "sa-3d-navy !text-[#ffd60a]" : "sa-3d-light"
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-[#0b71b3]" />
        </div>
      ) : shown.length === 0 ? (
        <div className="sa-3d-card border-dashed py-16 text-center text-sm text-slate-500">
          No photos yet. Use <b>Add photos</b> above.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {shown.map((g) => (
            <figure
              key={g.id}
              className={cn(
                "sa-3d-card group overflow-hidden",
                !g.is_published && "opacity-75"
              )}
            >
              <button type="button" onClick={() => setEditing(g)} className="relative block aspect-[4/3] w-full bg-slate-100 cursor-pointer">
                <Image src={g.image_url} alt={g.title} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover" />
                <span className="absolute left-2.5 top-2.5 rounded-full border border-white/25 bg-[#062c4a]/85 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">{g.category}</span>
                {g.is_featured && (
                  <span className="absolute right-2.5 top-2.5 rounded-full border border-[#062c4a] bg-[#ffd60a] p-1 text-[#062c4a]" title="Featured on home page">
                    <Star className="h-3 w-3 fill-[#062c4a]" />
                  </span>
                )}
                {!g.is_published && (
                  <span className="absolute inset-x-0 bottom-0 bg-[#062c4a]/80 py-1 text-center text-[10px] font-bold text-white">Hidden</span>
                )}
              </button>
              <figcaption className="flex items-center justify-between gap-2 p-3 border-t-2 border-[#dbe8f4]">
                <span className="min-w-0 truncate text-xs font-bold text-[#062c4a]" title={g.title}>{g.title}</span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => save(g.id, { is_published: !g.is_published })}
                    aria-label={g.is_published ? "Hide from site" : "Show on site"}
                    title={g.is_published ? "Hide from site" : "Show on site"}
                    className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[38px] min-w-[38px]"
                  >
                    {g.is_published ? <Eye className="h-4 w-4 text-[#0b71b3]" /> : <EyeOff className="h-4 w-4 text-slate-400" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(g)}
                    aria-label="Remove photo"
                    title="Remove photo"
                    className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[38px] min-w-[38px] !text-rose-600 hover:!bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {/* Edit drawer */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#062c4a]/55 backdrop-blur-[2px] p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Edit photo">
          <form
            className="sa-3d-card max-h-[92dvh] w-full max-w-lg overflow-y-auto !rounded-t-3xl p-5 sm:!rounded-3xl"
            onSubmit={async (e) => {
              e.preventDefault();
              const { id, title, category, caption, location, is_featured, is_published } = editing;
              if (await save(id, { title, category, caption, location, is_featured, is_published })) {
                setEditing(null);
                say("Photo updated");
              }
            }}
          >
            <div className="mb-4 flex items-center justify-between pb-3 border-b-2 border-[#dbe8f4]">
              <h3 className="font-display text-lg font-extrabold text-[#062c4a]">Edit photo</h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[44px] min-w-[44px]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative mb-4 aspect-[16/9] overflow-hidden rounded-xl border-2 border-[#dbe8f4] bg-slate-100">
              <Image src={editing.image_url} alt="" fill sizes="512px" className="object-cover" />
            </div>
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-[#062c4a]">Title</span>
                <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className={field} />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-[#062c4a]">Category</span>
                  <input list="gallery-cats" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className={field} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-[#062c4a]">Location</span>
                  <input value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} className={field} />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-[#062c4a]">Caption</span>
                <textarea rows={2} value={editing.caption} onChange={(e) => setEditing({ ...editing, caption: e.target.value })} className={field} />
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 min-h-[36px]">
                <input type="checkbox" checked={editing.is_featured} onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })} />
                Feature on the home page
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 min-h-[36px]">
                <input type="checkbox" checked={editing.is_published} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} />
                Show on the website
              </label>
            </div>
            <button type="submit" className="sa-3d-btn sa-3d-primary mt-5 flex w-full !py-3 text-sm font-extrabold min-h-[46px]">
              <Check className="h-4 w-4" /> Save photo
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
