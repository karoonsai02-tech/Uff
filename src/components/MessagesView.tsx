import { Send } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiRequest, timeAgo } from '../lib/api';
import type { ConversationSummary, MessageItem, UserSummary } from '../types';
import { UserAvatar } from './PostCard';

interface MessagesViewProps {
  currentUser: UserSummary | null;
  initialConversationId?: string | null;
  onRequireAuth: () => void;
}

export function MessagesView({
  currentUser,
  initialConversationId = null,
  onRequireAuth,
}: MessagesViewProps) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [searchUser, setSearchUser] = useState('');
  const [foundUsers, setFoundUsers] = useState<UserSummary[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    if (!currentUser) return;
    const res = await apiRequest<{ conversations: ConversationSummary[] }>('/conversations');
    setConversations(res.conversations);
    setActiveId((prev) => prev ?? res.conversations[0]?.id ?? null);
  }, [currentUser]);

  const loadMessages = useCallback(async (convId: string) => {
    const res = await apiRequest<{ messages: MessageItem[] }>(`/conversations/${convId}/messages`);
    setMessages(res.messages);
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (initialConversationId) setActiveId(initialConversationId);
  }, [initialConversationId]);

  useEffect(() => {
    if (!currentUser || !activeId) return;
    void loadMessages(activeId);
    const timer = window.setInterval(() => {
      void loadMessages(activeId);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [activeId, currentUser, loadMessages]);

  useEffect(() => {
    if (!currentUser || !searchUser.trim()) {
      setFoundUsers([]);
      return;
    }
    apiRequest<{ accounts: UserSummary[] }>(`/discover?q=${encodeURIComponent(searchUser.trim())}`)
      .then((res) => setFoundUsers(res.accounts.filter((a) => a.id !== currentUser.id)))
      .catch(() => undefined);
  }, [searchUser, currentUser]);

  if (!currentUser) {
    return (
      <div className="py-16 space-y-4 border-b border-[var(--surface-hairline)]">
        <h1 className="text-2xl font-semibold text-[var(--ink-primary)]">Messages</h1>
        <p className="text-sm text-[var(--ink-muted)] max-w-md">
          Sign in to start persisted direct conversations. Messages use TLS in transit and
          encryption at rest—we never claim end-to-end encryption without an audited protocol.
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

  const startConversation = async (userId: string) => {
    const res = await apiRequest<{ conversationId: string }>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    setSearchUser('');
    setFoundUsers([]);
    await loadConversations();
    setActiveId(res.conversationId);
  };

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setSending(true);
    setError(null);
    const key = crypto.randomUUID();
    try {
      const res = await apiRequest<{ message: MessageItem }>(
        `/conversations/${activeId}/messages`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': key },
          body: JSON.stringify({ body: draft.trim(), clientIdempotencyKey: key }),
        },
      );
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message],
      );
      setDraft('');
      void loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--surface-hairline)] pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
          Messages
        </h1>
        <p className="text-[11px] text-[var(--ink-muted)]">
          Persisted with idempotency keys · TLS in transit · Not E2EE
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 border border-[var(--surface-hairline)] min-h-[500px]">
        {/* Conversation List */}
        <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-[var(--surface-hairline)] flex flex-col">
          <div className="p-3 border-b border-[var(--surface-hairline)] relative">
            <input
              value={searchUser}
              onChange={(e) => setSearchUser(e.target.value)}
              placeholder="New message to @username…"
              aria-label="Start new conversation"
              className="w-full px-3 py-2 text-xs border border-[var(--surface-hairline)] bg-[var(--surface-panel)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
            />
            {foundUsers.length > 0 && (
              <div className="absolute left-3 right-3 top-14 bg-[var(--surface-panel)] border border-[var(--surface-hairline)] z-20 max-h-48 overflow-y-auto">
                {foundUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => void startConversation(u.id)}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-[var(--surface-canvas)] flex items-center gap-2 cursor-pointer"
                  >
                    <UserAvatar user={u} size="sm" />
                    <span className="font-medium text-[var(--ink-primary)] truncate">
                      {u.displayName} (@{u.username})
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="p-5 text-xs text-[var(--ink-muted)]">
                No conversations yet. Search for a member above to start chatting.
              </p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveId(conv.id)}
                  className={`w-full px-4 py-3.5 text-left border-b border-[var(--surface-hairline)] flex items-center gap-3 transition-colors cursor-pointer ${
                    conv.id === activeId
                      ? 'bg-[var(--surface-panel)]'
                      : 'hover:bg-[var(--surface-panel)]/60'
                  }`}
                >
                  {conv.otherUser && <UserAvatar user={conv.otherUser} size="sm" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                        {conv.otherUser?.displayName ?? 'Member'}
                      </span>
                      {conv.unreadCount > 0 && (
                        <span className="text-[10px] font-mono text-[var(--gold-accent)] tabular-nums">
                          {conv.unreadCount} new
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">
                      {conv.lastMessage?.body ?? 'No messages yet'}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Thread Pane */}
        <section className="md:col-span-8 flex flex-col bg-[var(--surface-panel)]/40">
          {activeConv ? (
            <>
              <div className="px-5 py-3.5 border-b border-[var(--surface-hairline)] flex items-center gap-3">
                {activeConv.otherUser && <UserAvatar user={activeConv.otherUser} size="sm" />}
                <div>
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {activeConv.otherUser?.displayName}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    @{activeConv.otherUser?.username}
                  </p>
                </div>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[420px]">
                {messages.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">
                    Say hello. Every message is persisted before confirmation.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.senderId === currentUser.id;
                    return (
                      <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] px-4 py-2.5 text-sm space-y-1 border ${
                            mine
                              ? 'bg-[var(--ink-primary)] text-[var(--surface-canvas)] border-transparent'
                              : 'bg-[var(--surface-panel)] text-[var(--ink-primary)] border-[var(--surface-hairline)]'
                          }`}
                        >
                          <p className="whitespace-pre-wrap leading-snug">{msg.body}</p>
                          <p className="text-[10px] opacity-65 font-mono tabular-nums">
                            {timeAgo(msg.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={(e) => void sendMessage(e)}
                className="p-3 border-t border-[var(--surface-hairline)] space-y-2"
              >
                {error && <p className="text-xs text-[#C76868] px-1">{error}</p>}
                <div className="flex items-center gap-2">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message…"
                    className="flex-1 px-3.5 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Send message"
                    className="px-4 py-2.5 bg-[var(--gold-accent)] text-[#0B0B0D] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-[var(--ink-muted)]">
              Select a conversation or start a new direct message.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
