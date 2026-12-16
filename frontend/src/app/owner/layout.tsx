"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, Users, Mountain, BarChart3, Settings, 
  Compass, Eye, ExternalLink, Menu, X, CheckCircle2, ChevronRight,
  ShieldCheck, PhoneCall, Sparkles, LogOut, BookOpen, Briefcase, Image as ImageIcon, Mail, UserRound, Gift, LayoutTemplate
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ownerFetch } from "@/lib/owner-fetch";

export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const crmUrl = "/crm";

  // The login screen renders on its own, without the portal chrome
  if (pathname === "/owner/login") return <>{children}</>;

  const signOut = async () => {
    await ownerFetch("/api/v1/auth/logout/", { method: "POST", body: "{}" }).catch(() => null);
    window.location.href = "/owner/login";
  };

  const navigation = [
    {
      name: "Today",
      href: "/owner",
      icon: LayoutDashboard,
      exact: true,
      badge: "",
    },
    {
      name: "Leads",
      href: "/owner/leads",
      icon: Users,
      exact: false,
    },
    {
      name: "Inbox",
      href: "/owner/inbox",
      icon: Mail,
      exact: false,
    },
    {
      name: "Trips",
      href: "/owner/packages",
      icon: Mountain,
      exact: false,
    },
    {
      name: "Gallery",
      href: "/owner/gallery",
      icon: ImageIcon,
      exact: false,
    },
    {
      name: "Offers",
      href: "/owner/offers",
      icon: Gift,
      exact: false,
    },
    {
      name: "Landing page",
      href: "/owner/homepage",
      icon: LayoutTemplate,
      exact: false,
    },
    {
      name: "Team",
      href: "/owner/team",
      icon: UserRound,
      exact: false,
    },
    {
      name: "Analytics",
      href: "/owner/analytics",
      icon: BarChart3,
      exact: false,
    },
    {
      name: "Settings",
      href: "/owner/settings",
      icon: Settings,
      exact: false,
    },
    {
      name: "Help",
      href: "/owner/help",
      icon: BookOpen,
      exact: false,
    },
  ];

  const isLinkActive = (item: typeof navigation[0]) => {
    if (item.exact) {
      return pathname === item.href;
    }
    return pathname.startsWith(item.href);
  };

  return (
    <div className="sa-workspace min-h-dvh bg-[#eef5fb] text-slate-900 font-sans selection:bg-brand-ocean selection:text-white flex">
      {/* 1. DESKTOP PERMANENT SIDEBAR */}
      <aside className="hidden lg:flex flex-col w-56 bg-white border-r border-[#dbe8f4] flex-shrink-0 justify-between">
        <div>
          {/* Brand Header with Official Logo */}
          <div className="p-3.5 border-b border-[#dbe8f4] flex items-center justify-between">
            <Link href="/owner" className="flex items-center">
              <div className="bg-white px-3 py-1.5 rounded-xl border border-[#083D68] shadow-[0_2px_0_#083D68] flex items-center justify-center">
                <img src="/images/logo.png" alt="Spirit Adventures Logo" className="h-6 w-auto object-contain" />
              </div>
            </Link>
          </div>

          {/* Navigation Items */}
          <nav className="p-2.5 space-y-1">
            {navigation.map((item) => {
              const active = isLinkActive(item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "relative flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition group",
                    active
                      ? "sa-3d-btn sa-3d-navy !justify-between !w-full !px-3 !py-2 !rounded-xl !text-[#ffd60a] font-extrabold"
                      : "font-semibold text-slate-600 hover:text-[#062c4a] hover:bg-[#eef5fb]"
                  )}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={cn("w-4 h-4 transition", active ? "text-[#ffd60a]" : "text-slate-400 group-hover:text-[#0b71b3]")} />
                    <span>{item.name}</span>
                  </div>

                  {item.badge && (
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-[10px] font-bold",
                      active ? "bg-white/20 text-white" : "bg-[#eef5fb] text-[#062c4a] border border-[#083D68]/15"
                    )}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Quick Links */}
        <div className="p-4 border-t-2 border-[#dbe8f4] space-y-2.5 bg-[#eef5fb]/60">
          <Link
            href="/"
            target="_blank"
            className="sa-3d-btn sa-3d-light !justify-between !w-full !px-3 !py-2 !rounded-xl !text-xs font-bold"
          >
            <div className="flex items-center space-x-2">
              <Eye className="w-3.5 h-3.5 text-[#0b71b3]" />
              <span>Website</span>
            </div>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </Link>

          <a
            href={crmUrl}
            className="sa-3d-btn sa-3d-light !justify-between !w-full !px-3 !py-2 !rounded-xl !text-xs font-bold"
          >
            <div className="flex items-center space-x-2">
              <Briefcase className="w-3.5 h-3.5 text-[#0b71b3]" />
              <span>Sales CRM</span>
            </div>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </a>

          <a
            href="/admin/"
            target="_blank"
            rel="noopener noreferrer"
            className="sa-3d-btn sa-3d-light !justify-between !w-full !px-3 !py-2 !rounded-xl !text-xs font-bold"
          >
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Database admin</span>
            </div>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </a>

          <button
            type="button"
            onClick={signOut}
            className="sa-3d-btn sa-3d-light !justify-start !w-full !px-3 !py-2 !rounded-xl !text-xs font-bold !text-rose-600 hover:!bg-rose-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* 2. MOBILE SIDEBAR DRAWER */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#062c4a]/50 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-72 bg-white h-full shadow-2xl flex flex-col justify-between p-4 z-10 animate-fade-in border-r-2 border-[#083D68] overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b-2 border-[#dbe8f4]">
                <Link href="/owner" onClick={() => setSidebarOpen(false)} className="flex items-center">
                  <div className="bg-white px-3 py-1.5 rounded-xl border-2 border-[#083D68] shadow-[0_3px_0_#083D68] flex items-center justify-center">
                    <img src="/images/logo.png" alt="Spirit Adventures Logo" className="h-7 w-auto object-contain" />
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close menu"
                  className="sa-3d-btn sa-3d-light !p-2 !rounded-xl min-h-[44px] min-w-[44px]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="mt-4 space-y-2">
                {navigation.map((item) => {
                  const active = isLinkActive(item);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[15px] transition min-h-[44px]",
                        active
                          ? "sa-3d-btn sa-3d-navy !justify-between !w-full !px-3.5 !py-2.5 !rounded-xl !text-[#ffd60a] font-extrabold"
                          : "font-semibold text-slate-700 hover:bg-[#eef5fb]"
                      )}
                    >
                      <div className="flex items-center space-x-3">
                        <Icon className={cn("w-4 h-4", active ? "text-[#ffd60a]" : "text-slate-400")} />
                        <span>{item.name}</span>
                      </div>
                      {item.badge && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#eef5fb] text-[#062c4a] font-bold border border-[#083D68]/15">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 mt-4 border-t-2 border-[#dbe8f4] space-y-2">
              <Link href="/" target="_blank" className="sa-3d-btn sa-3d-light !justify-between !w-full !px-3.5 !py-2.5 !rounded-xl !text-xs font-bold min-h-[44px]">
                <span>Website</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </Link>
              <a href={crmUrl} className="sa-3d-btn sa-3d-light !justify-between !w-full !px-3.5 !py-2.5 !rounded-xl !text-xs font-bold min-h-[44px]">
                <span>Sales CRM</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </a>
              <button type="button" onClick={signOut} className="sa-3d-btn sa-3d-light !justify-start !w-full !px-3.5 !py-2.5 !rounded-xl !text-xs font-bold !text-rose-600 min-h-[44px]">
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. MAIN CONTENT CONTAINER */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b-2 border-[#dbe8f4] px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden sa-3d-btn sa-3d-light !p-2.5 !rounded-xl min-h-[44px] min-w-[44px]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-2 text-xs min-w-0">
              <span className="truncate font-display text-base sm:text-lg font-extrabold text-[#062c4a]">
                {navigation.find(n => isLinkActive(n))?.name || "Today"}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            <Link
              href="/"
              target="_blank"
              className="sa-3d-btn sa-3d-light !px-3.5 !py-2 !rounded-xl !text-xs font-bold min-h-[40px]"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#0b71b3]" />
              <span className="hidden sm:inline">View website</span>
            </Link>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
