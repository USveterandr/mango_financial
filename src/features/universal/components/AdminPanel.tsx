import React, { useCallback, useEffect, useState } from 'react';
import { Users, UserPlus, Trash2, RefreshCw, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  fetchAdminOverview,
  fetchAdminUsers,
  adminCreateUser,
  adminDeleteUser,
  adminUpdatePlan,
  isAdminEmail,
  presenceOf,
  type AdminOverview,
  type AdminUserRow,
} from '../../../lib/admin';

interface AdminPanelProps {
  t: any;
}

const PLAN_ORDER = ['free', 'early-bird', 'solo', 'family', 'startup', 'enterprise', 'noProfile'];
const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  'early-bird': 'Early Bird',
  solo: 'Solo',
  family: 'Family',
  startup: 'Startup',
  enterprise: 'Enterprise',
  noProfile: 'No profile yet',
};
const PLAN_FILTERS = ['free', 'early-bird', 'solo', 'family', 'startup', 'enterprise'];
const STATUS_FILTERS = ['trialing', 'active', 'past_due', 'canceled', 'incomplete', 'unpaid', 'none'];
const PAGE_SIZE = 25;

function formatDate(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function AdminPanel({ t }: AdminPanelProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showDeleted, setShowDeleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPlan, setNewPlan] = useState('solo');
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ov, list] = await Promise.all([
        fetchAdminOverview(),
        fetchAdminUsers({
          search: search || undefined,
          plan: planFilter || undefined,
          status: statusFilter || undefined,
          deleted: showDeleted ? 'include' : 'exclude',
          page,
          pageSize: PAGE_SIZE,
        }),
      ]);
      setOverview(ov);
      setUsers(list.users);
      setTotal(list.total);
    } catch (err: any) {
      setError(err?.message || t.admin.loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, planFilter, statusFilter, showDeleted, page, t]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Debounce the search box so typing does not fire a request per keystroke.
  useEffect(() => {
    const handle = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 400);
    return () => clearTimeout(handle);
  }, [searchInput]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleRefresh = () => {
    setRefreshing(true);
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateMessage(null);
    setCreating(true);
    try {
      const created = await adminCreateUser({ email: newEmail.trim(), password: newPassword, plan: newPlan });
      setCreateMessage(t.admin.userCreated(created.email, created.plan));
      setNewEmail('');
      setNewPassword('');
      load();
    } catch (err: any) {
      setCreateError(err?.message || t.admin.loadError);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    setDeleteMessage(null);
    setDeleting(true);
    try {
      await adminDeleteUser(deleteTarget.id);
      setDeleteMessage(t.admin.userDeleted);
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      setDeleteError(err?.message || t.admin.loadError);
    } finally {
      setDeleting(false);
    }
  };

  const [planSaving, setPlanSaving] = useState<string | null>(null);
  const handlePlanChange = async (u: AdminUserRow, plan: string) => {
    if (plan === u.plan) return;
    setDeleteError(null);
    setDeleteMessage(null);
    setPlanSaving(u.id);
    try {
      await adminUpdatePlan(u.id, plan);
      setUsers(prev => prev.map(x => (x.id === u.id ? { ...x, plan, status: plan === 'free' ? 'none' : 'active' } : x)));
      setDeleteMessage(`${u.email || u.id}: ${PLAN_LABELS[plan] || plan}`);
    } catch (err: any) {
      setDeleteError(err?.message || t.admin.loadError);
    } finally {
      setPlanSaving(null);
    }
  };

  const onlineCount = users.filter(u => presenceOf(u.lastSeen) === 'online').length;

  const statCard = (label: string, value: number) => (
    <div className="bg-gray-50 dark:bg-slate-800 rounded-2xl p-4">
      <div className="text-2xl font-bold text-gray-900 dark:text-white">{value}</div>
      <div className="text-xs text-gray-500 dark:text-slate-400 mt-1">{label}</div>
    </div>
  );

  if (loading && !overview) {
    return <p className="text-sm text-gray-500 dark:text-slate-400">{t.admin.loading}</p>;
  }

  if (error && !overview) {
    return (
      <div>
        <p className="text-sm text-rose-600">{error}</p>
        <button
          type="button"
          onClick={handleRefresh}
          className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-emerald-600"
        >
          <RefreshCw size={14} /> {t.admin.refresh}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-gray-500 dark:text-slate-400">{t.admin.subtitle}</p>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1 text-sm font-bold text-emerald-600 disabled:opacity-50"
        >
          <RefreshCw size={14} /> {t.admin.refresh}
        </button>
      </div>

      {/* Counts */}
      {overview && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {statCard(t.admin.totalUsers, overview.totalUsers)}
            {statCard(t.admin.active30d, overview.activeUsers30d)}
            {statCard(t.admin.neverSignedIn, overview.neverSignedIn)}
            {statCard(t.admin.deletedUsers, overview.deletedUsers)}
          </div>
          <p className="text-xs text-gray-400 dark:text-slate-500">{t.admin.deletedNote}</p>

          {/* Users by plan */}
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-2">{t.admin.byPlan}</h3>
            <div className="space-y-2">
              {PLAN_ORDER.map((plan) => {
                const count = overview.byPlan[plan] || 0;
                const pct = overview.totalUsers > 0 ? Math.round((count / overview.totalUsers) * 100) : 0;
                return (
                  <div key={plan} className="flex items-center gap-3 text-sm">
                    <span className="w-24 shrink-0 text-gray-600 dark:text-slate-300">
                      {PLAN_LABELS[plan] || plan}
                    </span>
                    <div className="flex-1 h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-10 text-right font-bold text-gray-900 dark:text-white">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Users by subscription status */}
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-2">{t.admin.byStatus}</h3>
            <div className="flex flex-wrap gap-2">
              {Object.entries(overview.byStatus).length === 0 && (
                <span className="text-sm text-gray-500 dark:text-slate-400">—</span>
              )}
              {Object.entries(overview.byStatus).map(([status, count]) => (
                <span
                  key={status}
                  className="inline-flex items-center gap-1 text-xs font-bold bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200 px-2.5 py-1 rounded-full"
                >
                  {status === 'none' ? '—' : status}: {count}
                </span>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Add a user */}
      <div className="border border-gray-100 dark:border-slate-800 rounded-2xl p-4">
        <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <UserPlus size={18} /> {t.admin.addUser}
        </h3>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">{t.admin.addUserBody}</p>
        <form onSubmit={handleCreate} className="mt-3 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto_auto] gap-2">
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder={t.admin.emailLabel}
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t.admin.passwordLabel}
            autoComplete="new-password"
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
          />
          <select
            value={newPlan}
            onChange={(e) => setNewPlan(e.target.value)}
            aria-label={t.admin.planLabel}
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
          >
            {PLAN_FILTERS.map((plan) => (
              <option key={plan} value={plan}>
                {PLAN_LABELS[plan]}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold disabled:opacity-50"
          >
            {creating ? t.admin.creatingUser : t.admin.createUser}
          </button>
        </form>
        {createMessage && <p className="text-sm text-emerald-600 mt-2">{createMessage}</p>}
        {createError && <p className="text-sm text-rose-600 mt-2">{createError}</p>}
      </div>

      {/* User list */}
      <div>
        <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-3">
          <Users size={18} /> {t.admin.totalUsers} ({total})
        </h3>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t.admin.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
            />
          </div>
          <select
            value={planFilter}
            onChange={(e) => { setPlanFilter(e.target.value); setPage(1); }}
            aria-label={t.admin.planFilter}
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
          >
            <option value="">{t.admin.planFilter}</option>
            {PLAN_FILTERS.map((plan) => (
              <option key={plan} value={plan}>
                {PLAN_LABELS[plan]}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            aria-label={t.admin.statusFilter}
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-white"
          >
            <option value="">{t.admin.statusFilter}</option>
            {STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>
                {status === 'none' ? '—' : status}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 text-sm text-gray-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showDeleted}
              onChange={(e) => { setShowDeleted(e.target.checked); setPage(1); }}
            />
            {t.admin.showDeleted}
          </label>
        </div>

        <p className="text-xs text-gray-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" /> {onlineCount} online now on this page · plan changes here are free comps and don't touch Stripe
        </p>
        {error && <p className="text-sm text-rose-600 mb-2">{error}</p>}
        {deleteMessage && <p className="text-sm text-emerald-600 mb-2">{deleteMessage}</p>}
        {deleteError && <p className="text-sm text-rose-600 mb-2">{deleteError}</p>}

        {users.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-slate-400">{t.admin.noUsers}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 dark:text-slate-400 border-b border-gray-100 dark:border-slate-800">
                  <th className="py-2 pr-3 font-semibold">{t.admin.userColumn}</th>
                  <th className="py-2 pr-3 font-semibold">{t.admin.planColumn}</th>
                  <th className="py-2 pr-3 font-semibold">{t.admin.statusColumn}</th>
                  <th className="py-2 pr-3 font-semibold">{t.admin.signedUpColumn}</th>
                  <th className="py-2 pr-3 font-semibold">{t.admin.lastSignInColumn}</th>
                  <th className="py-2 font-semibold" />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-gray-50 dark:border-slate-800/60">
                    <td className="py-2 pr-3">
                      <div className="font-semibold text-gray-900 dark:text-white break-all flex items-center gap-1.5">
                        {!u.deleted && (
                          <span
                            className={`inline-block w-2 h-2 rounded-full shrink-0 ${presenceOf(u.lastSeen) === 'online' ? 'bg-emerald-500' : presenceOf(u.lastSeen) === 'recent' ? 'bg-amber-400' : 'bg-gray-300 dark:bg-slate-600'}`}
                            title={u.lastSeen ? `Last seen ${new Date(u.lastSeen).toLocaleString()}` : 'Not seen yet'}
                            aria-label={presenceOf(u.lastSeen) === 'online' ? 'Online now' : presenceOf(u.lastSeen) === 'recent' ? 'Seen today' : 'Offline'}
                          />
                        )}
                        {u.email || '—'}
                      </div>
                      {u.deleted && (
                        <span className="inline-block mt-0.5 text-xs font-bold bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 px-2 py-0.5 rounded-full">
                          {t.admin.deleted}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-gray-600 dark:text-slate-300">
                      {!u.deleted && u.email && !isAdminEmail(u.email) && u.plan !== 'noProfile' ? (
                        <select
                          value={u.plan}
                          disabled={planSaving === u.id}
                          onChange={(e) => handlePlanChange(u, e.target.value)}
                          aria-label={`Plan for ${u.email}`}
                          className="bg-transparent border border-gray-200 dark:border-slate-700 rounded-lg px-2 py-1 text-sm"
                        >
                          {PLAN_FILTERS.map(p => (
                            <option key={p} value={p}>{PLAN_LABELS[p]}</option>
                          ))}
                        </select>
                      ) : (
                        PLAN_LABELS[u.plan] || u.plan
                      )}
                    </td>
                    <td className="py-2 pr-3 text-gray-600 dark:text-slate-300">{u.status === 'none' ? '—' : u.status}</td>
                    <td className="py-2 pr-3 text-gray-600 dark:text-slate-300">{formatDate(u.signupDate)}</td>
                    <td className="py-2 pr-3 text-gray-600 dark:text-slate-300">
                      {u.lastSignIn ? formatDate(u.lastSignIn) : t.admin.never}
                    </td>
                    <td className="py-2 text-right">
                      {!u.deleted && u.email && !isAdminEmail(u.email) && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(u)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700"
                        >
                          <Trash2 size={13} /> {t.admin.deleteUser}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {deleteTarget && (
          <div className="mt-3 border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 rounded-2xl p-4">
            <p className="text-sm text-gray-900 dark:text-white">
              {t.admin.deleteConfirm(deleteTarget.email || deleteTarget.id)}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-bold disabled:opacity-50"
              >
                {t.admin.deleteUser}
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-slate-700 text-sm font-bold text-gray-700 dark:text-slate-200"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        )}

        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-gray-500 dark:text-slate-400">
            {t.admin.pageOf(page, totalPages)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700 font-bold text-gray-700 dark:text-slate-200 disabled:opacity-40"
            >
              <ChevronLeft size={14} /> {t.admin.prev}
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700 font-bold text-gray-700 dark:text-slate-200 disabled:opacity-40"
            >
              {t.admin.next} <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
