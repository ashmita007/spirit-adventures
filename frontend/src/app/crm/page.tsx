'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/crm/Navbar';
import { EnquiryTable } from '@/components/crm/EnquiryTable';
import { TodayFollowupsWidget } from '@/components/crm/TodayFollowupsWidget';
import { PaymentDuesWidget } from '@/components/crm/PaymentDuesWidget';
import { EnquiryModal } from '@/components/crm/EnquiryModal';
import { EnquiryDetailDrawer } from '@/components/crm/EnquiryDetailDrawer';
import { CalendarView } from '@/components/crm/CalendarView';
import { SalesTeamView } from '@/components/crm/SalesTeamView';
import {
  Enquiry,
  TourPackage,
  DashboardStats,
  MonthlyTargetData,
  User,
  CalendarDepartureDay,
} from '@/lib/crm/types';
import { api } from '@/lib/crm/api';
import { useAuth } from '@/components/crm/auth-context';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function CrmHomePage() {
  const auth = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'enquiries' | 'followups' | 'dues' | 'calendar' | 'team'>('enquiries');

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [followups, setFollowups] = useState<Enquiry[]>([]);
  const [paymentDues, setPaymentDues] = useState<Enquiry[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [targetData, setTargetData] = useState<MonthlyTargetData | null>(null);
  const [packages, setPackages] = useState<TourPackage[]>([]);
  const [salespersons, setSalespersons] = useState<User[]>([]);
  const [departures, setDepartures] = useState<CalendarDepartureDay[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [accommodationFilter, setAccommodationFilter] = useState('all');
  const [salespersonFilter, setSalespersonFilter] = useState('all');

  // Pagination
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modals, Drawers & Triggers
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedEnquiryId, setSelectedEnquiryId] = useState<number | null>(null);
  const [createCounsellorTrigger, setCreateCounsellorTrigger] = useState(0);
  const [setTargetTrigger, setSetTargetTrigger] = useState(0);

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; bad?: boolean } | null>(null);

  const notify = useCallback((msg: string, bad = false) => {
    setToast({ msg, bad });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshEnquiries = useCallback(
    async (targetPage = page, targetPerPage = perPage) => {
      if (!auth.user) return;
      try {
        const params: {
          page: number;
          per_page: number;
          status?: string;
          accommodation_type?: string;
          sales_person_id?: number;
          search?: string;
        } = {
          page: targetPage,
          per_page: targetPerPage,
        };
        if (statusFilter !== 'all') params.status = statusFilter;
        if (accommodationFilter !== 'all') params.accommodation_type = accommodationFilter;
        if (salespersonFilter !== 'all') params.sales_person_id = Number(salespersonFilter);
        if (searchQuery.trim()) params.search = searchQuery.trim();

        const res = await api.getPaginatedEnquiries(params);
        setEnquiries(res.items);
        setTotalCount(res.total);
        setTotalPages(res.total_pages);
        setPage(res.page);
      } catch (err: unknown) {
        notify(err instanceof Error ? err.message : 'Failed to load enquiries.', true);
      }
    },
    [auth.user, page, perPage, statusFilter, accommodationFilter, salespersonFilter, searchQuery, notify]
  );

  const loadInitialData = useCallback(async () => {
    if (!auth.user) return;
    setLoading(true);
    try {
      const [pkgsData, spsData, statsData, targetRes, depsData, followupsData, duesData] = await Promise.all([
        api.getPackages().catch(() => []),
        api.getSalespersons().catch(() => []),
        api.getDashboardStats().catch(() => null),
        api.getMonthlyTarget().catch(() => null),
        api.getCalendarDepartures().catch(() => []),
        api.getTodayFollowups().catch(() => []),
        api.getPaymentDues().catch(() => []),
      ]);

      setPackages(pkgsData);
      setSalespersons(spsData);
      setStats(statsData);
      setTargetData(targetRes);
      setDepartures(depsData);
      setFollowups(followupsData);
      setPaymentDues(duesData);

      await refreshEnquiries(1, perPage);
    } finally {
      setLoading(false);
    }
  }, [auth.user, perPage, refreshEnquiries]);

  useEffect(() => {
    if (auth.isLoading) return;
    if (!auth.user) {
      router.replace('/owner/login?next=/crm');
      return;
    }
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.isLoading, auth.user?.id]);

  useEffect(() => {
    if (!auth.user) return;
    const timer = setTimeout(() => {
      setPage(1);
      refreshEnquiries(1, perPage);
    }, 220);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, statusFilter, accommodationFilter, salespersonFilter]);

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    refreshEnquiries(newPage, perPage);
  };

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setPage(1);
    refreshEnquiries(1, newPerPage);
  };

  const handleRefreshAll = useCallback(async () => {
    if (!auth.user) return;
    try {
      const [spsData, statsData, targetRes, depsData, followupsData, duesData] = await Promise.all([
        api.getSalespersons().catch(() => []),
        api.getDashboardStats().catch(() => null),
        api.getMonthlyTarget().catch(() => null),
        api.getCalendarDepartures().catch(() => []),
        api.getTodayFollowups().catch(() => []),
        api.getPaymentDues().catch(() => []),
      ]);
      setSalespersons(spsData);
      setStats(statsData);
      setTargetData(targetRes);
      setDepartures(depsData);
      setFollowups(followupsData);
      setPaymentDues(duesData);
      await refreshEnquiries(page, perPage);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Refresh failed.', true);
    }
  }, [auth.user, page, perPage, refreshEnquiries, notify]);

  const handleFilterBySalesperson = (spId: number) => {
    setSalespersonFilter(spId.toString());
    setActiveTab('enquiries');
  };

  if (auth.isLoading || !auth.user) {
    return (
      <div className="min-h-dvh bg-[#f8fafc] flex flex-col items-center justify-center p-6 text-slate-600">
        <div className="w-8 h-8 border-2 border-[#0A6FAE] border-t-transparent rounded-full animate-spin mb-2.5" />
        <p className="text-xs font-medium text-slate-600">Loading CRM…</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#f8fafc] text-slate-900 flex flex-col font-sans selection:bg-[#0A6FAE] selection:text-white">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenNewModal={() => setIsNewModalOpen(true)}
        onOpenAddCounsellor={() => setCreateCounsellorTrigger((c) => c + 1)}
        onOpenSetTarget={() => setSetTargetTrigger((c) => c + 1)}
        exportCsvParams={{
          status: statusFilter,
          accommodation_type: accommodationFilter,
          sales_person_id: salespersonFilter !== 'all' ? Number(salespersonFilter) : undefined,
          search: searchQuery.trim() || undefined,
        }}
      />

      <main className="flex-1 max-w-[1480px] w-full mx-auto px-3 sm:px-5 py-4 space-y-4">
        {loading ? (
          <div className="crm-card flex flex-col items-center justify-center py-24 text-slate-500">
            <div className="w-8 h-8 border-2 border-[#0A6FAE] border-t-transparent rounded-full animate-spin mb-2.5" />
            <p className="text-xs font-medium text-slate-600">Loading pipeline…</p>
          </div>
        ) : (
          <>
            {activeTab === 'enquiries' && (
              <EnquiryTable
                enquiries={enquiries}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                accommodationFilter={accommodationFilter}
                setAccommodationFilter={setAccommodationFilter}
                salespersonFilter={salespersonFilter}
                setSalespersonFilter={setSalespersonFilter}
                salespersons={salespersons}
                unassignedCount={stats?.unassigned_count || 0}
                onSelectEnquiry={(id) => setSelectedEnquiryId(id)}
                onRefresh={handleRefreshAll}
                onNotify={notify}
                page={page}
                onPageChange={handlePageChange}
                perPage={perPage}
                onPerPageChange={handlePerPageChange}
                totalCount={totalCount}
                totalPages={totalPages}
              />
            )}

            {activeTab === 'followups' && (
              <TodayFollowupsWidget
                followups={followups}
                onSelectEnquiry={(id) => setSelectedEnquiryId(id)}
                onRefresh={handleRefreshAll}
                onNotify={notify}
              />
            )}

            {activeTab === 'dues' && (
              <PaymentDuesWidget
                paymentDues={paymentDues}
                onSelectEnquiry={(id) => setSelectedEnquiryId(id)}
                onRefresh={handleRefreshAll}
                onNotify={notify}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                departures={departures}
                onSelectEnquiry={(id) => setSelectedEnquiryId(id)}
              />
            )}

            {activeTab === 'team' && (
              <SalesTeamView
                unassignedCount={stats?.unassigned_count || 0}
                onFilterBySalesperson={handleFilterBySalesperson}
                onChanged={handleRefreshAll}
                onNotify={notify}
                externalCreateTrigger={createCounsellorTrigger}
                externalTargetTrigger={setTargetTrigger}
              />
            )}
          </>
        )}
      </main>

      <EnquiryModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onSuccess={(created) => {
          if (created) {
            notify(
              `Saved ${created.name}${created.sales_person_name ? ` → ${created.sales_person_name}` : ''}.`
            );
          }
          handleRefreshAll();
        }}
        packages={packages}
        salespersons={salespersons}
      />

      <EnquiryDetailDrawer
        enquiryId={selectedEnquiryId}
        onClose={() => setSelectedEnquiryId(null)}
        onRefresh={handleRefreshAll}
        salespersons={salespersons}
        packages={packages}
        onNotify={notify}
      />

      {toast && (
        <div
          role="status"
          className={`crm-pop fixed bottom-5 right-5 z-[70] px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 text-xs font-semibold border ${
            toast.bad
              ? 'bg-rose-600 border-rose-700 text-white'
              : 'bg-slate-900 border-slate-700 text-white'
          }`}
        >
          {toast.bad ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
