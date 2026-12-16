'use client';

import React, { useState } from 'react';
import {
  Search,
  Calendar,
  MessageSquare,
  MessageCircle,
  Phone,
  FileSpreadsheet,
  Eye,
  Send,
  IndianRupee,
  X,
  Tag,
  Trash2,
  Lock,
  Sparkles,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Enquiry, User } from '@/lib/crm/types';
import { api } from '@/lib/crm/api';
import { useAuth } from '@/components/crm/auth-context';
import { Select } from '@/components/ui/select';
import { formatCrmDate, localDateISO, statusMeta, STATUS_OPTIONS, whatsappHref } from '@/lib/crm/utils';

interface EnquiryTableProps {
  enquiries: Enquiry[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (s: string) => void;
  accommodationFilter: string;
  setAccommodationFilter: (a: string) => void;
  salespersonFilter: string;
  setSalespersonFilter: (sp: string) => void;
  salespersons: User[];
  unassignedCount?: number;
  onSelectEnquiry: (id: number) => void;
  onRefresh?: () => void;
  onNotify?: (msg: string, bad?: boolean) => void;
  page?: number;
  onPageChange?: (newPage: number) => void;
  perPage?: number;
  onPerPageChange?: (newPerPage: number) => void;
  totalCount?: number;
  totalPages?: number;
}

export const EnquiryTable: React.FC<EnquiryTableProps> = ({
  enquiries,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  accommodationFilter,
  setAccommodationFilter,
  salespersonFilter,
  setSalespersonFilter,
  salespersons,
  unassignedCount = 0,
  onSelectEnquiry,
  onRefresh,
  onNotify,
  page = 1,
  onPageChange,
  perPage = 10,
  onPerPageChange,
  totalCount = 0,
  totalPages = 1,
}) => {
  const auth = useAuth();
  const [dateModalEnquiry, setDateModalEnquiry] = useState<Enquiry | null>(null);
  const [newFollowupDate, setNewFollowupDate] = useState<string>('');

  const [statusModalEnquiry, setStatusModalEnquiry] = useState<Enquiry | null>(null);
  const [newStatus, setNewStatus] = useState<string>('contacted');
  const [statusNote, setStatusNote] = useState<string>('');

  const [commentsModalEnquiry, setCommentsModalEnquiry] = useState<Enquiry | null>(null);
  const [modalCommentInput, setModalCommentInput] = useState<string>('');
  const [modalCommentStatus] = useState<string>('connected');

  const [paymentModalEnquiry, setPaymentModalEnquiry] = useState<Enquiry | null>(null);
  const [paymentTargetFees, setPaymentTargetFees] = useState<number>(0);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);

  const [deleteConfirmEnquiry, setDeleteConfirmEnquiry] = useState<Enquiry | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [allocating, setAllocating] = useState(false);

  const statusTabs = [
    { key: 'all', label: 'All' },
    ...STATUS_OPTIONS.map((s) => ({ key: s.value, label: s.label })),
  ];

  const notify = (msg: string, bad = false) => onNotify?.(msg, bad);

  const handleOpenDateModal = (e: React.MouseEvent, enq: Enquiry) => {
    e.stopPropagation();
    setDateModalEnquiry(enq);
    setNewFollowupDate(enq.followup_date || localDateISO());
  };

