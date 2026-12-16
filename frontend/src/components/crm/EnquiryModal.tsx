'use client';

import React, { useState, useEffect } from 'react';
import { X, ShieldAlert, CheckCircle2, Sparkles } from 'lucide-react';
import { TourPackage, User } from '@/lib/crm/types';
import { api } from '@/lib/crm/api';
import { useAuth } from '@/components/crm/auth-context';
import { localDateISO, roleLabel } from '@/lib/crm/utils';
import { Select } from '@/components/ui/select';

interface EnquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (created?: { name: string; sales_person_name?: string | null }) => void;
  packages: TourPackage[];
  salespersons: User[];
}

const field =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0A6FAE] focus:ring-2 focus:ring-[#0A6FAE]/15';

export const EnquiryModal: React.FC<EnquiryModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  packages,
  salespersons,
}) => {
  const auth = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [email, setEmail] = useState('');
  const [departureCity, setDepartureCity] = useState('Bangalore');
  const [tourPackageId, setTourPackageId] = useState<string>('');
  const [customTourName, setCustomTourName] = useState('');
  const [dateOfTravel, setDateOfTravel] = useState(() => localDateISO(new Date(Date.now() + 7 * 86400000)));
  const [followupDate, setFollowupDate] = useState(() => localDateISO(new Date(Date.now() + 2 * 86400000)));
  const [pnrUp, setPnrUp] = useState('');
  const [pnrDown, setPnrDown] = useState('');
  const [accommodationType, setAccommodationType] = useState<'sharing' | 'private_room' | 'tent'>('sharing');

  const [totalPeople, setTotalPeople] = useState(2);
  const [boysCount, setBoysCount] = useState(1);
  const [girlsCount, setGirlsCount] = useState(1);
  const [couplesCount, setCouplesCount] = useState(0);

  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [salesPersonId, setSalesPersonId] = useState<string>('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (!tourPackageId && packages.length > 0) {
      setTourPackageId(String(packages[0].id));
    }
    if (auth.user && !auth.isManager) {
      setSalesPersonId(String(auth.user.id));
    } else if (auth.isManager) {
      setSalesPersonId('');
    }
  }, [isOpen, packages, auth.user, auth.isManager, tourPackageId]);

  useEffect(() => {
    if (tourPackageId) {
      const selectedPkg = packages.find((p) => String(p.id) === tourPackageId);
      if (selectedPkg) {
        setTotalAmount(Number(selectedPkg.base_price) * Math.max(1, totalPeople));
      }
    }
  }, [tourPackageId, totalPeople, packages]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const balanceAmount = Math.max(0, (totalAmount || 0) - (advancePaid || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !dateOfTravel) {
      setError('Please provide traveler name, mobile number, and travel date.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const created = await api.createEnquiry({
        name: name.trim(),
        contact: contact.trim(),
        email: email.trim() || null,
        departure_city: departureCity.trim() || 'Bangalore',
        tour_package_id: tourPackageId ? Number(tourPackageId) : null,
        custom_tour_name: !tourPackageId ? (customTourName.trim() || 'Custom Expedition') : null,
        date_of_travel: dateOfTravel,
        followup_date: followupDate || null,
        pnr_up: pnrUp.trim() || null,
        pnr_down: pnrDown.trim() || null,
        accommodation_type: accommodationType,
        total_people: Math.max(1, Number(totalPeople) || 1),
        boys_count: Math.max(0, Number(boysCount) || 0),
        girls_count: Math.max(0, Number(girlsCount) || 0),
        couples_count: Math.max(0, Number(couplesCount) || 0),
        total_amount: Math.max(0, Number(totalAmount) || 0),
        advance_paid: Math.max(0, Number(advancePaid) || 0),
        sales_person_id: salesPersonId ? Number(salesPersonId) : null,
        notes: notes.trim() || null,
      });

      setName('');
      setContact('');
      setEmail('');
      setPnrUp('');
      setPnrDown('');
      setCustomTourName('');
      setAdvancePaid(0);
      setNotes('');
      onSuccess({ name: created.name, sales_person_name: created.sales_person_name });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save enquiry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="crm-fade fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-enquiry-modal-title"
    >
      <div className="crm-pop crm-card relative w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-xl shadow-xl">
        <div className="sticky top-0 z-20 px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="new-enquiry-modal-title" className="text-base font-bold text-slate-900">
              Add New Enquiry
            </h2>
            <p className="text-xs text-slate-500">
              Log traveler details and route to a counsellor
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Traveler Name *</span>
              <input type="text" required placeholder="e.g. Rahul Sharma" value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Mobile *</span>
              <input type="tel" required placeholder="e.g. 9845012345" value={contact} onChange={(e) => setContact(e.target.value)} className={`${field} font-mono`} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Email</span>
              <input type="email" placeholder="rahul@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">City</span>
              <input type="text" placeholder="Bangalore" value={departureCity} onChange={(e) => setDepartureCity(e.target.value)} className={field} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Tour Package</span>
              <Select value={tourPackageId} onChange={(e) => setTourPackageId(e.target.value)} className={field}>
                {packages.map((pkg) => (
                  <option key={pkg.id} value={String(pkg.id)}>
                    {pkg.name} (₹{Number(pkg.base_price).toLocaleString('en-IN')})
                  </option>
                ))}
                <option value="">Other / Custom Tour</option>
              </Select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Travel Date *</span>
              <input type="date" required value={dateOfTravel} onChange={(e) => setDateOfTravel(e.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Follow-up Date</span>
              <input type="date" value={followupDate} onChange={(e) => setFollowupDate(e.target.value)} className={field} />
            </label>
          </div>

          {!tourPackageId && (
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Custom Tour Name</span>
              <input type="text" placeholder="e.g. Custom Spiti Private Group" value={customTourName} onChange={(e) => setCustomTourName(e.target.value)} className={field} />
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">PNR Up</span>
              <input type="text" placeholder="Outbound PNR" value={pnrUp} onChange={(e) => setPnrUp(e.target.value)} className={`${field} font-mono`} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">PNR Down</span>
              <input type="text" placeholder="Return PNR" value={pnrDown} onChange={(e) => setPnrDown(e.target.value)} className={`${field} font-mono`} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Accommodation</span>
              <Select value={accommodationType} onChange={(e) => setAccommodationType(e.target.value as 'sharing' | 'private_room' | 'tent')} className={field}>
                <option value="sharing">Sharing Room</option>
                <option value="private_room">Private Room</option>
                <option value="tent">Tent / Camping</option>
              </Select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Total Pax</span>
              <input type="number" min="1" value={totalPeople} onChange={(e) => setTotalPeople(Math.max(1, Number(e.target.value)))} className={field} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Boys</span>
              <input type="number" min="0" value={boysCount} onChange={(e) => setBoysCount(Math.max(0, Number(e.target.value)))} className={field} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Girls</span>
              <input type="number" min="0" value={girlsCount} onChange={(e) => setGirlsCount(Math.max(0, Number(e.target.value)))} className={field} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Couples</span>
              <input type="number" min="0" value={couplesCount} onChange={(e) => setCouplesCount(Math.max(0, Number(e.target.value)))} className={field} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Total Price (₹)</span>
              <input type="number" min="0" value={totalAmount} onChange={(e) => setTotalAmount(Math.max(0, Number(e.target.value)))} className={`${field} font-mono font-semibold`} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-emerald-700 mb-1">Advance Paid (₹)</span>
              <input type="number" min="0" value={advancePaid} onChange={(e) => setAdvancePaid(Math.max(0, Number(e.target.value)))} className={`${field} font-mono font-semibold`} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Balance (₹)</span>
              <input type="number" readOnly value={balanceAmount} className={`${field} bg-slate-50 font-mono text-slate-600`} />
            </label>
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 mb-1 inline-flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-[#0A6FAE]" /> Counsellor
              </span>
              {auth.isManager ? (
                <Select value={salesPersonId} onChange={(e) => setSalesPersonId(e.target.value)} className={field}>
                  <option value="">Auto-allocate (Best available)</option>
                  {salespersons.map((sp) => (
                    <option key={sp.id} value={String(sp.id)}>
                      {sp.display_name} ({roleLabel(sp.role)})
                    </option>
                  ))}
                </Select>
              ) : (
                <input type="text" readOnly value={auth.user?.display_name || 'Assigned to you'} className={`${field} bg-slate-50`} />
              )}
            </label>
          </div>

          <label className="block">
            <span className="block text-[11px] font-medium text-slate-600 mb-1">Notes</span>
            <textarea rows={2} placeholder="Dietary notes, pickup hub, quote context…" value={notes} onChange={(e) => setNotes(e.target.value)} className={field} />
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className="crm-btn crm-btn-secondary h-9 px-4 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="crm-btn crm-btn-primary h-9 px-4 text-xs disabled:opacity-60">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{loading ? 'Saving…' : 'Save & Route Enquiry'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
