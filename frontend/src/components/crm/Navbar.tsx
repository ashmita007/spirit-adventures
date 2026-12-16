'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  List,
  CreditCard,
  Users2,
  Plus,
  CalendarClock,
  UserPlus,
  Target,
  Layers,
  ChevronDown,
  UserCircle2,
  LogOut,
  ShieldCheck,
  Briefcase,
  FileSpreadsheet,
} from 'lucide-react';
import { api } from '@/lib/crm/api';
import { useAuth } from '@/components/crm/auth-context';
import { roleLabel } from '@/lib/crm/utils';

type CrmTab = 'enquiries' | 'followups' | 'dues' | 'calendar' | 'team';

interface NavbarProps {
  activeTab: CrmTab;
  setActiveTab: (tab: CrmTab) => void;
  onOpenNewModal: () => void;
  onOpenAddCounsellor?: () => void;
  onOpenSetTarget?: () => void;
  exportCsvParams?: {
    status?: string;
    sales_person_id?: number;
    search?: string;
    accommodation_type?: string;
  };
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenNewModal,
  onOpenAddCounsellor,
  onOpenSetTarget,
  exportCsvParams,
}) => {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const auth = useAuth();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
        setUserMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const exportUrl = api.getExportCsvUrl(exportCsvParams);
  const menuItemClass =
    'w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0A6FAE] flex items-center gap-2 transition cursor-pointer';

  const navBtn = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition cursor-pointer whitespace-nowrap ${
      active ? 'bg-white/15 text-white font-semibold' : 'text-slate-200 hover:text-white hover:bg-white/10'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full bg-[#062B49] text-white border-b border-slate-800/80 shadow-xs" ref={dropdownRef}>
      <div className="max-w-[1480px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-3">
        {/* Left: Brand + Primary Tabs */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('enquiries')}
            className="flex items-center gap-2 text-left cursor-pointer shrink-0"
          >
            <span className="bg-white rounded-md px-2 py-1 shadow-2xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/logo.png" alt="Spirit Adventures" width={564} height={149} className="h-5 w-auto" />
            </span>
            <span className="hidden xl:inline font-semibold text-sm tracking-tight text-white">
              Sales CRM
            </span>
          </button>

          <nav className="hidden lg:flex items-center gap-1" aria-label="CRM navigation">
            <button type="button" onClick={() => setActiveTab('enquiries')} className={navBtn(activeTab === 'enquiries')}>
              <List className="h-3.5 w-3.5" />
              <span>Leads</span>
            </button>

            <button type="button" onClick={() => setActiveTab('followups')} className={navBtn(activeTab === 'followups')}>
              <CalendarClock className="h-3.5 w-3.5" />
              <span>Follow-ups</span>
            </button>

            <button type="button" onClick={() => setActiveTab('dues')} className={navBtn(activeTab === 'dues')}>
              <CreditCard className="h-3.5 w-3.5" />
              <span>Payments</span>
            </button>

            <button type="button" onClick={() => setActiveTab('calendar')} className={navBtn(activeTab === 'calendar')}>
              <Layers className="h-3.5 w-3.5" />
              <span>Departures</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setOpenDropdown(openDropdown === 'management' ? null : 'management');
                  setUserMenuOpen(false);
                }}
                aria-expanded={openDropdown === 'management'}
                className={navBtn(activeTab === 'team' || openDropdown === 'management')}
              >
                <Users2 className="h-3.5 w-3.5" />
                <span>Counsellors</span>
                <ChevronDown className="h-3 w-3 opacity-75" />
              </button>

              {openDropdown === 'management' && (
                <div className="crm-pop absolute left-0 mt-1.5 w-56 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('team');
                      setOpenDropdown(null);
                    }}
                    className={menuItemClass}
                  >
                    <Briefcase className="h-3.5 w-3.5 text-[#0A6FAE]" />
                    Team &amp; Targets Overview
                  </button>
                  {auth.isManager && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('team');
                          setOpenDropdown(null);
                          onOpenAddCounsellor?.();
                        }}
                        className={menuItemClass}
                      >
                        <UserPlus className="h-3.5 w-3.5 text-emerald-600" />
                        Create Counsellor Account
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('team');
                          setOpenDropdown(null);
                          onOpenSetTarget?.();
                        }}
                        className={menuItemClass}
                      >
                        <Target className="h-3.5 w-3.5 text-amber-600" />
                        Configure Monthly Target
                      </button>
                    </>
                  )}
                  <div className="border-t border-slate-100 my-1" />
                  <a href={exportUrl} onClick={() => setOpenDropdown(null)} className={menuItemClass}>
                    <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" />
                    Export Filtered CSV
                  </a>
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Right: New Lead + Profile */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenNewModal}
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#38BDF8] hover:bg-sky-300 text-[#062B49] text-xs font-bold transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Lead</span>
          </button>

          <div className="relative pl-1 border-l border-white/15">
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(!userMenuOpen);
                setOpenDropdown(null);
              }}
              aria-expanded={userMenuOpen}
              aria-label="Account menu"
              className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              <UserCircle2 className="h-6 w-6 text-sky-200" />
              <div className="hidden 2xl:block text-left leading-tight">
                <p className="text-xs font-semibold text-white">{auth.user?.display_name || 'Team'}</p>
                <p className="text-[10px] text-sky-200/80">{roleLabel(auth.user?.role)}</p>
              </div>
              <ChevronDown className="h-3 w-3 text-slate-300 hidden sm:block" />
            </button>

            {userMenuOpen && (
              <div className="crm-pop absolute right-0 mt-1.5 w-64 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-50">
                <div className="px-3.5 py-2 border-b border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{auth.user?.display_name}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {roleLabel(auth.user?.role)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono truncate mt-0.5">{auth.user?.email}</p>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setActiveTab('team');
                    }}
                    className={menuItemClass}
                  >
                    <Target className="h-3.5 w-3.5 text-[#0A6FAE]" />
                    Counsellors &amp; Targets
                  </button>

                  {auth.user?.is_staff && (
                    <Link href="/owner" onClick={() => setUserMenuOpen(false)} className={menuItemClass}>
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Open Owner Portal
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      setUserMenuOpen(false);
                      await auth.logout();
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Tab Rail */}
      <div className="lg:hidden bg-[#08385E] border-t border-white/10">
        <div
          className="flex gap-1.5 overflow-x-auto px-3 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="CRM sections"
        >
          {([
            ['enquiries', 'Leads'],
            ['followups', 'Follow-ups'],
            ['dues', 'Payments'],
            ['calendar', 'Departures'],
            ['team', 'Counsellors'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => setActiveTab(key)}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === key ? 'bg-white text-[#062B49]' : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenNewModal}
            className="shrink-0 rounded-md bg-[#38BDF8] px-3 py-1.5 text-xs font-bold text-[#062B49]"
          >
            + New
          </button>
        </div>
      </div>
    </header>
  );
};
