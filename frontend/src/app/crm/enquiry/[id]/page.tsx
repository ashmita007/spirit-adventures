'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Check,
  CreditCard,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Send,
  User as UserIcon,
} from 'lucide-react';
import { api } from '@/lib/crm/api';
import { Enquiry, User } from '@/lib/crm/types';
import { useAuth } from '@/components/crm/auth-context';
import { CALL_STATUS_OPTIONS, formatCrmDate, STATUS_OPTIONS, statusMeta, whatsappHref } from '@/lib/crm/utils';
import { Select } from '@/components/ui/select';

export default function EnquiryFullProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const auth = useAuth();
  const id = Number(params?.id);

  const [enquiry, setEnquiry] = useState<Enquiry | null>(null);
  const [salespersons, setSalespersons] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [newComment, setNewComment] = useState('');
  const [callStatus, setCallStatus] = useState('connected');
  const [posting, setPosting] = useState(false);

  const [statusVal, setStatusVal] = useState('new');
  const [followupVal, setFollowupVal] = useState('');
  const [counsellorVal, setCounsellorVal] = useState('');
  const [payAmount, setPayAmount] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  };

  const load = useCallback(async () => {
    if (!id || Number.isNaN(id)) {
      setError('Invalid enquiry ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [enq, sps] = await Promise.all([
        api.getEnquiry(id),
        api.getSalespersons().catch(() => []),
      ]);
      setEnquiry(enq);
      setSalespersons(sps);
      setStatusVal(enq.status);
      setFollowupVal(enq.followup_date || '');
      setCounsellorVal(enq.sales_person_id ? String(enq.sales_person_id) : '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Enquiry not found or access denied.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (auth.isLoading) return;
    if (!auth.user) {
      router.replace(`/owner/login?next=/crm/enquiry/${id}`);
      return;
    }
    load();
  }, [auth.isLoading, auth.user, id, load, router]);

  const handleSaveStatusAndMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiry) return;
    try {
      await api.updateEnquiry(enquiry.id, {
        status: statusVal as Enquiry['status'],
        followup_date: followupVal || null,
        ...(auth.isManager ? { sales_person_id: counsellorVal ? Number(counsellorVal) : null } : {}),
      });
      showToast('Lead details updated.');
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update lead.');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiry || !newComment.trim()) return;
    setPosting(true);
    try {
      await api.addComment(enquiry.id, newComment.trim(), callStatus);
      setNewComment('');
      showToast('Note posted.');
      await load();
    } finally {
      setPosting(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiry || !payAmount) return;
    const added = Number(payAmount);
    if (!added || added <= 0) return;
    const newAdv = Number(enquiry.advance_paid || 0) + added;
    await api.updatePayment(enquiry.id, newAdv);
    await api.addComment(enquiry.id, `Recorded ₹${added.toLocaleString('en-IN')} payment.`, 'advance_collected');
    setPayAmount('');
    showToast(`Recorded ₹${added.toLocaleString('en-IN')} payment.`);
    await load();
  };

  if (auth.isLoading || loading) {
    return (
      <div className="min-h-dvh bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-[#0A6FAE]" /> Loading profile…
        </div>
      </div>
    );
  }

  if (error || !enquiry) {
    return (
      <div className="min-h-dvh bg-[#f8fafc] p-6 flex items-center justify-center">
        <div className="crm-card p-6 max-w-md w-full text-center space-y-4">
          <p className="text-sm font-semibold text-rose-700">{error || 'Enquiry not found.'}</p>
          <Link href="/crm" className="crm-btn crm-btn-primary h-9 px-4 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sales CRM
          </Link>
        </div>
      </div>
    );
  }

  const sm = statusMeta(enquiry.status);

  return (
    <div className="min-h-dvh bg-[#f8fafc] py-5 px-4 sm:px-6">
      {toast && (
        <div role="status" className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-lg text-xs font-semibold">
          {toast}
        </div>
      )}

      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/crm" className="crm-btn crm-btn-secondary h-8 px-3 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to CRM
          </Link>
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${sm.badge}`}>
            ENQ #{enquiry.id} · {sm.label}
          </span>
        </div>

        <div className="crm-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-sky-50 text-[#0A6FAE] flex items-center justify-center shrink-0">
              <UserIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">{enquiry.name}</h1>
              <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                <span className="font-semibold text-[#0A6FAE]">{enquiry.tour_name}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {enquiry.departure_city}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" /> {formatCrmDate(enquiry.date_of_travel)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a href={`tel:${enquiry.contact}`} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">
              <Phone className="h-3.5 w-3.5 text-[#0A6FAE]" /> {enquiry.contact}
            </a>
            <a href={whatsappHref(enquiry.contact)} target="_blank" rel="noopener noreferrer" className="crm-btn crm-btn-whatsapp h-8 px-3 text-xs">
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-4">
            <form onSubmit={handleSaveStatusAndMeta} className="crm-card p-4 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Pipeline &amp; Assignment</h2>
              <label className="block">
                <span className="block font-medium text-slate-600 mb-1">Status</span>
                <Select value={statusVal} onChange={(e) => setStatusVal(e.target.value)} className="crm-input w-full px-3 py-1.5 text-xs">
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="block font-medium text-slate-600 mb-1">Follow-up Date</span>
                <input type="date" value={followupVal} onChange={(e) => setFollowupVal(e.target.value)} className="crm-input w-full px-3 py-1.5 text-xs" />
              </label>
              {auth.isManager && (
                <label className="block">
                  <span className="block font-medium text-slate-600 mb-1">Assigned Counsellor</span>
                  <Select value={counsellorVal} onChange={(e) => setCounsellorVal(e.target.value)} className="crm-input w-full px-3 py-1.5 text-xs">
                    <option value="">Unassigned</option>
                    {salespersons.map((sp) => (
                      <option key={sp.id} value={String(sp.id)}>{sp.display_name}</option>
                    ))}
                  </Select>
                </label>
              )}
              <button type="submit" className="crm-btn crm-btn-primary w-full h-8 text-xs">
                <Check className="h-3.5 w-3.5" /> Save Pipeline
              </button>
            </form>

            <form onSubmit={handleRecordPayment} className="crm-card p-4 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-[#0A6FAE]" /> Payments
              </h2>
              <div className="grid grid-cols-3 gap-2 text-center py-2 border-y border-slate-100 font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 font-sans block">Total</span>
                  <strong>₹{Number(enquiry.total_amount).toLocaleString('en-IN')}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-sans block">Paid</span>
                  <strong className="text-emerald-600">₹{Number(enquiry.advance_paid).toLocaleString('en-IN')}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-sans block">Due</span>
                  <strong className="text-rose-600">₹{Number(enquiry.balance_amount).toLocaleString('en-IN')}</strong>
                </div>
              </div>
              <input
                type="number"
                min="1"
                placeholder="Collect installment (₹)"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="crm-input w-full px-3 py-1.5 font-mono font-semibold text-xs"
              />
              <button type="submit" disabled={!payAmount} className="crm-btn crm-btn-primary w-full h-8 text-xs disabled:opacity-50">
                Record Payment
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 crm-card p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#0A6FAE]" /> Call Log &amp; Notes ({enquiry.comments?.length || 0})
            </h2>

            <form onSubmit={handleAddComment} className="flex flex-col sm:flex-row gap-2">
              <Select value={callStatus} onChange={(e) => setCallStatus(e.target.value)} className="crm-input px-2.5 py-1.5 text-xs sm:w-44">
                {CALL_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
              <input
                type="text"
                required
                placeholder="Write a call note or follow-up update…"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="crm-input flex-1 px-3 py-1.5 text-xs"
              />
              <button type="submit" disabled={posting} className="crm-btn crm-btn-primary h-8 px-3.5 text-xs">
                <Send className="h-3.5 w-3.5" /> Post
              </button>
            </form>

            <div className="space-y-2">
              {enquiry.comments && enquiry.comments.length > 0 ? (
                enquiry.comments.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#0A6FAE]">{c.author_name || 'System'}</span>
                        <span className="px-1.5 py-px rounded bg-white border border-slate-200 text-[10px] text-slate-600">
                          {c.call_status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(c.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-slate-700">{c.comment_text}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 text-center py-8">No comments yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
