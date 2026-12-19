import { Shield } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, timeAgo } from '../lib/api';
import type { AuditLogRow, ReportRow, UserSummary } from '../types';

interface AdminViewProps {
  currentUser: UserSummary | null;
  onRequireAuth: () => void;
  onRoleClaimed: (user: UserSummary) => void;
}

export function AdminView({ currentUser, onRequireAuth, onRoleClaimed }: AdminViewProps) {
  const [canClaim, setCanClaim] = useState(false);
  const [stats, setStats] = useState<{
    users: number;
    posts: number;
    openReports: number;
    suspendedUsers: number;
  } | null>(null);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const isPrivileged = Boolean(currentUser && (currentUser.role === 'ADMIN' || currentUser.role === 'MODERATOR'));

  const loadBootstrap = useCallback(async () => {
    const res = await apiRequest<{ canClaim: boolean }>('/admin/bootstrap-status');
    setCanClaim(res.canClaim);
  }, []);

  const loadOverview = useCallback(async () => {
    if (!isPrivileged) return;
    try {
      const data = await apiRequest<{
        stats: { users: number; posts: number; openReports: number; suspendedUsers: number };
        reports: ReportRow[];
        users: UserSummary[];
        auditLogs: AuditLogRow[];
      }>('/admin/overview');
      setStats(data.stats);
      setReports(data.reports);
      setUsers(data.users);
      setAuditLogs(data.auditLogs);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load moderation dashboard.');
    }
  }, [isPrivileged]);

  useEffect(() => {
    void loadBootstrap();
    void loadOverview();
  }, [loadBootstrap, loadOverview, currentUser?.id]);

  if (!currentUser) {
    return (
      <div className="py-16 space-y-4 border-b border-[var(--surface-hairline)]">
        <h1 className="text-2xl font-semibold text-[var(--ink-primary)]">Moderation &amp; Admin</h1>
        <p className="text-sm text-[var(--ink-muted)] max-w-md">
          Protected operations dashboard for triaging safety reports, managing account status, and
          inspecting the append-only audit log.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 text-sm font-medium bg-[var(--gold-accent)] text-[#0B0B0D] cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  const claimAdmin = async () => {
    try {
      const res = await apiRequest<{ user: UserSummary }>('/admin/claim', { method: 'POST' });
      onRoleClaimed(res.user);
      setCanClaim(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim admin role.');
    }
  };

  if (!isPrivileged) {
    return (
      <div className="py-14 space-y-4 border-b border-[var(--surface-hairline)]">
        <div className="flex items-center gap-2 text-[var(--gold-accent)]">
          <Shield className="w-5 h-5" />
          <h1 className="text-2xl font-semibold text-[var(--ink-primary)]">Moderation &amp; Admin</h1>
        </div>
        {canClaim ? (
          <div className="space-y-4 max-w-lg">
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              No administrator has been configured yet. Claim the first-run Admin role for{' '}
              <span className="text-[var(--ink-primary)] font-medium">@{currentUser.username}</span>{' '}
              to review reports and manage accounts. This bootstrap action locks itself permanently
              once claimed (or when <span className="font-mono text-xs">ADMIN_EMAIL</span> is set in
              the environment).
            </p>
            <button
              type="button"
              onClick={() => void claimAdmin()}
              className="px-5 py-2.5 text-sm font-medium bg-[var(--gold-accent)] text-[#0B0B0D] cursor-pointer"
            >
              Claim admin role
            </button>
          </div>
        ) : (
          <p className="text-sm text-[var(--ink-muted)]">
            Moderator or administrator permissions are required to access this dashboard.
          </p>
        )}
        {error && <p className="text-xs text-[#C76868]">{error}</p>}
      </div>
    );
  }

  const actOnReport = async (reportId: string, action: 'remove_content' | 'dismiss') => {
    await apiRequest(`/admin/reports/${reportId}/action`, {
      method: 'POST',
      body: JSON.stringify({
        action,
        reason: action === 'remove_content' ? 'Removed by moderator review' : 'Dismissed after review',
      }),
    });
    void loadOverview();
  };

  const setUserStatus = async (userId: string, status: 'ACTIVE' | 'SUSPENDED') => {
    await apiRequest(`/admin/users/${userId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, reason: `Set to ${status} via admin dashboard` }),
    });
    void loadOverview();
  };

  return (
    <div className="space-y-10">
      <div className="border-b border-[var(--surface-hairline)] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
          Moderation &amp; Admin
        </h1>
        <p className="text-xs text-[var(--ink-muted)] mt-1">
          Signed in as @{currentUser.username} · Role: {currentUser.role}
        </p>
      </div>

      {stats && (
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-[var(--surface-hairline)] pb-8">
          <div>
            <p className="text-xs text-[var(--ink-muted)]">Active users</p>
            <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{stats.users}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--ink-muted)]">Published posts</p>
            <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{stats.posts}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--ink-muted)]">Open reports</p>
            <p className="text-2xl font-semibold font-mono tabular-nums mt-1 text-[var(--gold-accent)]">
              {stats.openReports}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--ink-muted)]">Suspended</p>
            <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{stats.suspendedUsers}</p>
          </div>
        </section>
      )}

      {/* Report Queue */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Reports Queue</h2>
        {reports.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)] py-4 border-t border-[var(--surface-hairline)]">
            No reports filed yet.
          </p>
        ) : (
          <div className="border-t border-[var(--surface-hairline)]">
            {reports.map((report) => (
              <div
                key={report.id}
                className="py-4 border-b border-[var(--surface-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-[var(--gold-accent)] font-mono">
                    {report.targetType} · {report.status} · reported by @{report.reporterUsername}
                  </p>
                  <p className="font-medium text-[var(--ink-primary)]">{report.reason}</p>
                  <p className="text-xs text-[var(--ink-muted)] truncate">{report.targetPreview}</p>
                </div>
                {report.status === 'OPEN' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void actOnReport(report.id, 'remove_content')}
                      className="px-3 py-1.5 text-xs font-medium bg-[#C76868] text-white cursor-pointer"
                    >
                      Remove / Suspend
                    </button>
                    <button
                      type="button"
                      onClick={() => void actOnReport(report.id, 'dismiss')}
                      className="px-3 py-1.5 text-xs border border-[var(--surface-hairline)] text-[var(--ink-muted)] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Member Management */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Members</h2>
        <div className="border-t border-[var(--surface-hairline)]">
          {users.map((u) => (
            <div
              key={u.id}
              className="py-3 border-b border-[var(--surface-hairline)] flex items-center justify-between gap-4 text-sm"
            >
              <div>
                <p className="font-medium text-[var(--ink-primary)]">
                  {u.displayName} <span className="text-xs text-[var(--ink-muted)]">@{u.username}</span>
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {u.role} · {u.status}
                </p>
              </div>
              {u.id !== currentUser.id && (
                <button
                  type="button"
                  onClick={() =>
                    void setUserStatus(u.id, u.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED')
                  }
                  className="px-3 py-1 text-xs border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--gold-accent)] cursor-pointer"
                >
                  {u.status === 'SUSPENDED' ? 'Restore' : 'Suspend'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Append-Only Audit Log */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Audit History</h2>
        <div className="border-t border-[var(--surface-hairline)]">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="py-2.5 border-b border-[var(--surface-hairline)] flex items-center justify-between gap-4 text-xs"
            >
              <div className="min-w-0">
                <span className="font-mono text-[var(--gold-accent)]">{log.action}</span>
                <span className="text-[var(--ink-muted)]">
                  {' '}by @{log.moderatorUsername} · {log.reason}
                </span>
              </div>
              <span className="font-mono text-[var(--ink-muted)] shrink-0 tabular-nums">
                {timeAgo(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
