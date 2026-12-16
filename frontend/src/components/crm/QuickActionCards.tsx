'use client';

import React from 'react';
import { PlusCircle, PhoneCall, Wallet, CalendarDays, ArrowRight } from 'lucide-react';

interface QuickActionCardsProps {
  onOpenNewModal: () => void;
  followupsCount: number;
  paymentDuesCount: number;
  departuresCount: number;
  onNavigateTab: (tab: 'enquiries' | 'followups' | 'dues' | 'calendar' | 'team') => void;
}

export const QuickActionCards: React.FC<QuickActionCardsProps> = ({
  onOpenNewModal,
  followupsCount,
  paymentDuesCount,
  departuresCount,
  onNavigateTab,
}) => {
  return (
    <div data-crm-stagger className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
      <button
        type="button"
        onClick={onOpenNewModal}
        className="sa-3d-card sa-3d-card-interactive p-4 text-left flex items-center gap-3.5 cursor-pointer"
      >
        <div className="sa-3d-icon w-11 h-11 rounded-2xl text-[#0A6FAE] flex items-center justify-center shrink-0">
          <PlusCircle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="font-display font-extrabold text-[#062c4a] text-xs sm:text-sm truncate">
            Add New Lead
          </h4>
          <p className="text-[11px] text-slate-500 truncate">Log &amp; auto-route</p>
        </div>
        <ArrowRight className="h-4 w-4 text-[#0A6FAE] shrink-0 hidden sm:block" />
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('followups')}
        className="sa-3d-card sa-3d-card-interactive p-4 text-left flex items-center gap-3.5 cursor-pointer"
      >
        <div className="sa-3d-icon w-11 h-11 rounded-2xl text-amber-600 flex items-center justify-center shrink-0 relative">
          <PhoneCall className="h-5 w-5" />
          <span className="absolute -top-1.5 -right-1.5 bg-amber-500 text-white text-[10px] font-extrabold px-1.5 py-px rounded-full shadow">
            {followupsCount}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="font-display font-extrabold text-[#062c4a] text-xs sm:text-sm truncate">
            Today&apos;s Follow-ups
          </h4>
          <p className="text-[11px] text-slate-500 truncate">Callback queue</p>
        </div>
        <ArrowRight className="h-4 w-4 text-amber-600 shrink-0 hidden sm:block" />
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('dues')}
        className="sa-3d-card sa-3d-card-interactive p-4 text-left flex items-center gap-3.5 cursor-pointer"
      >
        <div className="sa-3d-icon w-11 h-11 rounded-2xl text-rose-600 flex items-center justify-center shrink-0 relative">
          <Wallet className="h-5 w-5" />
          <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[10px] font-extrabold px-1.5 py-px rounded-full shadow">
            {paymentDuesCount}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="font-display font-extrabold text-[#062c4a] text-xs sm:text-sm truncate">
            Payment Dues
          </h4>
          <p className="text-[11px] text-slate-500 truncate">Collect balances</p>
        </div>
        <ArrowRight className="h-4 w-4 text-rose-600 shrink-0 hidden sm:block" />
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('calendar')}
        className="sa-3d-card sa-3d-card-interactive p-4 text-left flex items-center gap-3.5 cursor-pointer"
      >
        <div className="sa-3d-icon w-11 h-11 rounded-2xl text-[#0b71b3] flex items-center justify-center shrink-0 relative">
          <CalendarDays className="h-5 w-5" />
          <span className="absolute -top-1.5 -right-1.5 bg-[#0A6FAE] text-white text-[10px] font-extrabold px-1.5 py-px rounded-full shadow">
            {departuresCount}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="font-display font-extrabold text-[#062c4a] text-xs sm:text-sm truncate">
            Departures
          </h4>
          <p className="text-[11px] text-slate-500 truncate">Batch calendar</p>
        </div>
        <ArrowRight className="h-4 w-4 text-[#0A6FAE] shrink-0 hidden sm:block" />
      </button>
    </div>
  );
};