  const handleSaveFollowupDate = async () => {
    if (!dateModalEnquiry || !newFollowupDate) return;
    setSubmittingAction(true);
    try {
      await api.updateFollowupDate(dateModalEnquiry.id, newFollowupDate);
      setDateModalEnquiry(null);
      notify('Follow-up date updated.');
      onRefresh?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to update follow-up date.', true);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleOpenStatusModal = (e: React.MouseEvent, enq: Enquiry) => {
    e.stopPropagation();
    setStatusModalEnquiry(enq);
    setNewStatus(enq.status || 'contacted');
    setStatusNote('');
  };

  const handleSaveStatus = async () => {
    if (!statusModalEnquiry) return;
    setSubmittingAction(true);
    try {
      await api.updateStatus(statusModalEnquiry.id, newStatus, statusNote);
      setStatusModalEnquiry(null);
      notify(`Updated to ${statusMeta(newStatus).label}.`);
      onRefresh?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to update status.', true);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleOpenCommentsModal = async (e: React.MouseEvent, enq: Enquiry) => {
    e.stopPropagation();
    setCommentsModalEnquiry(enq);
    setModalCommentInput('');
    try {
      const fresh = await api.getEnquiry(enq.id);
      setCommentsModalEnquiry(fresh);
    } catch {
      // keep existing comments
    }
  };

  const handleAddModalComment = async () => {
    if (!commentsModalEnquiry || !modalCommentInput.trim()) return;
    setSubmittingAction(true);
    try {
      await api.addComment(commentsModalEnquiry.id, modalCommentInput.trim(), modalCommentStatus);
      const updated = await api.getEnquiry(commentsModalEnquiry.id);
      setCommentsModalEnquiry(updated);
      setModalCommentInput('');
      notify('Note posted.');
      onRefresh?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to post note.', true);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleOpenPaymentModal = (e: React.MouseEvent, enq: Enquiry) => {
    e.stopPropagation();
    setPaymentModalEnquiry(enq);
    setPaymentTargetFees(Number(enq.total_amount) || 0);
    setPaymentAmount(0);
  };

  const handleSavePayment = async () => {
    if (!paymentModalEnquiry || paymentAmount <= 0) return;
    setSubmittingAction(true);
    try {
      const existingTotal = Number(paymentModalEnquiry.total_amount || 0);
      const newAdvance = Number(paymentModalEnquiry.advance_paid || 0) + Number(paymentAmount);
      if (paymentTargetFees !== existingTotal) {
        await api.updateEnquiry(paymentModalEnquiry.id, { total_amount: paymentTargetFees });
      }
      await api.updatePayment(paymentModalEnquiry.id, newAdvance);
      await api.addComment(
        paymentModalEnquiry.id,
        `Payment recorded: ₹${paymentAmount.toLocaleString('en-IN')}. Advance: ₹${newAdvance.toLocaleString('en-IN')}. Balance: ₹${Math.max(0, paymentTargetFees - newAdvance).toLocaleString('en-IN')}`,
        'advance_collected'
      );
      setPaymentModalEnquiry(null);
      notify(`Payment of ₹${paymentAmount.toLocaleString('en-IN')} recorded.`);
      onRefresh?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to record payment.', true);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleReassignCounsellor = async (enq: Enquiry, spIdStr: string) => {
    try {
      const spId = spIdStr ? Number(spIdStr) : null;
      await api.updateEnquiry(enq.id, { sales_person_id: spId });
      const chosen = salespersons.find((s) => s.id === spId);
      notify(chosen ? `Assigned ${enq.name} → ${chosen.display_name}.` : `Unassigned ${enq.name}.`);
      onRefresh?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not reassign counsellor.', true);
    }
  };

  const handleAutoAllocate = async () => {
    setAllocating(true);
    try {
      const res = await api.autoAllocateUnassigned();
      if (res.allocated > 0) {
        notify(`Allocated ${res.allocated} lead${res.allocated === 1 ? '' : 's'} across active counsellors.`);
      } else if (res.remaining_unassigned > 0) {
        notify('Add or approve an active counsellor in the Counsellors tab first.', true);
      } else {
        notify('All open leads are already assigned.');
      }
      onRefresh?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Auto-allocation failed.', true);
    } finally {
      setAllocating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmEnquiry) return;
    setSubmittingAction(true);
    try {
      await api.deleteEnquiry(deleteConfirmEnquiry.id);
      notify(`Deleted ${deleteConfirmEnquiry.name}.`);
      setDeleteConfirmEnquiry(null);
      onRefresh?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to delete lead.', true);
    } finally {
      setSubmittingAction(false);
    }
  };

  const todayStr = localDateISO();
  const exportUrl = api.getExportCsvUrl({
    status: statusFilter,
    accommodation_type: accommodationFilter,
    sales_person_id: salespersonFilter !== 'all' ? Number(salespersonFilter) : undefined,
    search: searchQuery.trim() || undefined,
  });

  const startItem = totalCount === 0 ? 0 : (page - 1) * perPage + 1;
  const endItem = Math.min(page * perPage, totalCount);

  return (
    <div className="crm-card overflow-hidden">
      {/* Unified Toolbar */}
      <div className="p-3 sm:p-4 border-b border-slate-200 space-y-2.5 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <h1 className="text-sm sm:text-base font-bold text-slate-900">Enquiry Ledger</h1>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold tabular-nums">
              {totalCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {auth.isManager && unassignedCount > 0 && (
              <button
                type="button"
                onClick={handleAutoAllocate}
                disabled={allocating}
                className="crm-btn bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 h-8 px-2.5 text-xs disabled:opacity-60"
              >
                {allocating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>Auto-Allocate ({unassignedCount})</span>
              </button>
            )}
            <a href={exportUrl} className="crm-btn crm-btn-secondary h-8 px-2.5 text-xs">
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {statusTabs.map((tab) => {
              const isActive = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-[#0A6FAE] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <div className="relative col-span-2 sm:w-56">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search traveler, phone, PNR…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Filter enquiries"
                className="crm-input w-full h-8 pl-8 pr-2.5 text-xs"
              />
            </div>

            <Select
              value={accommodationFilter}
              onChange={(e) => setAccommodationFilter(e.target.value)}
              aria-label="Filter by accommodation"
              className="crm-input h-8 px-2.5 text-xs font-medium"
            >
              <option value="all">All Stays</option>
              <option value="sharing">Sharing Room</option>
              <option value="private_room">Private Room</option>
              <option value="tent">Tent / Camping</option>
            </Select>

            {auth.isSalesPerson ? (
              <div className="h-8 px-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-semibold flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
                <span className="truncate">{auth.user?.display_name || 'You'}</span>
              </div>
            ) : (
              <Select
                value={salespersonFilter}
                onChange={(e) => setSalespersonFilter(e.target.value)}
                aria-label="Filter by counsellor"
                className="crm-input h-8 px-2.5 text-xs font-medium"
              >
                <option value="all">All Counsellors ({salespersons.length})</option>
                <option value="0">Unassigned Only</option>
                {salespersons.map((sp) => (
                  <option key={sp.id} value={sp.id.toString()}>
                    {sp.display_name}
                  </option>
                ))}
              </Select>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Cards */}
      <ul className="md:hidden divide-y divide-slate-200" aria-label="Enquiries">
        {enquiries.length === 0 ? (
          <li className="px-4 py-10 text-center">
            <p className="text-sm font-semibold text-slate-700 mb-1">No enquiries found</p>
            <p className="text-xs text-slate-500">Adjust your filters or add a new enquiry.</p>
          </li>
        ) : (
          enquiries.map((enq) => {
            const urgent = Boolean(
              enq.followup_date &&
                enq.followup_date <= todayStr &&
                !['booked', 'travelled', 'cancelled', 'lost'].includes(enq.status)
            );
            const sm = statusMeta(enq.status);
            return (
              <li key={enq.id} className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => onSelectEnquiry(enq.id)} className="min-w-0 text-left flex-1">
                    <p className="font-semibold text-sm text-slate-900 truncate">{enq.name}</p>
                    <p className="text-xs text-slate-500 truncate">{enq.tour_name}</p>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleOpenStatusModal(e, enq)}
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border ${sm.badge}`}
                  >
                    {sm.label}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  <span>{formatCrmDate(enq.date_of_travel)}</span>
                  <span>{enq.total_people} pax</span>
                  <button
                    type="button"
                    onClick={(e) => handleOpenDateModal(e, enq)}
                    className={urgent ? 'font-semibold text-rose-600 underline' : 'text-[#0A6FAE] font-medium underline'}
                  >
                    Follow-up: {enq.followup_date ? formatCrmDate(enq.followup_date) : 'Set'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  {auth.isManager ? (
                    <Select
                      value={enq.sales_person_id ? String(enq.sales_person_id) : ''}
                      onChange={(e) => handleReassignCounsellor(enq, e.target.value)}
                      aria-label={`Assign counsellor for ${enq.name}`}
                      className="crm-input px-2 py-1 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {salespersons.map((sp) => (
                        <option key={sp.id} value={String(sp.id)}>
                          {sp.display_name}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <span className="text-slate-600 font-medium">{enq.sales_person_name || 'Unassigned'}</span>
                  )}

                  <button type="button" onClick={(e) => handleOpenPaymentModal(e, enq)} className="font-mono font-semibold text-slate-800">
                    ₹{Number(enq.advance_paid || 0).toLocaleString('en-IN')} / ₹{Number(enq.total_amount || 0).toLocaleString('en-IN')}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <a href={`tel:${enq.contact}`} className="crm-btn crm-btn-secondary h-9 text-xs">
                    <Phone className="h-3.5 w-3.5 text-[#0A6FAE]" /> Call
                  </a>
                  <a href={whatsappHref(enq.contact)} target="_blank" rel="noopener noreferrer" className="crm-btn crm-btn-whatsapp h-9 text-xs">
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                  <button type="button" onClick={() => onSelectEnquiry(enq.id)} className="crm-btn crm-btn-primary h-9 text-xs">
                    <Eye className="h-3.5 w-3.5" /> Open
                  </button>
                </div>
              </li>
            );
          })
        )}
      </ul>

      {/* Desktop Clean Table */}
      <div className="hidden md:block overflow-x-auto" tabIndex={0} role="region" aria-label="Sales CRM enquiries table">
        <table className="w-full text-left text-xs text-slate-700 border-collapse">
          <caption className="sr-only">Sales CRM enquiries ledger</caption>
          <thead className="bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wide border-b border-slate-200">
            <tr>
              <th scope="col" className="px-4 py-2.5">Traveler</th>
              <th scope="col" className="px-3 py-2.5">Contact</th>
              <th scope="col" className="px-3 py-2.5">Trip &amp; Date</th>
              <th scope="col" className="px-3 py-2.5">Status</th>
              <th scope="col" className="px-3 py-2.5">Counsellor</th>
              <th scope="col" className="px-3 py-2.5">Follow Up</th>
              <th scope="col" className="px-3 py-2.5">Notes</th>
              <th scope="col" className="px-3 py-2.5">Pax</th>
              <th scope="col" className="px-3 py-2.5">Payment</th>
              <th scope="col" className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {enquiries.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-14 text-center text-slate-500">
                  <p className="text-sm font-semibold text-slate-700 mb-1">No enquiries found</p>
                  <p className="text-xs">Adjust your filters or click + New Lead.</p>
                </td>
              </tr>
            ) : (
              enquiries.map((enq) => {
                const isUrgentFollowup = Boolean(
                  enq.followup_date &&
                    enq.followup_date <= todayStr &&
                    !['booked', 'travelled', 'cancelled', 'lost'].includes(enq.status)
                );
                const latestComment = enq.comments && enq.comments.length > 0 ? enq.comments[0] : null;
                const sm = statusMeta(enq.status);

                return (
                  <tr key={enq.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectEnquiry(enq.id)}
                        className="font-semibold text-slate-900 hover:text-[#0A6FAE] text-[13px] cursor-pointer text-left"
                      >
                        {enq.name}
                      </button>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <span>{enq.departure_city || 'India'}</span>
                        {enq.source === 'website' && (
                          <span className="rounded px-1 py-px text-[9px] font-semibold bg-sky-50 text-[#0A6FAE] border border-sky-200">
                            Web
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                      <a href={`tel:${enq.contact}`} className="text-slate-700 hover:text-[#0A6FAE] font-medium">
                        {enq.contact}
                      </a>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900 truncate max-w-[165px]">{enq.tour_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{formatCrmDate(enq.date_of_travel)}</div>
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => handleOpenStatusModal(e, enq)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border hover:brightness-95 transition cursor-pointer ${sm.badge}`}
                      >
                        <span>{sm.label}</span>
                      </button>
                    </td>

                    <td className="px-3 py-2.5">
                      {auth.isManager ? (
                        <Select
                          value={enq.sales_person_id ? String(enq.sales_person_id) : ''}
                          onChange={(e) => handleReassignCounsellor(enq, e.target.value)}
                          aria-label={`Counsellor for ${enq.name}`}
                          className="crm-input h-7 px-2 text-[11px] font-medium min-w-[125px]"
                        >
                          <option value="">Unassigned</option>
                          {salespersons.map((sp) => (
                            <option key={sp.id} value={String(sp.id)}>
                              {sp.display_name}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-700">
                          {enq.sales_person_name || 'Unassigned'}
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => handleOpenDateModal(e, enq)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                          isUrgentFollowup
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-[#0A6FAE] hover:text-[#0A6FAE]'
                        }`}
                      >
                        <Calendar className="h-3 w-3" />
                        <span>{enq.followup_date ? formatCrmDate(enq.followup_date, { month: 'short', day: 'numeric' }) : 'Set'}</span>
                      </button>
                    </td>

                    <td className="px-3 py-2.5 max-w-[180px]">
                      <button
                        type="button"
                        onClick={(e) => handleOpenCommentsModal(e, enq)}
                        className="text-[11px] text-slate-600 truncate max-w-[180px] block text-left cursor-pointer hover:text-[#0A6FAE]"
                      >
                        {latestComment ? latestComment.comment_text : <span className="text-slate-400">+ Add note</span>}
                      </button>
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap font-medium text-slate-700">
                      {enq.total_people} pax
                    </td>

                    <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                      <button type="button" onClick={(e) => handleOpenPaymentModal(e, enq)} className="text-left hover:underline cursor-pointer">
                        <div className="text-emerald-700 font-semibold">₹{Number(enq.advance_paid).toLocaleString('en-IN')}</div>
                        <div className="text-slate-500 text-[10px]">Bal: ₹{Number(enq.balance_amount).toLocaleString('en-IN')}</div>
                      </button>
                    </td>

                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <a
                          href={whatsappHref(enq.contact)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp ${enq.name}`}
                          onClick={(e) => e.stopPropagation()}
                          className="crm-btn crm-btn-whatsapp h-7 w-7 !p-0"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onSelectEnquiry(enq.id)}
                          aria-label={`View ${enq.name}`}
                          className="crm-btn crm-btn-secondary h-7 w-7 !p-0"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {auth.canDelete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmEnquiry(enq);
                            }}
                            aria-label={`Delete ${enq.name}`}
                            className="crm-btn crm-btn-secondary h-7 w-7 !p-0 text-rose-600 hover:!bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Compact Pagination Footer */}
      {onPageChange && (
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span>
              Showing <strong className="text-slate-900">{startItem}</strong>–<strong className="text-slate-900">{endItem}</strong> of{' '}
              <strong className="text-slate-900">{totalCount}</strong>
            </span>
            {onPerPageChange && (
              <Select
                value={perPage}
                onChange={(e) => onPerPageChange(Number(e.target.value))}
                aria-label="Rows per page"
                className="crm-input h-7 px-2 text-xs font-medium"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
                <option value={100}>100 / page</option>
              </Select>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              aria-label="Previous Page"
              className="crm-btn crm-btn-secondary h-7 px-2 text-xs disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-xs font-medium text-slate-700">
              Page {page} of {Math.max(1, totalPages)}
            </span>
            <button
              type="button"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              aria-label="Next Page"
              className="crm-btn crm-btn-secondary h-7 px-2 text-xs disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      {dateModalEnquiry && (
        <div className="crm-fade fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45" role="dialog" aria-modal="true">
          <div className="crm-pop crm-card w-full max-w-sm overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#0A6FAE]" /> Set Follow-up Date
              </h3>
              <button type="button" onClick={() => setDateModalEnquiry(null)} aria-label="Close" className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-xs text-slate-600">Next call for <strong>{dateModalEnquiry.name}</strong>:</p>
              <input type="date" value={newFollowupDate} onChange={(e) => setNewFollowupDate(e.target.value)} className="crm-input w-full px-3 py-2 text-xs" />
            </div>
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setDateModalEnquiry(null)} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">Cancel</button>
              <button type="button" disabled={submittingAction || !newFollowupDate} onClick={handleSaveFollowupDate} className="crm-btn crm-btn-primary h-8 px-3 text-xs disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}

      {statusModalEnquiry && (
        <div className="crm-fade fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45" role="dialog" aria-modal="true">
          <div className="crm-pop crm-card w-full max-w-sm overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                <Tag className="h-4 w-4 text-[#0A6FAE]" /> Update Status
              </h3>
              <button type="button" onClick={() => setStatusModalEnquiry(null)} aria-label="Close" className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="crm-input w-full px-3 py-2 text-xs font-medium">
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
              <textarea rows={2} placeholder="Optional note…" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} className="crm-input w-full px-3 py-2 text-xs" />
            </div>
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setStatusModalEnquiry(null)} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">Cancel</button>
              <button type="button" disabled={submittingAction} onClick={handleSaveStatus} className="crm-btn crm-btn-primary h-8 px-3 text-xs disabled:opacity-50">Update</button>
            </div>
          </div>
        </div>
      )}

      {commentsModalEnquiry && (
        <div className="crm-fade fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45" role="dialog" aria-modal="true">
          <div className="crm-pop crm-card w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#0A6FAE]" /> Notes · {commentsModalEnquiry.name}
              </h3>
              <button type="button" onClick={() => setCommentsModalEnquiry(null)} aria-label="Close" className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {commentsModalEnquiry.comments && commentsModalEnquiry.comments.length > 0 ? (
                  commentsModalEnquiry.comments.map((c) => (
                    <div key={c.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0A6FAE]">{c.author_name}</span>
                        <span className="text-slate-400 font-mono text-[10px]">
                          {new Date(c.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-700">{c.comment_text}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 py-6 text-center">No comments recorded yet.</p>
                )}
              </div>
              <div className="pt-2 border-t border-slate-200 flex gap-2">
                <input
                  type="text"
                  placeholder="Write a note…"
                  value={modalCommentInput}
                  onChange={(e) => setModalCommentInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddModalComment();
                  }}
                  className="crm-input flex-1 px-3 py-1.5 text-xs"
                />
                <button type="button" disabled={submittingAction || !modalCommentInput.trim()} onClick={handleAddModalComment} className="crm-btn crm-btn-primary h-8 px-3 text-xs disabled:opacity-50">
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {paymentModalEnquiry && (
        <div className="crm-fade fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45" role="dialog" aria-modal="true">
          <div className="crm-pop crm-card w-full max-w-sm overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-[#0A6FAE]" /> Record Payment
              </h3>
              <button type="button" onClick={() => setPaymentModalEnquiry(null)} aria-label="Close" className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <label className="block">
                <span className="block font-semibold text-slate-600 mb-1">Total Fees (₹)</span>
                <input type="number" min="0" value={paymentTargetFees} onChange={(e) => setPaymentTargetFees(Math.max(0, Number(e.target.value)))} className="crm-input w-full px-3 py-2 font-mono font-semibold" />
              </label>
              <label className="block">
                <span className="block font-semibold text-emerald-700 mb-1">Received Now (₹) *</span>
                <input type="number" min="1" required value={paymentAmount || ''} onChange={(e) => setPaymentAmount(Math.max(0, Number(e.target.value)))} className="crm-input w-full px-3 py-2 font-mono font-semibold" />
              </label>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between font-mono font-semibold">
                <span className="text-slate-600 font-sans">Remaining Balance</span>
                <span className="text-[#0A6FAE]">
                  ₹{Math.max(0, paymentTargetFees - (Number(paymentModalEnquiry.advance_paid || 0) + paymentAmount)).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setPaymentModalEnquiry(null)} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">Cancel</button>
              <button type="button" disabled={submittingAction || paymentAmount <= 0} onClick={handleSavePayment} className="crm-btn crm-btn-primary h-8 px-3 text-xs disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmEnquiry && (
        <div className="crm-fade fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45" role="dialog" aria-modal="true">
          <div className="crm-pop crm-card w-full max-w-sm p-4 space-y-3 shadow-xl">
            <h3 className="font-semibold text-sm text-slate-900">Delete enquiry?</h3>
            <p className="text-xs text-slate-600">
              Permanently remove <strong>#{deleteConfirmEnquiry.id} ({deleteConfirmEnquiry.name})</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteConfirmEnquiry(null)} className="crm-btn crm-btn-secondary h-8 px-3 text-xs">Keep</button>
              <button type="button" disabled={submittingAction} onClick={handleConfirmDelete} className="crm-btn bg-rose-600 hover:bg-rose-700 text-white h-8 px-3 text-xs">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
