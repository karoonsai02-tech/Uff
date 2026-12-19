import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { PostItem, UserSummary } from '../types';
import { PostCard, UserAvatar } from './PostCard';

interface DiscoverViewProps {
  currentUser: UserSummary | null;
  initialTag?: string;
  onRequireAuth: () => void;
  onOpenProfile: (username: string) => void;
  onReport: (targetType: 'POST' | 'COMMENT' | 'USER', targetId: string) => void;
}

export function DiscoverView({
  currentUser,
  initialTag = '',
  onRequireAuth,
  onOpenProfile,
  onReport,
}: DiscoverViewProps) {
  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState(initialTag);
  const [accounts, setAccounts] = useState<UserSummary[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [hashtags, setHashtags] = useState<{ name: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setActiveTag(initialTag);
  }, [initialTag]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (activeTag) params.set('tag', activeTag);

    apiRequest<{
      accounts: UserSummary[];
      posts: PostItem[];
      hashtags: { name: string; count: number }[];
    }>(`/discover?${params.toString()}`)
      .then((res) => {
        if (cancelled) return;
        setAccounts(res.accounts);
        setPosts(res.posts);
        setHashtags(res.hashtags);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, activeTag, currentUser?.id]);

  const toggleFollow = async (target: UserSummary) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const res = await apiRequest<{ target: UserSummary }>(`/users/${target.id}/follow`, {
      method: 'POST',
    });
    setAccounts((prev) => prev.map((a) => (a.id === target.id ? res.target : a)));
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4 border-b border-[var(--surface-hairline)] pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
          Discover
        </h1>
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, captions, or #topics…"
            aria-label="Search accounts and posts"
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-panel)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
          />
        </div>

        {hashtags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTag('')}
              className={`px-3 py-1 text-xs border transition-colors cursor-pointer ${
                !activeTag
                  ? 'border-[var(--gold-accent)] text-[var(--ink-primary)]'
                  : 'border-[var(--surface-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              All topics
            </button>
            {hashtags.map((tag) => (
              <button
                key={tag.name}
                type="button"
                onClick={() => setActiveTag(activeTag === tag.name ? '' : tag.name)}
                className={`px-3 py-1 text-xs border transition-colors cursor-pointer ${
                  activeTag === tag.name
                    ? 'border-[var(--gold-accent)] text-[var(--gold-accent)]'
                    : 'border-[var(--surface-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                #{tag.name} · {tag.count}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* People Results */}
      {accounts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-medium text-[var(--ink-muted)]">Members</h2>
          <div className="border-t border-[var(--surface-hairline)]">
            {accounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between gap-4 py-3.5 border-b border-[var(--surface-hairline)]"
              >
                <button
                  type="button"
                  onClick={() => onOpenProfile(account.username)}
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                >
                  <UserAvatar user={account} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                      {account.displayName}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] truncate">
                      @{account.username}
                      {account.accountVisibility === 'PRIVATE' ? ' · Private' : ''}
                    </p>
                  </div>
                </button>
                {!account.relation.isSelf && (
                  <button
                    type="button"
                    onClick={() => void toggleFollow(account)}
                    className={`px-4 py-1.5 text-xs font-medium border transition-colors shrink-0 cursor-pointer ${
                      account.relation.followStatus === 'ACCEPTED' || account.relation.followStatus === 'PENDING'
                        ? 'border-[var(--surface-hairline)] text-[var(--ink-primary)]'
                        : 'border-[var(--gold-accent)] bg-[var(--gold-accent)] text-[#0B0B0D]'
                    }`}
                  >
                    {account.relation.followStatus === 'ACCEPTED'
                      ? 'Following'
                      : account.relation.followStatus === 'PENDING'
                        ? 'Requested'
                        : 'Follow'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Post Results */}
      <section>
        {loading ? (
          <p className="py-8 text-sm text-[var(--ink-muted)]">Searching…</p>
        ) : posts.length === 0 ? (
          <p className="py-8 text-sm text-[var(--ink-muted)]">
            No matching posts found. Try a broader search or clear the topic filter.
          </p>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              onRequireAuth={onRequireAuth}
              onOpenProfile={onOpenProfile}
              onFilterTag={setActiveTag}
              onUpdated={(updated) =>
                setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
              }
              onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              onReport={onReport}
            />
          ))
        )}
      </section>
    </div>
  );
}
