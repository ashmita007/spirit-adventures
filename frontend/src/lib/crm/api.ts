import {
  Enquiry,
  TourPackage,
  DashboardStats,
  MonthlyTargetData,
  MonthlyCounsellorSummary,
  AllocationResult,
  User,
  CalendarDepartureDay,
  EnquiryComment,
  PaginatedResponse,
} from './types';

import { ownerFetch } from '@/lib/owner-fetch';

/**
 * CRM API client. The CRM lives in the same Django backend as the website
 * (/api/v1/crm/...) and uses the same signed-in session as the owner portal:
 * cookies + CSRF header via ownerFetch, no tokens in localStorage.
 */
const API_BASE = '/api/v1/crm';
const fetch = ownerFetch;

function getAuthHeaders(): HeadersInit {
  return { 'Content-Type': 'application/json' };
}

async function parseError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => null);
  if (!data) return fallback;
  if (typeof data.message === 'string' && data.message) return data.message;
  if (typeof data.detail === 'string' && data.detail) return data.detail;
  if (Array.isArray(data.detail) && data.detail[0]?.msg) return String(data.detail[0].msg);
  return fallback;
}

function buildEnquiryQuery(params?: {
  page?: number;
  per_page?: number;
  status?: string;
  sales_person_id?: number;
  search?: string;
  accommodation_type?: string;
}): string {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', params.page.toString());
  if (params?.per_page) query.set('per_page', params.per_page.toString());
  if (params?.status && params.status !== 'all') query.set('status', params.status);
  if (params?.sales_person_id !== undefined && params.sales_person_id !== null) {
    query.set('sales_person_id', params.sales_person_id.toString());
  }
  if (params?.search) query.set('search', params.search);
  if (params?.accommodation_type && params.accommodation_type !== 'all') {
    query.set('accommodation_type', params.accommodation_type);
  }
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  async getMe(): Promise<User | null> {
    const res = await fetch(`${API_BASE}/auth/me`, { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) throw new Error(await parseError(res, 'Session check temporarily unavailable'));
    return res.json();
  },

  async logout() {
    await fetch('/api/v1/auth/logout/', { method: 'POST' }).catch(() => undefined);
  },

  // Salespersons & Team Administration
  async getSalespersons(): Promise<User[]> {
    const res = await fetch(`${API_BASE}/salespersons/`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch counsellors'));
    return res.json();
  },

  async getUsers(): Promise<User[]> {
    const res = await fetch(`${API_BASE}/users/`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch team accounts'));
    return res.json();
  },

  async createUser(payload: {
    email: string;
    password: string;
    first_name: string;
    last_name?: string;
    phone?: string;
    role: string;
    target_amount?: number;
  }): Promise<User> {
    const res = await fetch(`${API_BASE}/users/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to create counsellor account'));
    return res.json();
  },

  async updateUser(
    id: number,
    payload: {
      first_name?: string;
      last_name?: string;
      phone?: string;
      role?: string;
      target_amount?: number;
      is_approved?: boolean;
      is_active?: boolean;
      password?: string;
    }
  ): Promise<User> {
    const res = await fetch(`${API_BASE}/users/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to update account'));
    return res.json();
  },

  async approveUser(id: number): Promise<User> {
    const res = await fetch(`${API_BASE}/users/${id}/approve`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to approve account'));
    return res.json();
  },

  async toggleUserActive(id: number): Promise<User> {
    const res = await fetch(`${API_BASE}/users/${id}/toggle-active`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to toggle account status'));
    return res.json();
  },

  // Tour Packages
  async getPackages(): Promise<TourPackage[]> {
    const res = await fetch(`${API_BASE}/packages/`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch tour packages'));
    return res.json();
  },

  // Enquiries List & Export
  async getEnquiries(params?: {
    status?: string;
    sales_person_id?: number;
    search?: string;
    accommodation_type?: string;
  }): Promise<Enquiry[]> {
    const res = await fetch(`${API_BASE}/enquiries/${buildEnquiryQuery(params)}`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch enquiries'));
    return res.json();
  },

  async getPaginatedEnquiries(params?: {
    page?: number;
    per_page?: number;
    status?: string;
    sales_person_id?: number;
    search?: string;
    accommodation_type?: string;
  }): Promise<PaginatedResponse<Enquiry>> {
    const res = await fetch(`${API_BASE}/enquiries/paginated/${buildEnquiryQuery(params)}`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch paginated enquiries'));
    return res.json();
  },

  getExportCsvUrl(params?: {
    status?: string;
    sales_person_id?: number;
    search?: string;
    accommodation_type?: string;
  }): string {
    return `${API_BASE}/enquiries/export-csv/${buildEnquiryQuery(params)}`;
  },

  async autoAllocateUnassigned(): Promise<AllocationResult> {
    const res = await fetch(`${API_BASE}/enquiries/auto-allocate/`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to auto-allocate enquiries'));
    return res.json();
  },

  async getTodayFollowups(salesPersonId?: number): Promise<Enquiry[]> {
    const query = salesPersonId ? `?sales_person_id=${salesPersonId}` : '';
    const res = await fetch(`${API_BASE}/today-followups/${query}`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch today followups'));
    return res.json();
  },

  async getPaymentDues(): Promise<Enquiry[]> {
    const res = await fetch(`${API_BASE}/payment-due/all/`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch payment dues'));
    return res.json();
  },

  async getMonthlySummaryBySalesperson(): Promise<MonthlyCounsellorSummary[]> {
    const res = await fetch(`${API_BASE}/monthly-summary/salesperson/`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch monthly summary'));
    return res.json();
  },

  async getEnquiry(id: number): Promise<Enquiry> {
    const res = await fetch(`${API_BASE}/enquiries/${id}`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch enquiry details'));
    return res.json();
  },

  async createEnquiry(payload: Partial<Enquiry>): Promise<Enquiry> {
    const res = await fetch(`${API_BASE}/enquiries/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to create enquiry'));
    return res.json();
  },

  async updateEnquiry(id: number, payload: Partial<Enquiry>): Promise<Enquiry> {
    const res = await fetch(`${API_BASE}/enquiries/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to update enquiry'));
    return res.json();
  },

  async deleteEnquiry(id: number): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/enquiries/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to delete enquiry'));
    return res.json();
  },

  async getComments(enquiryId: number): Promise<EnquiryComment[]> {
    const res = await fetch(`${API_BASE}/get-comments/?enquiry_id=${enquiryId}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch comments'));
    return res.json();
  },

  async addComment(enquiryId: number, commentText: string, callStatus: string = 'general_note'): Promise<EnquiryComment> {
    const res = await fetch(`${API_BASE}/enquiries/${enquiryId}/comments`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ comment_text: commentText, call_status: callStatus }),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to add comment'));
    return res.json();
  },

  async updateStatus(enquiryId: number, status: string, statusNote?: string) {
    const noteParam = statusNote ? `&status_note=${encodeURIComponent(statusNote)}` : '';
    const res = await fetch(
      `${API_BASE}/update-status/?enquiry_id=${enquiryId}&status=${encodeURIComponent(status)}${noteParam}`,
      { method: 'POST', headers: getAuthHeaders() }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.status === 'error') {
      throw new Error(data?.message || 'Failed to update status');
    }
    return data;
  },

  async updateFollowupDate(enquiryId: number, followupDate: string) {
    const res = await fetch(
      `${API_BASE}/update-followup-date/?enquiry_id=${enquiryId}&followup_date=${encodeURIComponent(followupDate)}`,
      { method: 'POST', headers: getAuthHeaders() }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.status === 'error') {
      throw new Error(data?.message || 'Failed to update follow-up date');
    }
    return data;
  },

  async updatePayment(enquiryId: number, advancePaid: number) {
    const res = await fetch(
      `${API_BASE}/update-payment/?enquiry_id=${enquiryId}&advance_paid=${encodeURIComponent(advancePaid)}`,
      { method: 'POST', headers: getAuthHeaders() }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.status === 'error') {
      throw new Error(data?.message || 'Failed to record payment');
    }
    return data;
  },

  async getDashboardStats(salesPersonId?: number): Promise<DashboardStats> {
    const query = salesPersonId ? `?sales_person_id=${salesPersonId}` : '';
    const res = await fetch(`${API_BASE}/dashboard/stats${query}`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch dashboard stats'));
    return res.json();
  },

  async getMonthlyTarget(salesPersonId?: number): Promise<MonthlyTargetData> {
    const query = salesPersonId ? `?sales_person_id=${salesPersonId}` : '';
    const res = await fetch(`${API_BASE}/monthly-target/${query}`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch monthly target'));
    return res.json();
  },

  async setMonthlyTarget(payload: {
    year: number;
    month: number;
    target_amount: number;
    sales_person_id?: number | null;
    notes?: string;
  }): Promise<MonthlyTargetData> {
    const res = await fetch(`${API_BASE}/monthly-target/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to save monthly target'));
    return res.json();
  },

  async getCalendarDepartures(): Promise<CalendarDepartureDay[]> {
    const res = await fetch(`${API_BASE}/calendar/departures`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseError(res, 'Failed to fetch calendar departures'));
    return res.json();
  },
};
