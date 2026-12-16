'use client';

import React from 'react';
import { Compass, CheckCircle2, Wallet, Users } from 'lucide-react';
import { DashboardStats } from '@/lib/crm/types';

interface StatsCardsProps {
  stats: DashboardStats | null;
}

export const StatsCards: React.FC<StatsCardsProps> = ({ stats }) => {
  const s: DashboardStats = stats || {
    total_enquiries: 0,
    new_leads: 0,
    confirmed_bookings: 0,
    unassigned_count: 0,
    total_revenue_booked: 0,
    total_advance_collected: 0,
    total_balance_pending: 0,
    total_travelers: 0,
    total_boys: 0,
    total_girls: 0,
    total_couples: 0,
    conversion_rate: 0,
    accommodation_breakdown: { sharing: 0, private_room: 0, tent: 0 },
  };

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="crm-card p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500">Total Enquiries</span>
            <span className="text-[10px] font-bold px-1.5 py-px rounded bg-sky-50 text-[#0A6FAE] border border-sky-200">
              {s.new_leads} new
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
            {s.total_enquiries}
          </div>
          <p className="text-[11px] text-slate-500 truncate">
            {(s.unassigned_count || 0) > 0 ? `${s.unassigned_count} unassigned` : 'All open leads routed'}
          </p>
        </div>
        <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0A6FAE] flex items-center justify-center shrink-0">
          <Compass className="h-4 w-4" aria-hidden />
        </div>
      </div>

      <div className="crm-card p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500">Confirmed</span>
            <span className="text-[10px] font-bold px-1.5 py-px rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
              {s.conversion_rate}%
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
            {s.confirmed_bookings}
          </div>
          <p className="text-[11px] text-slate-500 truncate">Booked &amp; travelled</p>
        </div>
        <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
        </div>
      </div>

      <div className="crm-card p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold text-slate-500 block">Advance Collected</span>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums font-mono mt-0.5 truncate">
            ₹{Number(s.total_advance_collected).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 truncate font-mono">
            Due: <span className="text-rose-600 font-semibold">₹{Number(s.total_balance_pending).toLocaleString('en-IN')}</span>
          </p>
        </div>
        <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#062B49] flex items-center justify-center shrink-0">
          <Wallet className="h-4 w-4" aria-hidden />
        </div>
      </div>

      <div className="crm-card p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold text-slate-500 block">Travelers</span>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
            {s.total_travelers}
          </div>
          <p className="text-[11px] text-slate-500 truncate">
            {s.total_boys}B · {s.total_girls}G · {s.total_couples}C
          </p>
        </div>
        <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
          <Users className="h-4 w-4" aria-hidden />
        </div>
      </div>
    </div>
  );
};
