import { Download, Flag, Lock, MessageSquare, Shield, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiRequest, fileToDataUrl, getAuthToken } from '../lib/api';
import type { PostItem, UserSummary } from '../types';
import { PostCard, UserAvatar } from './PostCard';

interface ProfileViewProps {
  username: string;
  currentUser: UserSummary | null;
  onRequireAuth: () => void;
  onCurrentUserUpdated: (user: UserSummary) => void;
  onLoggedOut: () => void;
  onOpenProfile: (username: string) => void;
  onStartMessage: (conversationId: string) => void;
  onReport: (targetType: 'POST' | 'COMMENT' | 'USER', targetId: string) => void;
}

export function ProfileView({
  username,
  currentUser,
  onRequireAuth,
  onCurrentUserUpdated,
  onLoggedOut,
  onOpenProfile,
  onStartMessage,
  onReport,
}: ProfileViewProps) {
  const [profile, setProfile] = useState<UserSummary | null>(null);
  const [canSeePosts, setCanSeePosts] = useState(true);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [savedPosts, setSavedPosts] = useState<PostItem[]>([]);
  const [tab, setTab] = useState<'posts' | 'saved' | 'privacy'>('posts');
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [website, setWebsite] = useState('');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [blockedList, setBlockedList] = useState<UserSummary[]>([]);
  const [mutedList, setMutedList] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const avatarRef = useRef<HTMLInputElement | null>(null);

  const load = async () => {
    if (!username) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{
        profile: UserSummary;
        canSeePosts: boolean;
        posts: PostItem[];
        savedPosts: PostItem[];
      }>(`/profiles/${encodeURIComponent(username)}`);
      setProfile(data.profile);
      setCanSeePosts(data.canSeePosts);
      setPosts(data.posts);
      setSavedPosts(data.savedPosts);
      setDisplayName(data.profile.displayName);
      setBio(data.profile.bio);
      setWebsite(data.profile.website);
      setVisibility(data.profile.accountVisibility);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTab('posts');
    void load();
  }, [username, currentUser?.id]);

  useEffect(() => {
    if (tab === 'privacy' && profile?.relation.isSelf && currentUser) {
      apiRequest<{ blocked: UserSummary[]; muted: UserSummary[] }>('/account/privacy-lists')
        .then((res) => {
          setBlockedList(res.blocked);
          setMutedList(res.muted);
        })
        .catch(() => undefined);
    }
  }, [tab, profile?.relation.isSelf, currentUser]);

  if (!username) {
    return (
      <div className="py-16 space-y-4 border-b border-[var(--surface-hairline)]">
        <h1 className="text-2xl font-semibold text-[var(--ink-primary)]">Profile</h1>
        <p className="text-sm text-[var(--ink-muted)] max-w-md">
          Sign in or create an account to customize your profile, manage privacy controls, and save posts.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 text-sm font-medium bg-[var(--gold-accent)] text-[#0B0B0D] cursor-pointer"
        >
          Sign in or Join
        </button>
      </div>
    );
  }

  if (loading) {
    return <p className="py-12 text-sm text-[var(--ink-muted)]">Loading profile…</p>;
  }

  if (error || !profile) {
    return <p className="py-12 text-sm text-[#C76868]">{error ?? 'Profile not found.'}</p>;
  }

  const toggleFollow = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const res = await apiRequest<{ target: UserSummary }>(`/users/${profile.id}/follow`, {
      method: 'POST',
    });
    setProfile(res.target);
    void load();
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ user: UserSummary }>('/profiles/me', {
      method: 'PATCH',
      body: JSON.stringify({ displayName, bio, website, accountVisibility: visibility }),
    });
    setProfile(res.user);
    onCurrentUserUpdated(res.user);
    setEditing(false);
  };

  const uploadAvatar = async (file: File | undefined) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const uploaded = await apiRequest<{ mediaId: string }>('/media/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
    const res = await apiRequest<{ user: UserSummary }>('/profiles/me', {
      method: 'PATCH',
      body: JSON.stringify({ avatarMediaId: uploaded.mediaId }),
    });
    setProfile(res.user);
    onCurrentUserUpdated(res.user);
  };

  const handleMessage = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const res = await apiRequest<{ conversationId: string }>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ userId: profile.id }),
    });
    onStartMessage(res.conversationId);
  };

  const toggleBlock = async (targetId: string) => {
    if (!currentUser) return onRequireAuth();
    await apiRequest(`/users/${targetId}/block`, { method: 'POST' });
    void load();
    if (tab === 'privacy') {
      const res = await apiRequest<{ blocked: UserSummary[]; muted: UserSummary[] }>('/account/privacy-lists');
      setBlockedList(res.blocked);
      setMutedList(res.muted);
    }
  };

  const toggleMute = async (targetId: string) => {
    if (!currentUser) return onRequireAuth();
    await apiRequest(`/users/${targetId}/mute`, { method: 'POST' });
    void load();
    if (tab === 'privacy') {
      const res = await apiRequest<{ blocked: UserSummary[]; muted: UserSummary[] }>('/account/privacy-lists');
      setBlockedList(res.blocked);
      setMutedList(res.muted);
    }
  };

  const exportData = async () => {
    const token = getAuthToken();
    const res = await fetch('/api/v1/account/export', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aevora-export-${profile.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteAccount = async () => {
    await apiRequest('/account', { method: 'DELETE' });
    onLoggedOut();
  };

  return (
    <div className="space-y-8">
      {/* Profile Header */}
      <section className="flex flex-col sm:flex-row sm:items-start gap-6 border-b border-[var(--surface-hairline)] pb-8">
        <div className="relative shrink-0">
          <UserAvatar user={profile} size="xl" />
          {profile.relation.isSelf && (
            <>
              <input
                ref={avatarRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => void uploadAvatar(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => avatarRef.current?.click()}
                className="mt-2 block text-[11px] text-[var(--gold-accent)] hover:underline cursor-pointer"
              >
                Change photo
              </button>
            </>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold text-[var(--ink-primary)]">
                  {profile.displayName}
                </h1>
                {profile.accountVisibility === 'PRIVATE' && (
                  <Lock className="w-4 h-4 text-[var(--gold-accent)]" aria-label="Private account" />
                )}
              </div>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                @{profile.username}
                {profile.isOfficial ? ' · Official' : ''}
              </p>
            </div>

            {profile.relation.isSelf ? (
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="px-4 py-1.5 text-xs font-medium border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--gold-accent)] cursor-pointer"
              >
                {editing ? 'Cancel' : 'Edit profile'}
              </button>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => void toggleFollow()}
                  className={`px-4 py-1.5 text-xs font-medium border cursor-pointer ${
                    profile.relation.followStatus !== 'NONE'
                      ? 'border-[var(--surface-hairline)] text-[var(--ink-primary)]'
                      : 'border-[var(--gold-accent)] bg-[var(--gold-accent)] text-[#0B0B0D]'
                  }`}
                >
                  {profile.relation.followStatus === 'ACCEPTED'
                    ? 'Following'
                    : profile.relation.followStatus === 'PENDING'
                      ? 'Requested'
                      : 'Follow'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleMessage()}
                  className="px-3 py-1.5 text-xs border border-[var(--surface-hairline)] text-[var(--ink-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Message</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleMute(profile.id)}
                  className="px-3 py-1.5 text-xs border border-[var(--surface-hairline)] text-[var(--ink-muted)] cursor-pointer"
                >
                  {profile.relation.isMuted ? 'Unmute' : 'Mute'}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleBlock(profile.id)}
                  className="px-3 py-1.5 text-xs border border-[var(--surface-hairline)] text-[#C76868] cursor-pointer"
                >
                  {profile.relation.isBlocked ? 'Unblock' : 'Block'}
                </button>
                {currentUser && (
                  <button
                    type="button"
                    onClick={() => onReport('USER', profile.id)}
                    aria-label="Report user"
                    className="p-1.5 border border-[var(--surface-hairline)] text-[var(--ink-muted)] hover:text-[#C76868] cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {profile.bio && (
            <p className="text-sm text-[var(--ink-primary)] leading-relaxed max-w-xl">
              {profile.bio}
            </p>
          )}
          {profile.website && (
            <a
              href={profile.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs text-[var(--gold-accent)] hover:underline"
            >
              {profile.website}
            </a>
          )}

          <div className="flex items-center gap-6 pt-1 text-xs text-[var(--ink-muted)]">
            <span>
              <strong className="text-[var(--ink-primary)] font-mono tabular-nums">
                {profile.counts.posts}
              </strong>{' '}
              posts
            </span>
            <span>
              <strong className="text-[var(--ink-primary)] font-mono tabular-nums">
                {profile.counts.followers}
              </strong>{' '}
              followers
            </span>
            <span>
              <strong className="text-[var(--ink-primary)] font-mono tabular-nums">
                {profile.counts.following}
              </strong>{' '}
              following
            </span>
          </div>
        </div>
      </section>

      {/* Edit Profile Form */}
      {editing && profile.relation.isSelf && (
        <form
          onSubmit={(e) => void saveProfile(e)}
          className="border border-[var(--surface-hairline)] bg-[var(--surface-panel)] p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Edit Profile &amp; Privacy</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs block">
              <span className="text-[var(--ink-muted)]">Display name</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs block">
              <span className="text-[var(--ink-muted)]">Account visibility</span>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'PUBLIC' | 'PRIVATE')}
                className="w-full px-3 py-2 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
              >
                <option value="PUBLIC">Public (anyone can follow)</option>
                <option value="PRIVATE">Private (approve follow requests)</option>
              </select>
            </label>
          </div>
          <label className="space-y-1 text-xs block">
            <span className="text-[var(--ink-muted)]">Bio</span>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
            />
          </label>
          <label className="space-y-1 text-xs block">
            <span className="text-[var(--ink-muted)]">Website</span>
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
              className="w-full px-3 py-2 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
            />
          </label>
          <button
            type="submit"
            className="px-5 py-2 text-xs font-medium bg-[var(--gold-accent)] text-[#0B0B0D] cursor-pointer"
          >
            Save changes
          </button>
        </form>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-[var(--surface-hairline)] text-sm">
        <button
          type="button"
          onClick={() => setTab('posts')}
          className={`pb-3 border-b-2 cursor-pointer ${
            tab === 'posts'
              ? 'border-[var(--gold-accent)] text-[var(--ink-primary)] font-medium'
              : 'border-transparent text-[var(--ink-muted)]'
          }`}
        >
          Posts
        </button>
        {profile.relation.isSelf && (
          <>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`pb-3 border-b-2 cursor-pointer ${
                tab === 'saved'
                  ? 'border-[var(--gold-accent)] text-[var(--ink-primary)] font-medium'
                  : 'border-transparent text-[var(--ink-muted)]'
              }`}
            >
              Saved
            </button>
            <button
              type="button"
              onClick={() => setTab('privacy')}
              className={`pb-3 border-b-2 cursor-pointer inline-flex items-center gap-1.5 ${
                tab === 'privacy'
                  ? 'border-[var(--gold-accent)] text-[var(--ink-primary)] font-medium'
                  : 'border-transparent text-[var(--ink-muted)]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Privacy &amp; Data</span>
            </button>
          </>
        )}
      </div>

      {/* Tab Body */}
      {tab === 'posts' && (
        !canSeePosts ? (
          <div className="py-12 text-center space-y-2 border-b border-[var(--surface-hairline)]">
            <Lock className="w-5 h-5 mx-auto text-[var(--gold-accent)]" />
            <p className="text-sm font-medium text-[var(--ink-primary)]">This account is private</p>
            <p className="text-xs text-[var(--ink-muted)]">
              Follow and wait for approval to view posts.
            </p>
          </div>
        ) : posts.length === 0 ? (
          <p className="py-10 text-sm text-[var(--ink-muted)]">No posts published yet.</p>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              onRequireAuth={onRequireAuth}
              onOpenProfile={onOpenProfile}
              onUpdated={(u) => setPosts((prev) => prev.map((p) => (p.id === u.id ? u : p)))}
              onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              onReport={onReport}
            />
          ))
        )
      )}

      {tab === 'saved' && (
        savedPosts.length === 0 ? (
          <p className="py-10 text-sm text-[var(--ink-muted)]">
            Posts you bookmark appear privately here.
          </p>
        ) : (
          savedPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              onRequireAuth={onRequireAuth}
              onOpenProfile={onOpenProfile}
              onUpdated={(u) =>
                u.isBookmarked
                  ? setSavedPosts((prev) => prev.map((p) => (p.id === u.id ? u : p)))
                  : setSavedPosts((prev) => prev.filter((p) => p.id !== u.id))
              }
              onDeleted={(id) => setSavedPosts((prev) => prev.filter((p) => p.id !== id))}
              onReport={onReport}
            />
          ))
        )
      )}

      {tab === 'privacy' && profile.relation.isSelf && (
        <div className="space-y-8">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Blocked Users</h3>
            {blockedList.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No blocked users.</p>
            ) : (
              blockedList.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2 border-b border-[var(--surface-hairline)] text-sm">
                  <span>@{u.username}</span>
                  <button
                    type="button"
                    onClick={() => void toggleBlock(u.id)}
                    className="text-xs text-[var(--gold-accent)] cursor-pointer"
                  >
                    Unblock
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Muted Users</h3>
            {mutedList.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No muted users.</p>
            ) : (
              mutedList.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2 border-b border-[var(--surface-hairline)] text-sm">
                  <span>@{u.username}</span>
                  <button
                    type="button"
                    onClick={() => void toggleMute(u.id)}
                    className="text-xs text-[var(--gold-accent)] cursor-pointer"
                  >
                    Unmute
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-4 border-t border-[var(--surface-hairline)]">
            <button
              type="button"
              onClick={() => void exportData()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--gold-accent)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export my data (JSON)</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#C76868]/60 text-[#C76868] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete account</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#C76868]">Confirm permanent deletion?</span>
                <button
                  type="button"
                  onClick={() => void deleteAccount()}
                  className="px-3 py-1.5 text-xs font-medium bg-[#C76868] text-white cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 text-xs text-[var(--ink-muted)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
