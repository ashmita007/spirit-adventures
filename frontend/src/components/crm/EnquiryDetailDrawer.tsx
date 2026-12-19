'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  Phone,
  MapPin,
  Calendar,
  Bed,
  CreditCard,
  MessageSquare,
  MessageCircle,
  Send,
  ExternalLink,
  Edit,
  User as UserIcon,
  Trash2,
  CheckCircle2,
  Compass,
  Check,
} from 'lucide-react';
import { Enquiry, TourPackage, User } from '@/lib/crm/types';
import { api } from '@/lib/crm/api';
import { useAuth } from '@/components/crm/auth-context';
import { CALL_STATUS_OPTIONS, formatCrmDate, STATUS_OPTIONS, statusMeta, whatsappHref } from '@/lib/crm/utils';
import { Select } from '@/components/ui/select';

interface EnquiryDetailDrawerProps {
  enquiryId: number | null;
  onClose: () => void;
  onRefresh: () => void;
  salespersons?: User[];
  packages?: TourPackage[];
  onNotify?: (msg: string, bad?: boolean) => void;
}

export const EnquiryDetailDrawer: React.FC<EnquiryDetailDrawerProps> = ({
  enquiryId,
  onClose,
  onRefresh,
  salespersons = [],
  packages = [],
  onNotify,
}) => {
  const auth = useAuth();
  const [enquiry, setEnquiry] = useState<Enquiry | null>(null);
  const [loading, setLoading] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [callStatus, setCallStatus] = useState('connected');
  const [submittingComment, setSubmittingComment] = useState(false);

  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusVal, setStatusVal] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('upi');
  const [payNote, setPayNote] = useState('');

  const [showFollowupModal, setShowFollowupModal] = useState(false);
  const [followupDateVal, setFollowupDateVal] = useState('');

  const [editingLead, setEditingLead] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    contact: '',
    email: '',
    departure_city: '',
    date_of_travel: '',
    pnr_up: '',
    pnr_down: '',
    accommodation_type: 'sharing',
    total_people: 1,
    boys_count: 0,
    girls_count: 0,
    couples_count: 0,
    total_amount: 0,
    tour_package_id: '',
    sales_person_id: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadDetails = async (id: number) => {
    setLoading(true);
    try {
      const data = await api.getEnquiry(id);
      setEnquiry(data);
      setStatusVal(data.status);
      setFollowupDateVal(data.followup_date || '');
      setEditForm({
        name: data.name || '',
        contact: data.contact || '',
        email: data.email || '',
        departure_city: data.departure_city || '',
        date_of_travel: data.date_of_travel || '',
        pnr_up: data.pnr_up || '',
        pnr_down: data.pnr_down || '',
        accommodation_type: data.accommodation_type || 'sharing',
        total_people: data.total_people || 1,
        boys_count: data.boys_count || 0,
        girls_count: data.girls_count || 0,
        couples_count: data.couples_count || 0,
        total_amount: Number(data.total_amount || 0),
        tour_package_id: data.tour_package_id ? String(data.tour_package_id) : '',
        sales_person_id: data.sales_person_id ? String(data.sales_person_id) : '',
      });
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Could not load enquiry.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (enquiryId) {
      setEditingLead(false);
      setConfirmDelete(false);
      loadDetails(enquiryId);
    }
  }, [enquiryId]);

  useEffect(() => {
    if (!enquiryId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enquiryId, onClose]);

  if (!enquiryId) return null;

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !enquiry) return;
    setSubmittingComment(true);
    try {
      await api.addComment(enquiry.id, newComment.trim(), callStatus);
      setNewComment('');
      onNotify?.('Comment added.');
      await loadDetails(enquiry.id);
      onRefresh();
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to add comment.', true);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiry || !statusVal) return;
    try {
      await api.updateStatus(enquiry.id, statusVal, statusNote.trim() || undefined);
      setShowStatusModal(false);
      setStatusNote('');
      onNotify?.('Lead status updated.');
      await loadDetails(enquiry.id);
      onRefresh();
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update status.', true);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiry || !payAmount) return;
    const added = parseFloat(payAmount);
    if (isNaN(added) || added <= 0) return;

    try {
      const currentAdv = parseFloat(String(enquiry.advance_paid || 0));
      const totalAmt = parseFloat(String(enquiry.total_amount || 0));
      const newAdv = currentAdv + added;

      await api.updatePayment(enquiry.id, newAdv);
      const noteStr = payNote.trim() ? ` (${payNote.trim()})` : '';
      await api.addComment(
        enquiry.id,
        `Payment Recorded: ₹${added.toLocaleString('en-IN')} via ${payMode.toUpperCase()}${noteStr}. Advance: ₹${newAdv.toLocaleString('en-IN')} / Balance: ₹${Math.max(0, totalAmt - newAdv).toLocaleString('en-IN')}`,
        'advance_collected'
      );

      setShowPaymentModal(false);
      setPayAmount('');
      setPayNote('');
      onNotify?.(`Recorded ₹${added.toLocaleString('en-IN')} payment.`);
      await loadDetails(enquiry.id);
      onRefresh();
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to record payment.', true);
    }
  };

  const handleUpdateFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiry || !followupDateVal) return;
    try {
      await api.updateFollowupDate(enquiry.id, followupDateVal);
      setShowFollowupModal(false);
      onNotify?.('Follow-up date updated.');
      await loadDetails(enquiry.id);
      onRefresh();
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update follow-up date.', true);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiry) return;
    setSavingEdit(true);
    try {
      const payload: Record<string, unknown> = {
        name: editForm.name.trim(),
        contact: editForm.contact.trim(),
        email: editForm.email.trim() || null,
        departure_city: editForm.departure_city.trim() || 'Bangalore',
        date_of_travel: editForm.date_of_travel,
        pnr_up: editForm.pnr_up.trim() || null,
        pnr_down: editForm.pnr_down.trim() || null,
        accommodation_type: editForm.accommodation_type,
        total_people: Math.max(1, Number(editForm.total_people) || 1),
        boys_count: Math.max(0, Number(editForm.boys_count) || 0),
        girls_count: Math.max(0, Number(editForm.girls_count) || 0),
        couples_count: Math.max(0, Number(editForm.couples_count) || 0),
        total_amount: Math.max(0, Number(editForm.total_amount) || 0),
        tour_package_id: editForm.tour_package_id ? Number(editForm.tour_package_id) : null,
      };
      if (auth.isManager) {
        payload.sales_person_id = editForm.sales_person_id ? Number(editForm.sales_person_id) : null;
      }
      await api.updateEnquiry(enquiry.id, payload);
      setEditingLead(false);
      onNotify?.('Lead details updated.');
      await loadDetails(enquiry.id);
      onRefresh();
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save changes.', true);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!enquiry) return;
    try {
      await api.deleteEnquiry(enquiry.id);
      onNotify?.(`Deleted enquiry #${enquiry.id}.`);
      onRefresh();
      onClose();
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to delete enquiry.', true);
    }
  };

  const totalAmount = parseFloat(String(enquiry?.total_amount || 0));
  const advancePaid = parseFloat(String(enquiry?.advance_paid || 0));
  const balanceAmount = parseFloat(String(enquiry?.balance_amount || 0));
  const paidPercent = totalAmount > 0 ? Math.min(100, Math.round((advancePaid / totalAmount) * 100)) : 0;
  const isFullyPaid = totalAmount > 0 && advancePaid >= totalAmount;
  const sm = statusMeta(enquiry?.status);

  return (
    <div
      className="crm-fade fixed inset-0 z-50 flex items-center justify-end bg-slate-900/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={enquiry ? `Enquiry ${enquiry.name}` : 'Enquiry details'}
    >
      <div className="crm-drawer relative w-full max-w-xl h-full bg-[#fcfcfc] border-l border-slate-200 shadow-2xl flex flex-col text-slate-800">
        <div className="px-5 py-4 bg-white text-[#333333] shrink-0 border-b border-[#ebebeb]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#f1f1f1] text-[#666666]">
                ENQ #{enquiry?.id}
              </span>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#e8f1f8] text-[#0A6FAE]">
                {sm.label}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {enquiry && (
                <Link
                  href={`/crm/enquiry/${enquiry.id}`}
                  className="crm-btn crm-btn-secondary h-8 px-2.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open Full Profile
                </Link>
              )}
              {auth.canDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(!confirmDelete)}
                  aria-label="Delete enquiry"
                  className="crm-btn crm-btn-secondary hover:!bg-rose-50 hover:!text-rose-600 h-8 w-8 !p-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="crm-btn crm-btn-secondary h-8 w-8 !p-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {confirmDelete && enquiry && (
            <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 flex items-center justify-between gap-2 text-xs">
              <span>Delete <strong>{enquiry.name}</strong> permanently?</span>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setConfirmDelete(false)} className="px-2.5 py-1 rounded bg-white border border-[#d6d6d6] font-semibold">
                  Cancel
                </button>
                <button type="button" onClick={handleDelete} className="px-2.5 py-1 rounded bg-rose-600 font-semibold text-white">
                  Confirm
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-[#f1f1f1] text-[#666666] flex items-center justify-center shrink-0">
              <UserIcon className="w-5 h-5" />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold tracking-tight text-[#333333] truncate">
                {enquiry?.name || 'Loading…'}
              </h2>
              {enquiry && (
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                  <span className="font-mono text-[#666666]">{enquiry.contact}</span>
                  <a href={`tel:${enquiry.contact}`} className="px-2 py-0.5 rounded bg-[#f1f1f1] hover:bg-[#ebebeb] text-[#333333] text-[11px] font-medium inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Call
                  </a>
                  <a href={whatsappHref(enquiry.contact)} target="_blank" rel="noreferrer" className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-medium inline-flex items-center gap-1">
                    <MessageCircle className="w-3 h-3" /> WhatsApp
                  </a>
                  <button type="button" onClick={() => setShowStatusModal(true)} className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-900 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                    <Edit className="w-3 h-3" /> Status
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {loading || !enquiry ? (
            <div className="crm-card flex flex-col items-center justify-center py-20 text-slate-500 text-xs">
              <div className="w-7 h-7 border border-[#0A6FAE] border-t-transparent rounded-full animate-spin mb-2" />
              Loading enquiry details…
            </div>
          ) : (
            <>
              <div className="crm-card overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-800">
                  <span className="flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-[#0A6FAE]" />
                    Trip details
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span className="text-slate-500 font-normal">
                      Counsellor: <strong className="text-slate-900">{enquiry.sales_person_name || 'Unassigned'}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingLead(!editingLead)}
                      className="crm-btn crm-btn-secondary h-7 px-2.5 text-[11px]"
                    >
                      <Edit className="w-3 h-3 text-[#0A6FAE]" />
                      <span>{editingLead ? 'Cancel' : 'Edit'}</span>
                    </button>
                  </div>
                </div>

                {editingLead ? (
                  <form onSubmit={handleSaveEdit} className="p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Traveler Name</span>
                        <input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Contact</span>
                        <input required value={editForm.contact} onChange={(e) => setEditForm({ ...editForm, contact: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs font-mono" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Email</span>
                        <input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Departure City</span>
                        <input value={editForm.departure_city} onChange={(e) => setEditForm({ ...editForm, departure_city: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs" />
                      </label>
                      {packages.length > 0 && (
                        <label className="block">
                          <span className="font-medium text-slate-600 block mb-1">Tour Package</span>
                          <Select value={editForm.tour_package_id} onChange={(e) => setEditForm({ ...editForm, tour_package_id: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs">
                            <option value="">Custom Tour</option>
                            {packages.map((p) => (
                              <option key={p.id} value={String(p.id)}>{p.name}</option>
                            ))}
                          </Select>
                        </label>
                      )}
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Travel Date</span>
                        <input type="date" value={editForm.date_of_travel} onChange={(e) => setEditForm({ ...editForm, date_of_travel: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">PNR Up</span>
                        <input value={editForm.pnr_up} onChange={(e) => setEditForm({ ...editForm, pnr_up: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs font-mono" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">PNR Down</span>
                        <input value={editForm.pnr_down} onChange={(e) => setEditForm({ ...editForm, pnr_down: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs font-mono" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Total Amount (₹)</span>
                        <input type="number" min="0" value={editForm.total_amount} onChange={(e) => setEditForm({ ...editForm, total_amount: Number(e.target.value) })} className="crm-input w-full px-2.5 py-1.5 text-xs font-mono" />
                      </label>
                      {auth.isManager && salespersons.length > 0 && (
                        <label className="block">
                          <span className="font-medium text-slate-600 block mb-1">Assigned Counsellor</span>
                          <Select value={editForm.sales_person_id} onChange={(e) => setEditForm({ ...editForm, sales_person_id: e.target.value })} className="crm-input w-full px-2.5 py-1.5 text-xs">
                            <option value="">Unassigned</option>
                            {salespersons.map((sp) => (
                              <option key={sp.id} value={String(sp.id)}>{sp.display_name}</option>
                            ))}
                          </Select>
                        </label>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Pax</span>
                        <input type="number" min="1" value={editForm.total_people} onChange={(e) => setEditForm({ ...editForm, total_people: Number(e.target.value) })} className="crm-input w-full px-2 py-1 text-xs" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Boys</span>
                        <input type="number" min="0" value={editForm.boys_count} onChange={(e) => setEditForm({ ...editForm, boys_count: Number(e.target.value) })} className="crm-input w-full px-2 py-1 text-xs" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Girls</span>
                        <input type="number" min="0" value={editForm.girls_count} onChange={(e) => setEditForm({ ...editForm, girls_count: Number(e.target.value) })} className="crm-input w-full px-2 py-1 text-xs" />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-600 block mb-1">Couples</span>
                        <input type="number" min="0" value={editForm.couples_count} onChange={(e) => setEditForm({ ...editForm, couples_count: Number(e.target.value) })} className="crm-input w-full px-2 py-1 text-xs" />
                      </label>
                    </div>
                    <div className="flex justify-end pt-1">
                      <button type="submit" disabled={savingEdit} className="crm-btn crm-btn-primary h-8 px-3.5 text-xs">
                        <Check className="w-3.5 h-3.5" /> {savingEdit ? 'Saving…' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="p-4 space-y-2 text-xs">
                    <div className="flex border-b border-slate-100 pb-2">
                      <span className="w-32 font-medium text-slate-500 shrink-0">Tour</span>
                      <span className="font-semibold text-slate-900">{enquiry.tour_name}</span>
                    </div>
                    <div className="flex border-b border-slate-100 pb-2">
                      <span className="w-32 font-medium text-slate-500 shrink-0">Departure City</span>
                      <span className="text-slate-800 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" /> {enquiry.departure_city || 'Not specified'}
                      </span>
                    </div>
                    <div className="flex border-b border-slate-100 pb-2">
                      <span className="w-32 font-medium text-slate-500 shrink-0">Accommodation</span>
                      <span className="capitalize text-slate-800 flex items-center gap-1">
                        <Bed className="w-3 h-3 text-slate-400" /> {(enquiry.accommodation_type || 'sharing').replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex border-b border-slate-100 pb-2">
                      <span className="w-32 font-medium text-slate-500 shrink-0">Travel Date</span>
                      <span className="text-slate-800 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#0A6FAE]" /> {formatCrmDate(enquiry.date_of_travel)}
                      </span>
                    </div>
                    <div className="flex border-b border-slate-100 pb-2">
                      <span className="w-32 font-medium text-slate-500 shrink-0">PNR Numbers</span>
                      <div className="flex items-center gap-3 font-mono">
                        <span>Up: <strong className="text-[#0A6FAE]">{enquiry.pnr_up || '—'}</strong></span>
                        <span>Down: <strong className="text-teal-700">{enquiry.pnr_down || '—'}</strong></span>
                      </div>
                    </div>
                    <div className="flex border-b border-slate-100 pb-2">
                      <span className="w-32 font-medium text-slate-500 shrink-0">Group</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 font-semibold text-slate-800">{enquiry.total_people} Total</span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-50 text-[#0A6FAE] font-medium">{enquiry.boys_count} Boys</span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-medium">{enquiry.girls_count} Girls</span>
                        <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 font-medium">{enquiry.couples_count} Couples</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-0.5">
                      <div className="flex items-center">
                        <span className="w-32 font-medium text-slate-500 shrink-0">Follow-up Date</span>
                        <span className="font-semibold text-slate-900">{enquiry.followup_date ? formatCrmDate(enquiry.followup_date) : 'Not scheduled'}</span>
                      </div>
                      <button type="button" onClick={() => setShowFollowupModal(true)} className="crm-btn crm-btn-secondary h-7 px-2.5 text-[11px]">
                        <Edit className="w-3 h-3 text-[#0A6FAE]" /> Edit
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="crm-card overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span className="flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#0A6FAE]" /> Payment Information
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isFullyPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {isFullyPaid ? 'Paid in Full' : 'Pending'}
                  </span>
                </div>
                <div className="p-4">
                  <div className="w-full bg-slate-200 rounded-full h-2.5 mb-3 overflow-hidden">
                    <div className="bg-[#0A6FAE] h-full transition-all" style={{ width: `${paidPercent}%` }} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center py-2 border-y border-slate-100 mb-3 text-xs font-mono">
                    <div>
                      <div className="text-[10px] text-slate-500 font-sans">Total</div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">₹{totalAmount.toLocaleString('en-IN')}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 font-sans">Paid</div>
                      <div className="text-sm font-bold text-emerald-600 mt-0.5">₹{advancePaid.toLocaleString('en-IN')}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 font-sans">Balance</div>
                      <div className="text-sm font-bold text-rose-600 mt-0.5">₹{balanceAmount.toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setShowPaymentModal(true)} className="crm-btn crm-btn-primary w-full h-8 text-xs">
                    <CreditCard className="w-3.5 h-3.5" /> + Record Payment
                  </button>
                </div>
              </div>

              <div className="crm-card overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span className="flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[#0A6FAE]" />
                    Call &amp; Follow-up Timeline ({enquiry.comments?.length || 0})
                  </span>
                </div>
                <div className="p-4">
                  <form onSubmit={handleAddComment} className="mb-3 space-y-2">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <Select value={callStatus} onChange={(e) => setCallStatus(e.target.value)} className="crm-input px-2.5 py-1.5 text-xs">
                        {CALL_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </Select>
                      <input
                        type="text"
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Add call log or note…"
                        className="crm-input md:col-span-2 px-2.5 py-1.5 text-xs"
                        required
                      />
                    </div>
                    <div className="text-right">
                      <button type="submit" disabled={submittingComment || !newComment.trim()} className="crm-btn crm-btn-primary h-8 px-3.5 text-xs disabled:opacity-50">
                        <Send className="w-3 h-3" /> {submittingComment ? 'Posting…' : 'Add Note'}
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {enquiry.comments && enquiry.comments.length > 0 ? (
                      enquiry.comments.map((c) => (
                        <div key={c.id} className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[#0A6FAE]">{c.author_name || 'System'}</span>
                              <span className="px-1.5 py-px rounded bg-white border border-slate-200 text-slate-600 text-[10px]">
                                {c.call_status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {new Date(c.created_at).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-slate-700 leading-snug">{c.comment_text}</p>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-6 text-slate-400 text-xs">No comments yet.</div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <button type="button" onClick={() => setShowStatusModal(true)} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#0A6FAE]" /> Update Status
          </button>
          {enquiry && (
            <Link href={`/crm/enquiry/${enquiry.id}`} className="crm-btn crm-btn-primary h-8 px-3.5 text-xs">
              <ExternalLink className="w-3.5 h-3.5" /> Open Full Profile
            </Link>
          )}
        </div>
      </div>

      {showStatusModal && (
        <div className="crm-fade fixed inset-0 z-60 flex items-center justify-center bg-slate-900/45 p-4" role="dialog" aria-modal="true">
          <div className="crm-pop crm-card w-full max-w-sm overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between font-semibold text-sm text-slate-900">
              <span>Update Status</span>
              <button type="button" onClick={() => setShowStatusModal(false)} aria-label="Close"><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleUpdateStatus} className="p-4 space-y-3 text-xs">
              <Select value={statusVal} onChange={(e) => setStatusVal(e.target.value)} className="crm-input w-full px-3 py-2 text-xs">
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
              <textarea rows={2} placeholder="Optional note…" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} className="crm-input w-full px-3 py-2 text-xs" />
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowStatusModal(false)} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">Cancel</button>
                <button type="submit" className="crm-btn crm-btn-primary h-8 px-3.5 text-xs">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPaymentModal && (
        <div className="crm-fade fixed inset-0 z-60 flex items-center justify-center bg-slate-900/45 p-4" role="dialog" aria-modal="true">
          <div className="crm-pop crm-card w-full max-w-sm overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between font-semibold text-sm text-slate-900">
              <span>Record Payment</span>
              <button type="button" onClick={() => setShowPaymentModal(false)} aria-label="Close"><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleRecordPayment} className="p-4 space-y-3 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex justify-between">
                <span>Remaining: <strong className="text-rose-600">₹{balanceAmount.toLocaleString('en-IN')}</strong></span>
                <span>Total: <strong className="text-slate-900">₹{totalAmount.toLocaleString('en-IN')}</strong></span>
              </div>
              <input type="number" step="0.01" min="1" placeholder="Amount (₹)" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="crm-input w-full px-3 py-2 font-mono font-semibold" required />
              <Select value={payMode} onChange={(e) => setPayMode(e.target.value)} className="crm-input w-full px-3 py-2">
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
              </Select>
              <input type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Reference / note…" className="crm-input w-full px-3 py-2" />
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowPaymentModal(false)} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">Cancel</button>
                <button type="submit" className="crm-btn crm-btn-primary h-8 px-3.5 text-xs">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showFollowupModal && (
        <div className="crm-fade fixed inset-0 z-60 flex items-center justify-center bg-slate-900/45 p-4" role="dialog" aria-modal="true">
          <div className="crm-pop crm-card w-full max-w-xs overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between font-semibold text-sm text-slate-900">
              <span>Follow-up Date</span>
              <button type="button" onClick={() => setShowFollowupModal(false)} aria-label="Close"><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleUpdateFollowup} className="p-4 space-y-3 text-xs">
              <input type="date" value={followupDateVal} onChange={(e) => setFollowupDateVal(e.target.value)} className="crm-input w-full px-3 py-2" required />
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowFollowupModal(false)} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">Cancel</button>
                <button type="submit" className="crm-btn crm-btn-primary h-8 px-3.5 text-xs">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
