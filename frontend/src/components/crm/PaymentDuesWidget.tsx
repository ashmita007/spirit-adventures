'use client';

import React, { useState } from 'react';
import { Wallet, CheckCircle2, Eye } from 'lucide-react';
import { Enquiry } from '@/lib/crm/types';
import { api } from '@/lib/crm/api';
import { formatCrmDate } from '@/lib/crm/utils';

interface PaymentDuesWidgetProps {
  paymentDues: Enquiry[];
  onSelectEnquiry: (id: number) => void;
  onRefresh: () => void;
  onNotify?: (msg: string, bad?: boolean) => void;
}

export const PaymentDuesWidget: React.FC<PaymentDuesWidgetProps> = ({
  paymentDues,
  onSelectEnquiry,
  onRefresh,
  onNotify,
}) => {
  const [activeEnquiryId, setActiveEnquiryId] = useState<number | null>(null);
  const [amountReceived, setAmountReceived] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  const handleUpdatePayment = async (enq: Enquiry) => {
    if (!amountReceived || amountReceived <= 0) return;
    setLoading(true);
    try {
      const newAdvance = Number(enq.advance_paid || 0) + Number(amountReceived);
      await api.updatePayment(enq.id, newAdvance);
      await api.addComment(
        enq.id,
        `Collected payment installment of ₹${amountReceived.toLocaleString('en-IN')}. Updated advance: ₹${newAdvance.toLocaleString('en-IN')}`,
        'advance_collected'
      );
      setActiveEnquiryId(null);
      setAmountReceived(0);
      onNotify?.(`Recorded ₹${amountReceived.toLocaleString('en-IN')} payment for ${enq.name}.`);
      onRefresh();
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to record payment.', true);
    } finally {
      setLoading(false);
    }
  };

  const totalPendingSum = paymentDues.reduce((sum, e) => sum + Number(e.balance_amount || 0), 0);

  return (
    <div className="crm-card overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">Payment Dues &amp; Balances</h2>
            <p className="text-xs text-slate-500">Outstanding balances for active bookings</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] font-semibold text-slate-500 block uppercase">Total Due</span>
          <span className="font-bold text-rose-600 font-mono text-sm">
            ₹{totalPendingSum.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      <div className="p-4">
        {paymentDues.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">All expedition balances are cleared.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {paymentDues.map((enq) => {
              const isCollecting = activeEnquiryId === enq.id;
              return (
                <div key={enq.id} className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200 text-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button type="button" onClick={() => onSelectEnquiry(enq.id)} className="font-semibold text-slate-900 hover:text-[#0A6FAE] text-sm text-left truncate block cursor-pointer">
                        {enq.name}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                        <span className="font-medium text-slate-700">{enq.tour_name}</span>
                        <span>•</span>
                        <span className="text-[#0A6FAE] font-medium">{formatCrmDate(enq.date_of_travel)}</span>
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <span className="text-xs font-bold text-rose-600 block">
                        ₹{Number(enq.balance_amount).toLocaleString('en-IN')} Due
                      </span>
                      <span className="text-[10px] text-emerald-700 font-medium">
                        Paid: ₹{Number(enq.advance_paid).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                    <span className="text-slate-600">
                      Total: ₹{Number(enq.total_amount).toLocaleString('en-IN')} ({enq.total_people} Pax)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => onSelectEnquiry(enq.id)} className="crm-btn crm-btn-secondary h-7 px-2.5 text-[11px]">
                        <Eye className="h-3 w-3" /> Open
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveEnquiryId(isCollecting ? null : enq.id);
                          setAmountReceived(0);
                        }}
                        className="crm-btn crm-btn-primary h-7 px-2.5 text-[11px]"
                      >
                        {isCollecting ? 'Cancel' : '+ Collect'}
                      </button>
                    </div>
                  </div>

                  {isCollecting && (
                    <div className="pt-2 border-t border-slate-200 flex gap-2 items-center">
                      <div className="relative flex-1">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">₹</span>
                        <input
                          type="number"
                          min="1"
                          placeholder="Amount collected…"
                          value={amountReceived || ''}
                          onChange={(e) => setAmountReceived(Number(e.target.value))}
                          className="crm-input w-full pl-6 pr-2.5 py-1.5 text-xs font-mono font-semibold"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={loading || !amountReceived || amountReceived <= 0}
                        onClick={() => handleUpdatePayment(enq)}
                        className="crm-btn crm-btn-primary h-8 px-3 text-xs disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Record
                      </button>
                    </div>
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
