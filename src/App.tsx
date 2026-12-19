/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Bell,
  Home,
  LogOut,
  MessageSquare,
  Moon,
  PlusSquare,
  Search,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ActivityView } from './components/ActivityView';
import { AdminView } from './components/AdminView';
import { AevoraLogo } from './components/AevoraLogo';
import { AuthModal } from './components/AuthModal';
import { CreatePostModal } from './components/CreatePostModal';
import { DiscoverView } from './components/DiscoverView';
import { MessagesView } from './components/MessagesView';
import { PostCard, UserAvatar } from './components/PostCard';
import { ProfileView } from './components/ProfileView';
import { ReportModal } from './components/ReportModal';
import { StoriesBar } from './components/StoriesBar';
import { apiRequest, setAuthToken } from './lib/api';
import type { AppView, PostItem, StoryItem, UserSummary } from './types';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [composerOpen, setComposerOpen] = useState(false);

  const [feedMode, setFeedMode] = useState<'all' | 'following'>('all');
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [topics, setTopics] = useState<{ name: string; count: number }[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [profileUsername, setProfileUsername] = useState('');
  const [discoverTag, setDiscoverTag] = useState('');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    type: 'USER' | 'POST' | 'COMMENT';
    id: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
  };

  const loadFeed = useCallback(async () => {
    setFeedLoading(true);
    try {
      const data = await apiRequest<{ items: PostItem[] }>(`/feed?mode=${feedMode}`);
      setPosts(data.items);
    } catch {
      setPosts([]);
    } finally {
      setFeedLoading(false);
    }
  }, [feedMode, currentUser?.id]);

  const loadStories = useCallback(async () => {
    try {
      const data = await apiRequest<{ stories: StoryItem[] }>('/stories');
      setStories(data.stories);
    } catch {
      setStories([]);
    }
  }, [currentUser?.id]);

  const loadTopics = useCallback(async () => {
    try {
      const data = await apiRequest<{ hashtags: { name: string; count: number }[] }>('/discover');
      setTopics(data.hashtags.slice(0, 8));
    } catch {
      setTopics([]);
    }
  }, [currentUser?.id]);

  const loadUnread = useCallback(async () => {
    if (!currentUser) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await apiRequest<{ unreadCount: number }>('/notifications');
      setUnreadCount(data.unreadCount);
    } catch {
      // ignore
    }
  }, [currentUser]);

  useEffect(() => {
    void loadFeed();
    void loadStories();
    void loadTopics();
    void loadUnread();
  }, [loadFeed, loadStories, loadTopics, loadUnread]);

  const openAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  };

  const openProfile = (username: string) => {
    setProfileUsername(username);
    setView('profile');
  };

  const openTag = (tag: string) => {
    setDiscoverTag(tag);
    setView('discover');
  };

  const handleSignOut = async () => {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAuthToken(null);
    setCurrentUser(null);
    setUnreadCount(0);
    setView('home');
    showToast('Signed out');
  };

  const handleOpenCreate = () => {
    if (!currentUser) {
      openAuth('register');
      return;
    }
    setComposerOpen(true);
  };

  const navButtons: { id: AppView; label: string; Icon: typeof Home; badge?: number }[] = [
    { id: 'home', label: 'Home', Icon: Home },
    { id: 'discover', label: 'Discover', Icon: Search },
    { id: 'messages', label: 'Messages', Icon: MessageSquare },
    { id: 'activity', label: 'Activity', Icon: Bell, badge: unreadCount },
    { id: 'profile', label: 'Profile', Icon: User },
    { id: 'admin', label: 'Admin', Icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] transition-colors">
      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 h-14 px-4 border-b border-[var(--surface-hairline)] bg-[var(--surface-canvas)]/95 backdrop-blur-sm flex items-center justify-between">
        <button
          type="button"
          onClick={() => setView('home')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <AevoraLogo className="w-5 h-5 text-[var(--ink-primary)]" accentColor="var(--gold-accent)" />
          <span className="text-sm font-semibold tracking-[0.2em]">AEVORA</span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label="Toggle color theme"
            className="w-10 h-10 inline-flex items-center justify-center text-[var(--ink-muted)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setView('messages')}
            aria-label="Open messages"
            className="w-10 h-10 inline-flex items-center justify-center text-[var(--ink-primary)] cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto flex min-h-screen">
        {/* Desktop Left Sidebar */}
        <aside className="hidden md:flex flex-col justify-between w-60 shrink-0 sticky top-0 h-screen px-6 py-8 border-r border-[var(--surface-hairline)]">
          <div className="space-y-8">
            <button
              type="button"
              onClick={() => setView('home')}
              className="flex items-center gap-3 cursor-pointer group"
            >
              <AevoraLogo className="w-6 h-6 text-[var(--ink-primary)]" accentColor="var(--gold-accent)" />
              <span className="text-lg font-semibold tracking-[0.22em] text-[var(--ink-primary)]">
                AEVORA
              </span>
            </button>

            <nav aria-label="Main navigation" className="space-y-1">
              {navButtons.map(({ id, label, Icon, badge }) => {
                const active = view === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id === 'profile') setProfileUsername(currentUser?.username ?? '');
                      setView(id);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-sm transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--gold-accent)] bg-[var(--surface-panel)] font-medium'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-panel)]/60'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.1 : 1.7} />
                      <span>{label}</span>
                    </span>
                    {badge && badge > 0 ? (
                      <span className="font-mono text-[11px] text-[var(--gold-accent)] tabular-nums">
                        {badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="w-full py-2.5 px-4 text-sm font-medium bg-[var(--gold-accent)] text-[#0B0B0D] hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <PlusSquare className="w-4 h-4" />
              <span>Create post</span>
            </button>
          </div>

          <div className="space-y-3 pt-6 border-t border-[var(--surface-hairline)]">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="w-full flex items-center gap-3 px-3 py-2 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'Warm Ivory mode' : 'Obsidian Dark mode'}</span>
            </button>

            {currentUser ? (
              <div className="flex items-center justify-between gap-2 px-2 pt-2">
                <button
                  type="button"
                  onClick={() => openProfile(currentUser.username)}
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                >
                  <UserAvatar user={currentUser} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{currentUser.displayName}</p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">
                      @{currentUser.username}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  aria-label="Sign out"
                  className="p-2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="w-full py-2 text-xs font-medium border border-[var(--surface-hairline)] text-[var(--ink-primary)] hover:border-[var(--gold-accent)] cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </aside>

        {/* Center Feed / Active View */}
        <main className="flex-1 min-w-0 max-w-2xl mx-auto w-full px-4 sm:px-8 pt-6 pb-24 md:py-8">
          {view === 'home' && (
            <div className="space-y-6">
              <StoriesBar
                stories={stories}
                currentUser={currentUser}
                onRequireAuth={() => openAuth('register')}
                onStoryCreated={() => {
                  void loadStories();
                  showToast('Moment shared for 24 hours');
                }}
              />

              {/* Feed Mode Tabs */}
              <div className="flex items-center justify-between border-b border-[var(--surface-hairline)]">
                <div className="flex items-center gap-6 text-sm">
                  <button
                    type="button"
                    onClick={() => setFeedMode('all')}
                    className={`pb-3 border-b-2 transition-colors cursor-pointer ${
                      feedMode === 'all'
                        ? 'border-[var(--gold-accent)] text-[var(--ink-primary)] font-medium'
                        : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Chronological
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        openAuth('login');
                        return;
                      }
                      setFeedMode('following');
                    }}
                    className={`pb-3 border-b-2 transition-colors cursor-pointer ${
                      feedMode === 'following'
                        ? 'border-[var(--gold-accent)] text-[var(--ink-primary)] font-medium'
                        : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Following
                  </button>
                </div>

                {!currentUser && (
                  <button
                    type="button"
                    onClick={() => openAuth('register')}
                    className="pb-3 text-xs text-[var(--gold-accent)] hover:underline cursor-pointer"
                  >
                    Join AEVORA
                  </button>
                )}
              </div>

              {/* Posts Stream */}
              {feedLoading ? (
                <p className="py-12 text-sm text-[var(--ink-muted)]">Loading feed…</p>
              ) : posts.length === 0 ? (
                <div className="py-16 space-y-3 border-b border-[var(--surface-hairline)]">
                  <p className="text-base font-medium text-[var(--ink-primary)]">
                    {feedMode === 'following' ? 'Your Following feed is quiet.' : 'No posts yet.'}
                  </p>
                  <p className="text-sm text-[var(--ink-muted)]">
                    {feedMode === 'following'
                      ? 'Follow accounts in Discover to see their posts chronologically here.'
                      : 'Publish the first photo, video, or essay.'}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      feedMode === 'following' ? setView('discover') : handleOpenCreate()
                    }
                    className="px-4 py-2 text-xs font-medium bg-[var(--gold-accent)] text-[#0B0B0D] cursor-pointer"
                  >
                    {feedMode === 'following' ? 'Explore Discover' : 'Create post'}
                  </button>
                </div>
              ) : (
                <div>
                  {posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currentUser={currentUser}
                      onRequireAuth={() => openAuth('login')}
                      onOpenProfile={openProfile}
                      onFilterTag={openTag}
                      onUpdated={(updated) =>
                        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                      }
                      onDeleted={(id) => {
                        setPosts((prev) => prev.filter((p) => p.id !== id));
                        showToast('Post deleted');
                      }}
                      onReport={(type, id) => setReportTarget({ type, id })}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {view === 'discover' && (
            <DiscoverView
              currentUser={currentUser}
              initialTag={discoverTag}
              onRequireAuth={() => openAuth('login')}
              onOpenProfile={openProfile}
              onReport={(type, id) => setReportTarget({ type, id })}
            />
          )}

          {view === 'messages' && (
            <MessagesView
              currentUser={currentUser}
              initialConversationId={activeConversationId}
              onRequireAuth={() => openAuth('login')}
            />
          )}

          {view === 'activity' && (
            <ActivityView
              currentUser={currentUser}
              onRequireAuth={() => openAuth('login')}
              onOpenProfile={openProfile}
              onUnreadChanged={setUnreadCount}
            />
          )}

          {view === 'profile' && (
            <ProfileView
              username={profileUsername}
              currentUser={currentUser}
              onRequireAuth={() => openAuth('login')}
              onCurrentUserUpdated={setCurrentUser}
              onLoggedOut={() => {
                setAuthToken(null);
                setCurrentUser(null);
                setView('home');
                showToast('Account deleted');
              }}
              onOpenProfile={openProfile}
              onStartMessage={(convId) => {
                setActiveConversationId(convId);
                setView('messages');
              }}
              onReport={(type, id) => setReportTarget({ type, id })}
            />
          )}

          {view === 'admin' && (
            <AdminView
              currentUser={currentUser}
              onRequireAuth={() => openAuth('login')}
              onRoleClaimed={(updated) => {
                setCurrentUser(updated);
                showToast('Admin role claimed');
              }}
            />
          )}
        </main>

        {/* Quiet Right Rail (Desktop XL) */}
        <aside className="hidden xl:block w-72 shrink-0 px-6 py-8 border-l border-[var(--surface-hairline)] space-y-8 sticky top-0 h-screen">
          {!currentUser ? (
            <div className="space-y-3 border-b border-[var(--surface-hairline)] pb-6">
              <p className="text-xs font-mono uppercase tracking-[0.14em] text-[var(--gold-accent)]">
                Beyond Connection
              </p>
              <h2 className="text-lg font-semibold leading-snug text-[var(--ink-primary)]">
                Free, private, and free of advertising.
              </h2>
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                Create an account to share photos and videos, post 24-hour moments, follow
                privately, and message directly.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="px-4 py-2 text-xs font-medium bg-[var(--gold-accent)] text-[#0B0B0D] cursor-pointer"
                >
                  Create account
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="px-4 py-2 text-xs border border-[var(--surface-hairline)] text-[var(--ink-primary)] cursor-pointer"
                >
                  Sign in
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 border-b border-[var(--surface-hairline)] pb-6">
              <div className="flex items-center gap-3">
                <UserAvatar user={currentUser} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{currentUser.displayName}</p>
                  <p className="text-xs text-[var(--ink-muted)] truncate">
                    @{currentUser.username} · {currentUser.accountVisibility.toLowerCase()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openProfile(currentUser.username)}
                className="text-xs text-[var(--gold-accent)] hover:underline cursor-pointer"
              >
                View profile &amp; privacy settings
              </button>
            </div>
          )}

          {topics.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-medium text-[var(--ink-muted)]">Active topics</h3>
              <div className="space-y-2">
                {topics.map((topic) => (
                  <button
                    key={topic.name}
                    type="button"
                    onClick={() => openTag(topic.name)}
                    className="w-full flex items-center justify-between text-xs py-1 text-[var(--ink-primary)] hover:text-[var(--gold-accent)] transition-colors cursor-pointer"
                  >
                    <span>#{topic.name}</span>
                    <span className="font-mono text-[var(--ink-muted)] tabular-nums">
                      {topic.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <footer className="text-[11px] leading-relaxed text-[var(--ink-muted)] pt-4 border-t border-[var(--surface-hairline)]">
            AEVORA · Beyond Connection. Zero ads, zero behavioral tracking. Brand name legal
            clearance unverified.
          </footer>
        </aside>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 border-t border-[var(--surface-hairline)] bg-[var(--surface-canvas)]/95 backdrop-blur-sm grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => setView('home')}
          className={`flex flex-col items-center gap-1 text-[10px] cursor-pointer ${
            view === 'home' ? 'text-[var(--gold-accent)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>
        <button
          type="button"
          onClick={() => setView('discover')}
          className={`flex flex-col items-center gap-1 text-[10px] cursor-pointer ${
            view === 'discover' ? 'text-[var(--gold-accent)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          <Search className="w-5 h-5" />
          <span>Discover</span>
        </button>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="flex flex-col items-center gap-1 text-[10px] text-[var(--gold-accent)] cursor-pointer"
        >
          <PlusSquare className="w-5 h-5" />
          <span>Create</span>
        </button>
        <button
          type="button"
          onClick={() => setView('activity')}
          className={`flex flex-col items-center gap-1 text-[10px] cursor-pointer ${
            view === 'activity' ? 'text-[var(--gold-accent)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          <Bell className="w-5 h-5" />
          <span>Activity</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setProfileUsername(currentUser?.username ?? '');
            setView('profile');
          }}
          className={`flex flex-col items-center gap-1 text-[10px] cursor-pointer ${
            view === 'profile' ? 'text-[var(--gold-accent)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          <User className="w-5 h-5" />
          <span>Profile</span>
        </button>
      </nav>

      {/* Modals */}
      {authModalOpen && (
        <AuthModal
          initialMode={authInitialMode}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(user) => {
            setCurrentUser(user);
            setProfileUsername(user.username);
            showToast(`Welcome, ${user.displayName}`);
          }}
        />
      )}

      {composerOpen && currentUser && (
        <CreatePostModal
          onClose={() => setComposerOpen(false)}
          onCreated={(post) => {
            setPosts((prev) => [post, ...prev]);
            void loadTopics();
            setView('home');
            showToast('Post published');
          }}
        />
      )}

      {reportTarget && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          onClose={() => setReportTarget(null)}
          onSubmitted={() => showToast('Report submitted for moderation review')}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-6 z-50 px-4 py-2.5 text-xs font-medium bg-[var(--ink-primary)] text-[var(--surface-canvas)] border border-[var(--gold-accent)]/40"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
