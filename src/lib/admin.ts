import { apiGet, apiPost } from './api';

// Admin access is for Isaac alone. These are the same two emails the
// Worker comps to Enterprise free (worker/index.ts COMPED_EMAILS). The
// Worker enforces it on every admin endpoint — this only decides whether
// the Admin tile shows in the app. A non-admin who calls the endpoints
// directly gets a 403.
export const ADMIN_EMAILS = ['isaactrinidadllc@gmail.com', 'isaactrinidad1@gmail.com'];

export function isAdminEmail(email: string | undefined | null): boolean {
  return !!email && ADMIN_EMAILS.includes(email.toLowerCase());
}

export interface AdminOverview {
  totalUsers: number;
  activeUsers30d: number;
  neverSignedIn: number;
  deletedUsers: number;
  byPlan: Record<string, number>;
  byStatus: Record<string, number>;
}

export interface AdminUserRow {
  id: string;
  email: string | null;
  plan: string;
  status: string;
  signupDate: string | null;
  lastSignIn: string | null;
  deleted: boolean;
}

export interface AdminUsersResponse {
  users: AdminUserRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminUsersParams {
  search?: string;
  plan?: string;
  status?: string;
  deleted?: 'exclude' | 'include' | 'only';
  page?: number;
  pageSize?: number;
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  return apiGet<AdminOverview>('/api/admin/overview');
}

export async function fetchAdminUsers(params: AdminUsersParams = {}): Promise<AdminUsersResponse> {
  const q = new URLSearchParams();
  if (params.search) q.set('search', params.search);
  if (params.plan) q.set('plan', params.plan);
  if (params.status) q.set('status', params.status);
  if (params.deleted) q.set('deleted', params.deleted);
  if (params.page) q.set('page', String(params.page));
  if (params.pageSize) q.set('pageSize', String(params.pageSize));
  const query = q.toString();
  return apiGet<AdminUsersResponse>(`/api/admin/users${query ? `?${query}` : ''}`);
}

export async function adminCreateUser(input: {
  email: string;
  password: string;
  plan: string;
}): Promise<{ ok: boolean; userId: string; email: string; plan: string }> {
  return apiPost('/api/admin/create-user', input);
}

export async function adminDeleteUser(userId: string): Promise<{ ok: boolean; deleted: string }> {
  return apiPost('/api/admin/delete-user', { userId });
}
