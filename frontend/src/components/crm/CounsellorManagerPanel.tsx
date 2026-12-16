'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  Edit3,
  Loader2,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { api } from '@/lib/crm/api';
import { AllocationResult, MonthlyCounsellorSummary, User } from '@/lib/crm/types';
import { roleLabel } from '@/lib/crm/utils';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface CounsellorManagerPanelProps {
  isManager: boolean;
  unassignedCount?: number;
  onFilterBySalesperson?: (spId: number) => void;
  onChanged?: () => void;
  onNotify?: (msg: string, bad?: boolean) => void;
  externalCreateTrigger?: number;
  externalTargetTrigger?: number;
}

const field =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#0A6FAE] focus:ring-2 focus:ring-[#0A6FAE]/15';
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0A6FAE] hover:bg-[#085c91] text-white font-semibold text-xs px-3.5 py-2 transition cursor-pointer whitespace-nowrap disabled:opacity-60';
const btnSecondary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-semibold text-xs px-3.5 py-2 transition cursor-pointer whitespace-nowrap disabled:opacity-60';

export const CounsellorManagerPanel: React.FC<CounsellorManagerPanelProps> = ({
  isManager,
  unassignedCount = 0,
  onFilterBySalesperson,
  onChanged,
  onNotify,
  externalCreateTrigger = 0,
  externalTargetTrigger = 0,
}) => {
  const [users, setUsers] = useState<User[]>([]);
  const [summaries, setSummaries] = useState<MonthlyCounsellorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [allocating, setAllocating] = useState(false);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'counselor' | 'sales_person' | 'manager'>('counselor');
  const [targetAmount, setTargetAmount] = useState('200000');
  const [password, setPassword] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountError, setAccountError] = useState('');

  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [targetSpId, setTargetSpId] = useState<string>('');
  const [targetMonth, setTargetMonth] = useState<number>(new Date().getMonth() + 1);
  const [targetYear, setTargetYear] = useState<number>(new Date().getFullYear());
  const [targetValue, setTargetValue] = useState<string>('200000');
  const [savingTarget, setSavingTarget] = useState(false);

  const notify = useCallback(
    (msg: string, bad = false) => {
      if (onNotify) onNotify(msg, bad);
    },
    [onNotify]
  );

  const loadData = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
        const [summaryRes, userRes] = await Promise.all([
          api.getMonthlySummaryBySalesperson().catch(() => []),
          isManager ? api.getUsers().catch(() => []) : api.getSalespersons().catch(() => []),
        ]);
        setSummaries(summaryRes);
        setUsers(userRes);
      } finally {
        setLoading(false);
      }
    },
    [isManager]
  );

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  const openCreateModal = useCallback(() => {
    setEditingUser(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setRole('counselor');
    setTargetAmount('200000');
    setPassword('');
    setAccountError('');
    setAccountModalOpen(true);
  }, []);

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setFirstName(u.first_name || '');
    setLastName(u.last_name || '');
    setEmail(u.email || '');
    setPhone(u.phone || '');
    setRole(
      u.role === 'manager' || u.role === 'sales_person' || u.role === 'counselor'
        ? u.role
        : 'counselor'
    );
    setTargetAmount(String(Number(u.target_amount || 200000)));
    setPassword('');
    setAccountError('');
    setAccountModalOpen(true);
  };

  useEffect(() => {
    if (externalCreateTrigger > 0 && isManager) openCreateModal();
  }, [externalCreateTrigger, isManager, openCreateModal]);

  useEffect(() => {
    if (externalTargetTrigger > 0 && isManager) {
      setTargetSpId('');
      setTargetValue('500000');
      setTargetModalOpen(true);
    }
  }, [externalTargetTrigger, isManager]);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountError('');
    if (!firstName.trim()) {
      setAccountError('First name is required.');
      return;
    }
    if (!editingUser && password.length < 8) {
      setAccountError('Password must be at least 8 characters.');
      return;
    }
    if (editingUser && password && password.length < 8) {
      setAccountError('New password must be at least 8 characters.');
      return;
    }

    setSavingAccount(true);
    try {
      if (editingUser) {
        await api.updateUser(editingUser.id, {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone: phone.trim(),
          role: editingUser.role === 'admin' ? undefined : role,
          target_amount: Number(targetAmount) || 200000,
          password: password || undefined,
        });
        notify(`Updated ${firstName.trim()}'s account.`);
      } else {
        const created = await api.createUser({
          email: email.trim().toLowerCase(),
          password,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone: phone.trim(),
          role,
          target_amount: Number(targetAmount) || 200000,
        });
        const leadNote =
          (created.open_leads_count || 0) > 0
            ? ` Auto-allocated ${created.open_leads_count} waiting lead${created.open_leads_count === 1 ? '' : 's'}.`
            : '';
        notify(`Counsellor account created for ${created.display_name}.${leadNote}`);
      }
      setAccountModalOpen(false);
      await loadData();
      onChanged?.();
    } catch (err: unknown) {
      setAccountError(err instanceof Error ? err.message : 'Could not save counsellor account.');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleAutoAllocate = async () => {
    setAllocating(true);
    try {
      const res: AllocationResult = await api.autoAllocateUnassigned();
      if (res.allocated > 0) {
        notify(`Allocated ${res.allocated} unassigned lead${res.allocated === 1 ? '' : 's'} across active counsellors.`);
      } else if (res.remaining_unassigned > 0) {
        notify('No active counsellor accounts available. Create or approve a counsellor first.', true);
      } else {
        notify('All open enquiries are already assigned to counsellors.');
      }
      await loadData();
      onChanged?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to run auto-allocation.', true);
    } finally {
      setAllocating(false);
    }
  };

  const handleApprove = async (u: User) => {
    try {
      const updated = await api.approveUser(u.id);
      notify(`${updated.display_name} approved.`);
      await loadData();
      onChanged?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not approve account.', true);
    }
  };

  const handleToggleActive = async (u: User) => {
    try {
      const updated = await api.toggleUserActive(u.id);
      notify(`${updated.display_name} is now ${updated.is_active ? 'active' : 'paused'}.`);
      await loadData();
      onChanged?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not update status.', true);
    }
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTarget(true);
    try {
      await api.setMonthlyTarget({
        year: targetYear,
        month: targetMonth,
        target_amount: Number(targetValue) || 200000,
        sales_person_id: targetSpId ? Number(targetSpId) : null,
      });
      notify('Monthly target saved.');
      setTargetModalOpen(false);
      await loadData();
      onChanged?.();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not save monthly target.', true);
    } finally {
      setSavingTarget(false);
    }
  };

  const summaryById = new Map(summaries.map((s) => [s.salesperson_id, s]));

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-white border border-slate-200 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0A6FAE] flex items-center justify-center shrink-0">
            <UserCheck className="h-4 w-4" aria-hidden />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Counsellors, Lead Routing &amp; Monthly Targets
            </h2>
            <p className="text-xs text-slate-500">
              Website &amp; unassigned leads automatically route to active, approved counsellors with fewest open leads.
            </p>
          </div>
        </div>

        {isManager && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleAutoAllocate} disabled={allocating} className={btnSecondary}>
              {allocating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-[#0A6FAE]" />}
              <span>Auto-Allocate Unassigned</span>
              {unassignedCount > 0 && (
                <span className="rounded-full bg-[#0A6FAE] px-1.5 py-px text-[10px] font-bold text-white">
                  {unassignedCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setTargetSpId('');
                setTargetValue('500000');
                setTargetModalOpen(true);
              }}
              className={btnSecondary}
            >
              <Target className="h-3.5 w-3.5 text-amber-600" />
              <span>Set Target</span>
            </button>

            <button type="button" onClick={openCreateModal} className={btnPrimary}>
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add Counsellor</span>
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl bg-white border border-slate-200 py-14 flex flex-col items-center justify-center text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#0A6FAE] mb-2" />
          <p className="text-xs font-medium">Loading team &amp; targets…</p>
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl bg-white border border-dashed border-slate-300 py-12 text-center px-4">
          <UserPlus className="h-8 w-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No counsellor accounts yet</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Create your first counsellor account and waiting website leads will be automatically assigned.
          </p>
          {isManager && (
            <button type="button" onClick={openCreateModal} className={`${btnPrimary} mt-3`}>
              <Plus className="h-3.5 w-3.5" /> Create first counsellor
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {users.map((sp) => {
            const sum = summaryById.get(sp.id);
            const openLeads = sp.open_leads_count ?? sum?.open_leads ?? 0;
            const totalLeads = sp.total_leads_count ?? sum?.total_leads ?? 0;
            const bookedCount = sp.booked_count ?? sum?.confirmed_bookings ?? 0;
            const collected = Number(sum?.advance_collected ?? sp.advance_collected ?? 0);
            const target = Number(sum?.target ?? sp.target_amount ?? 200000);
            const targetPct = target > 0 ? Math.min(100, Math.round((collected / target) * 100)) : 0;
            const initials = `${(sp.first_name || sp.display_name || 'C')[0] || ''}${sp.last_name?.[0] || ''}`.toUpperCase();
            const isMgrRole = sp.role === 'manager' || sp.role === 'admin' || sp.is_superuser;

            return (
              <div
                key={sp.id}
                className={cn(
                  'rounded-xl bg-white border border-slate-200 shadow-xs p-4 flex flex-col justify-between gap-3',
                  (!sp.is_active || !sp.is_approved) && 'opacity-75'
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2.5 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-lg bg-[#062B49] flex items-center justify-center font-bold text-white text-xs shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 text-sm truncate">{sp.display_name}</h3>
                        <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{sp.email}</span>
                        </p>
                        {sp.phone && (
                          <p className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                            <Phone className="h-3 w-3 shrink-0" />
                            <span>{sp.phone}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={cn(
                          'text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border',
                          isMgrRole
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-sky-50 text-[#0A6FAE] border-sky-200'
                        )}
                      >
                        {roleLabel(sp.role)}
                      </span>
                      {!sp.is_approved && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Pending
                        </span>
                      )}
                      {!sp.is_active && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                          Paused
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 mb-3 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">This Month</span>
                      <span className="font-mono font-semibold text-slate-900">
                        ₹{collected.toLocaleString('en-IN')} / ₹{target.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-[#0A6FAE] h-full rounded-full transition-all duration-300"
                        style={{ width: `${targetPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>
                        {sp.is_active && sp.is_approved && !isMgrRole
                          ? 'Eligible for auto-routing'
                          : isMgrRole
                          ? 'Manager access'
                          : 'Paused'}
                      </span>
                      <span className="font-semibold text-[#0A6FAE]">{targetPct}%</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600 px-0.5 pt-1">
                    <span>Open: <strong className="text-slate-900 font-mono">{openLeads}</strong></span>
                    <span>Total: <strong className="text-slate-900 font-mono">{totalLeads}</strong></span>
                    <span>Booked: <strong className="text-emerald-700 font-mono">{bookedCount}</strong></span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                  {onFilterBySalesperson && (
                    <button
                      type="button"
                      onClick={() => onFilterBySalesperson(sp.id)}
                      className={`${btnSecondary} flex-1 !py-1.5`}
                    >
                      <span>Pipeline</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {isManager && (
                    <>
                      {!sp.is_approved && (
                        <button type="button" onClick={() => handleApprove(sp)} className={`${btnPrimary} !py-1.5`}>
                          <ShieldCheck className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(sp)}
                        aria-label={`Edit ${sp.display_name}`}
                        className={`${btnSecondary} !py-1.5`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(sp)}
                        aria-label={sp.is_active ? `Pause ${sp.display_name}` : `Activate ${sp.display_name}`}
                        className={cn(btnSecondary, '!py-1.5', sp.is_active ? 'text-rose-600' : 'text-emerald-700')}
                      >
                        {sp.is_active ? <UserX className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
                        <span>{sp.is_active ? 'Pause' : 'Activate'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="counsellor-modal-title"
        >
          <form
            onSubmit={handleSaveAccount}
            className="bg-white border border-slate-200 shadow-xl max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl sm:rounded-xl p-5"
          >
            <div className="mb-4 flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 id="counsellor-modal-title" className="text-base font-bold text-slate-900">
                  {editingUser ? `Edit ${editingUser.display_name}` : 'Create Counsellor Account'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingUser
                    ? 'Update role, target or reset password.'
                    : 'Can sign in immediately at /owner/login and receive auto-allocated leads.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {accountError && (
              <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {accountError}
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">First name *</span>
                  <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="e.g. Kavya" className={field} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Last name</span>
                  <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="e.g. Rao" className={field} />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Login email *</span>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingUser)}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="kavya@spiritadventures.in"
                    className={cn(field, editingUser && 'bg-slate-50 text-slate-500')}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Mobile / WhatsApp</span>
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9845012345" className={field} />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">CRM Role</span>
                  <Select
                    value={role}
                    disabled={editingUser?.role === 'admin'}
                    onChange={(e) => setRole(e.target.value as 'counselor' | 'sales_person' | 'manager')}
                    className={field}
                  >
                    <option value="counselor">Counsellor (Auto-assigned leads)</option>
                    <option value="sales_person">Sales Rep (Auto-assigned leads)</option>
                    <option value="manager">Manager (View all &amp; manage team)</option>
                  </Select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Monthly Target (₹)</span>
                  <input type="number" min="0" step="5000" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} className={field} />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  {editingUser ? 'New password (leave blank to keep current)' : 'Initial password * (min 8 characters)'}
                </span>
                <input
                  type="password"
                  minLength={editingUser ? undefined : 8}
                  required={!editingUser}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className={field}
                />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setAccountModalOpen(false)} className={btnSecondary}>
                Cancel
              </button>
              <button type="submit" disabled={savingAccount} className={btnPrimary}>
                {savingAccount ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                <span>{editingUser ? 'Save Account' : 'Create & Allocate Leads'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {targetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="target-modal-title"
        >
          <form
            onSubmit={handleSaveTarget}
            className="bg-white border border-slate-200 shadow-xl max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl sm:rounded-xl p-5"
          >
            <div className="mb-4 flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 id="target-modal-title" className="text-base font-bold text-slate-900">
                Set Monthly Target
              </h3>
              <button type="button" onClick={() => setTargetModalOpen(false)} aria-label="Close" className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">Target Scope</span>
                <Select value={targetSpId} onChange={(e) => setTargetSpId(e.target.value)} className={field}>
                  <option value="">Company Overall Target</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id.toString()}>
                      {u.display_name} ({roleLabel(u.role)})
                    </option>
                  ))}
                </Select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Month</span>
                  <Select value={targetMonth} onChange={(e) => setTargetMonth(Number(e.target.value))} className={field}>
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                      <option key={m} value={m}>
                        {new Date(2026, m - 1, 1).toLocaleString('en-IN', { month: 'long' })}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">Year</span>
                  <input type="number" min="2024" max="2035" value={targetYear} onChange={(e) => setTargetYear(Number(e.target.value))} className={field} />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">Target Amount (₹)</span>
                <input type="number" min="0" step="5000" required value={targetValue} onChange={(e) => setTargetValue(e.target.value)} className={field} />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setTargetModalOpen(false)} className={btnSecondary}>
                Cancel
              </button>
              <button type="submit" disabled={savingTarget} className={btnPrimary}>
                {savingTarget ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                <span>Save Target</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
