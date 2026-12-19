"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, Mountain, BarChart3, Settings,
  Eye, ExternalLink, Menu, X, ShieldCheck, LogOut, BookOpen, Briefcase,
  Image as ImageIcon, Mail, UserRound, Gift, LayoutTemplate,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ownerFetch } from "@/lib/owner-fetch";
import { HEADER_ACTIONS_ID } from "@/components/owner/header-actions";

type NavItem = { name: string; href: string; icon: LucideIcon; exact?: boolean };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "",
    items: [
      { name: "Today", href: "/owner", icon: LayoutDashboard, exact: true },
      { name: "Leads", href: "/owner/leads", icon: Users },
      { name: "Inbox", href: "/owner/inbox", icon: Mail },
    ],
  },
  {
    label: "Website",
    items: [
      { name: "Trips", href: "/owner/packages", icon: Mountain },
      { name: "Gallery", href: "/owner/gallery", icon: ImageIcon },
      { name: "Offers", href: "/owner/offers", icon: Gift },
      { name: "Landing page", href: "/owner/homepage", icon: LayoutTemplate },
    ],
  },
  {
    label: "Workspace",
    items: [
      { name: "Team", href: "/owner/team", icon: UserRound },
      { name: "Analytics", href: "/owner/analytics", icon: BarChart3 },
      { name: "Settings", href: "/owner/settings", icon: Settings },
      { name: "Help", href: "/owner/help", icon: BookOpen },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const navItemClass = (active: boolean) =>
  cn(
    "flex items-center gap-2 h-8 max-lg:h-11 px-2 rounded-md text-[13px] transition-colors",
    active
      ? "bg-[#ebebeb] text-[#333333] font-medium"
      : "text-[#666666] hover:bg-[#f1f1f1] hover:text-[#333333]"
  );

export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close the mobile drawer with Escape
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSidebarOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  // The login screen renders on its own, without the portal chrome
  if (pathname === "/owner/login") return <>{children}</>;

  const signOut = async () => {
    await ownerFetch("/api/v1/auth/logout/", { method: "POST", body: "{}" }).catch(() => null);
    window.location.href = "/owner/login";
  };

  const isLinkActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  const current = ALL_ITEMS.find(isLinkActive) ?? ALL_ITEMS[0];
  const CurrentIcon = current.icon;

  const sidebarBody = (onNavigate?: () => void) => (
    <>
      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {NAV_GROUPS.map((group) => (
          <div key={group.label || "main"} className="mt-3 first:mt-1">
            {group.label && (
              <p className="px-2 pb-1 text-[11px] font-medium text-[#737373]">{group.label}</p>
            )}
            <nav className="space-y-px" aria-label={group.label || "Main"}>
              {group.items.map((item) => {
                const active = isLinkActive(item);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={navItemClass(active)}
                  >
                    <Icon className={cn("w-4 h-4 shrink-0", active ? "text-[#333333]" : "text-[#999999]")} strokeWidth={1.75} />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="border-t border-[#ebebeb] px-2 py-2 space-y-px">
        <Link href="/" target="_blank" className={navItemClass(false)}>
          <Eye className="w-4 h-4 text-[#999999]" strokeWidth={1.75} />
          <span className="flex-1">Website</span>
          <ExternalLink className="w-3 h-3 text-[#b3b3b3]" />
        </Link>
        <a href="/crm" className={navItemClass(false)}>
          <Briefcase className="w-4 h-4 text-[#999999]" strokeWidth={1.75} />
          <span className="flex-1">Sales CRM</span>
        </a>
        <a href="/admin/" target="_blank" rel="noopener noreferrer" className={navItemClass(false)}>
          <ShieldCheck className="w-4 h-4 text-[#999999]" strokeWidth={1.75} />
          <span className="flex-1">Database admin</span>
          <ExternalLink className="w-3 h-3 text-[#b3b3b3]" />
        </a>
        <button
          type="button"
          onClick={signOut}
          className={cn(navItemClass(false), "w-full hover:!text-rose-600 hover:!bg-rose-50")}
        >
          <LogOut className="w-4 h-4" strokeWidth={1.75} />
          <span>Sign out</span>
        </button>
      </div>
    </>
  );

  const workspaceHeader = (
    <Link href="/owner" className="flex items-center gap-2 h-8 px-2 rounded-md hover:bg-[#f1f1f1] transition-colors min-w-0">
      <img src="/images/favicon.png" alt="" className="h-5 w-5 rounded shrink-0 border border-[#ebebeb] bg-white" />
      <span className="text-[13px] font-semibold text-[#333333] truncate">Spirit Adventures</span>
    </Link>
  );

  return (
    <div className="sa-workspace h-dvh bg-[#fcfcfc] flex overflow-hidden selection:bg-[#0A6FAE] selection:text-white">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-[220px] shrink-0">
        <div className="px-2 pt-3 pb-1">{workspaceHeader}</div>
        {sidebarBody()}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="fixed inset-0 bg-black/30" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-72 bg-[#fcfcfc] h-full flex flex-col border-r border-[#ebebeb] shadow-xl animate-fade-in">
            <div className="flex items-center justify-between px-2 pt-3 pb-1 gap-2">
              {workspaceHeader}
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
                className="grid place-items-center h-10 w-10 rounded-md text-[#666666] hover:bg-[#f1f1f1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {sidebarBody(() => setSidebarOpen(false))}
          </div>
        </div>
      )}

      {/* Main panel: white sheet inset from the gray frame, as in Twenty */}
      <div className="flex-1 min-w-0 flex flex-col lg:py-2 lg:pr-2">
        <div className="flex-1 min-h-0 flex flex-col bg-white lg:rounded-lg lg:border lg:border-[#ebebeb] overflow-hidden">
          <header className="shrink-0 h-12 px-3 sm:px-4 flex items-center justify-between gap-3 border-b border-[#ebebeb] bg-white">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
                className="lg:hidden grid place-items-center h-10 w-10 -ml-2 rounded-md text-[#666666] hover:bg-[#f1f1f1]"
              >
                <Menu className="w-4 h-4" />
              </button>
              <CurrentIcon className="w-4 h-4 text-[#999999] shrink-0" strokeWidth={1.75} />
              <h1 className="text-[13px] font-medium text-[#333333] truncate">{current.name}</h1>
            </div>

            {/* Pages render their primary actions here through <HeaderActions> */}
            <div id={HEADER_ACTIONS_ID} className="flex items-center justify-end gap-2 min-w-0 shrink-0" />
          </header>

          <main className="flex-1 overflow-y-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
