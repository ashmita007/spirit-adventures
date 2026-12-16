'use client';

import React, { useState } from 'react';
import { Phone, User, Send, Eye } from 'lucide-react';
import { Enquiry } from '@/lib/crm/types';
import { api } from '@/lib/crm/api';
import { CALL_STATUS_OPTIONS, formatCrmDate } from '@/lib/crm/utils';
import { Select } from '@/components/ui/select';

interface TodayFollowupsWidgetProps {
  followups: Enquiry[];
  onSelectEnquiry: (id: number) => void;
  onRefresh: () => void;
  onNotify?: (msg: string, bad?: boolean) => void;
}

export const TodayFollowupsWidget: React.FC<TodayFollowupsWidgetProps> = ({
  followups,
  onSelectEnquiry,
  onRefresh,
  onNotify,
}) => {
  const [activeEnquiryId, setActiveEnquiryId] = useState<number | null>(null);
  const [quickComment, setQuickComment] = useState('');
  const [callStatus, setCallStatus] = useState('connected');
  const [loading, setLoading] = useState(false);

  const handleQuickSubmit = async (e: React.FormEvent, enqId: number) => {
    e.preventDefault();
    if (!quickComment.trim()) return;
    setLoading(true);
    try {
      await api.addComment(enqId, quickComment.trim(), callStatus);
      setQuickComment('');
      setActiveEnquiryId(null);
      onNotify?.('Follow-up call logged.');
      onRefresh();
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to log call.', true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="crm-card overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <Phone className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">Today&apos;s Follow-Up Queue</h2>
            <p className="text-xs text-slate-500">Scheduled callbacks &amp; overdue follow-ups</p>
          </div>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-mono text-xs font-semibold">
          {followups.length} Due
        </span>
      </div>

      <div className="p-4">
        {followups.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">All scheduled follow-up calls are up to date.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {followups.map((enq) => {
              const isLogging = activeEnquiryId === enq.id;
              return (
                <div key={enq.id} className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200 text-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button type="button" onClick={() => onSelectEnquiry(enq.id)} className="font-semibold text-slate-900 hover:text-[#0A6FAE] text-sm text-left truncate block cursor-pointer">
                        {enq.name}
                      </button>
                      <a href={`tel:${enq.contact}`} className="text-xs text-[#0A6FAE] font-mono font-medium inline-flex items-center gap-1 hover:underline mt-0.5">
                        <Phone className="h-3 w-3" /> {enq.contact}
                      </a>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[11px] font-medium text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded block">
                        {enq.tour_name}
                      </span>
                      <span className="text-[10px] text-rose-600 font-semibold mt-1 block">
                        {formatCrmDate(enq.followup_date)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                    <span className="flex items-center gap-1 text-slate-600">
                      <User className="h-3 w-3 text-slate-400" /> {enq.sales_person_name || 'Unassigned'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => onSelectEnquiry(enq.id)} className="crm-btn crm-btn-secondary h-7 px-2.5 text-[11px]">
                        <Eye className="h-3 w-3" /> Open
                      </button>
                      <button type="button" onClick={() => setActiveEnquiryId(isLogging ? null : enq.id)} className="crm-btn crm-btn-primary h-7 px-2.5 text-[11px]">
                        {isLogging ? 'Cancel' : '+ Log Call'}
                      </button>
                    </div>
                  </div>

                  {isLogging && (
                    <form onSubmit={(e) => handleQuickSubmit(e, enq.id)} className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row gap-2">
                      <Select value={callStatus} onChange={(e) => setCallStatus(e.target.value)} className="crm-input px-2 py-1.5 text-xs sm:w-40">
                        {CALL_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </Select>
                      <input type="text" required placeholder="Call notes…" value={quickComment} onChange={(e) => setQuickComment(e.target.value)} className="crm-input flex-1 px-2.5 py-1.5 text-xs" />
                      <button type="submit" disabled={loading} className="crm-btn crm-btn-primary h-8 px-3 text-xs disabled:opacity-50">
                        <Send className="h-3 w-3" /> Save
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
