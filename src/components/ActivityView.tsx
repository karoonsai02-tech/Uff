import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest, timeAgo } from '../lib/api';
import type { NotificationItem, NotificationPrefs, UserSummary } from '../types';
import { UserAvatar } from './PostCard';

interface ActivityViewProps {
  currentUser: UserSummary | null;
  onRequireAuth: () => void;
  onOpenProfile: (username: string) => void;
  onUnreadChanged: (count: number) => void;
}

const LABELS: Record<NotificationItem['type'], string> = {
  FOLLOW: 'started following you',
  FOLLOW_REQUEST: 'requested to follow you',
  FOLLOW_ACCEPTED: 'accepted your follow request',
  LIKE: 'liked your post',
  COMMENT: 'commented on your post',
  MODERATION_NOTICE: 'Moderation update on your account',
};

export function ActivityView({
  currentUser,
  onRequireAuth,
  onOpenProfile,
  onUnreadChanged,
}: ActivityViewProps) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [requests, setRequests] = useState<{ createdAt: string; user: UserSummary }[]>([]);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const data = await apiRequest<{
        items: NotificationItem[];
        followRequests: { createdAt: string; user: UserSummary }[];
        unreadCount: number;
        preferences: NotificationPrefs;
      }>('/notifications');
      setItems(data.items);
      setRequests(data.followRequests);
      setPrefs(data.preferences);
      onUnreadChanged(data.unreadCount);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [currentUser?.id]);

  if (!currentUser) {
    return (
      <div className="py-16 space-y-4 border-b border-[var(--surface-hairline)]">
        <h1 className="text-2xl font-semibold text-[var(--ink-primary)]">Activity</h1>
        <p className="text-sm text-[var(--ink-muted)] max-w-md">
          Sign in to manage follow requests, view likes and comments, and configure Quiet Mode.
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

  const respondRequest = async (followerId: string, decision: 'approve' | 'reject') => {
    await apiRequest(`/follows/requests/${followerId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    void load();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    void load();
  };

  const togglePref = async (key: keyof Omit<NotificationPrefs, 'userId'>) => {
    if (!prefs) return;
    const res = await apiRequest<{ preferences: NotificationPrefs }>('/notifications/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ [key]: !prefs[key] }),
    });
    setPrefs(res.preferences);
  };

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--surface-hairline)] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
          Activity
        </h1>
        {items.some((n) => !n.readAt) && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--gold-accent)] hover:underline cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Follow Requests */}
      {requests.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-medium text-[var(--gold-accent)]">Follow Requests</h2>
          <div className="border-t border-[var(--surface-hairline)]">
            {requests.map((req) => (
              <div
                key={req.user.id}
                className="flex items-center justify-between gap-4 py-3.5 border-b border-[var(--surface-hairline)]"
              >
                <button
                  type="button"
                  onClick={() => onOpenProfile(req.user.username)}
                  className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
                >
                  <UserAvatar user={req.user} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                      {req.user.displayName}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">@{req.user.username}</p>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void respondRequest(req.user.id, 'approve')}
                    className="px-3 py-1.5 text-xs font-medium bg-[var(--gold-accent)] text-[#0B0B0D] cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void respondRequest(req.user.id, 'reject')}
                    className="px-3 py-1.5 text-xs border border-[var(--surface-hairline)] text-[var(--ink-muted)] cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Notifications List */}
      <section>
        {loading ? (
          <p className="text-sm text-[var(--ink-muted)] py-6">Loading notifications…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)] py-8 border-b border-[var(--surface-hairline)]">
            Quiet for now. Follows, likes, and replies will appear here.
          </p>
        ) : (
          <div className="border-t border-[var(--surface-hairline)]">
            {items.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-4 py-3.5 border-b border-[var(--surface-hairline)] text-sm ${
                  !item.readAt ? 'bg-[var(--surface-panel)]/70 px-3 -mx-3' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.actor && <UserAvatar user={item.actor} size="sm" />}
                  <p className="text-[var(--ink-primary)] truncate">
                    {item.actor && (
                      <button
                        type="button"
                        onClick={() => item.actor && onOpenProfile(item.actor.username)}
                        className="font-semibold hover:text-[var(--gold-accent)] mr-1 cursor-pointer"
                      >
                        {item.actor.displayName}
                      </button>
                    )}
                    <span className="text-[var(--ink-muted)]">{LABELS[item.type]}</span>
                  </p>
                </div>
                <span className="text-xs text-[var(--ink-muted)] shrink-0 tabular-nums">
                  {timeAgo(item.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Notification Preferences */}
      {prefs && (
        <section className="space-y-4 pt-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Notification Controls
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Choose which activity generates alerts. Quiet Mode pauses non-essential nudges.
            </p>
          </div>
          <div className="border-t border-[var(--surface-hairline)]">
            {(
              [
                ['follows', 'Follows & follow requests'],
                ['likes', 'Likes on your posts'],
                ['comments', 'Comments & replies'],
                ['messages', 'Direct messages'],
                ['quietMode', 'Quiet Mode'],
              ] as const
            ).map(([key, label]) => (
              <div
                key={key}
                className="flex items-center justify-between py-3 border-b border-[var(--surface-hairline)] text-sm"
              >
                <span className="text-[var(--ink-primary)]">{label}</span>
                <button
                  type="button"
                  onClick={() => void togglePref(key)}
                  className={`px-3 py-1 text-xs border transition-colors cursor-pointer ${
                    prefs[key]
                      ? 'border-[var(--gold-accent)] text-[var(--gold-accent)]'
                      : 'border-[var(--surface-hairline)] text-[var(--ink-muted)]'
                  }`}
                >
                  {prefs[key] ? 'On' : 'Off'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
