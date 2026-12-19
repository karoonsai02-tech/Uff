import {
  Bookmark,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Send,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest, timeAgo } from '../lib/api';
import type { CommentItem, PostItem, UserSummary } from '../types';
import { AevoraLogo } from './AevoraLogo';

interface PostCardProps {
  post: PostItem;
  currentUser: UserSummary | null;
  onRequireAuth: () => void;
  onOpenProfile: (username: string) => void;
  onFilterTag?: (tag: string) => void;
  onUpdated: (post: PostItem) => void;
  onDeleted: (postId: string) => void;
  onReport: (targetType: 'POST' | 'COMMENT' | 'USER', targetId: string) => void;
}

export function UserAvatar({
  user,
  size = 'md',
}: {
  user: Pick<UserSummary, 'displayName' | 'username' | 'avatarUrl' | 'isOfficial'>;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-14 h-14 text-base'
        : size === 'xl'
          ? 'w-20 h-20 text-xl'
          : 'w-10 h-10 text-sm';

  if (user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={`${user.displayName} avatar`}
        referrerPolicy="no-referrer"
        className={`${dims} rounded-full object-cover border border-[var(--surface-hairline)] shrink-0`}
      />
    );
  }
  if (user.isOfficial) {
    return (
      <div
        className={`${dims} rounded-full bg-[#0B0B0D] border border-[var(--gold-accent)]/60 flex items-center justify-center text-[#F4F0E8] shrink-0`}
      >
        <AevoraLogo className={size === 'xl' ? 'w-9 h-9' : size === 'lg' ? 'w-6 h-6' : 'w-4 h-4'} accentColor="#C6A769" />
      </div>
    );
  }
  const initial = (user.displayName || user.username || '?').slice(0, 1).toUpperCase();
  return (
    <div
      className={`${dims} rounded-full bg-[var(--surface-panel)] border border-[var(--surface-hairline)] flex items-center justify-center font-semibold text-[var(--gold-accent)] shrink-0`}
    >
      {initial}
    </div>
  );
}

export function PostCard({
  post,
  currentUser,
  onRequireAuth,
  onOpenProfile,
  onFilterTag,
  onUpdated,
  onDeleted,
  onReport,
}: PostCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState(post.caption);
  const [busy, setBusy] = useState(false);

  const canModify = Boolean(currentUser && currentUser.id === post.author.id);
  const canDelete = Boolean(
    currentUser &&
      (currentUser.id === post.author.id ||
        currentUser.role === 'MODERATOR' ||
        currentUser.role === 'ADMIN'),
  );

  const toggleLike = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await apiRequest<{ isLiked: boolean; likeCount: number }>(
        `/posts/${post.id}/like`,
        { method: 'POST' },
      );
      onUpdated({ ...post, isLiked: res.isLiked, likeCount: res.likeCount });
    } catch {
      // handled silently
    }
  };

  const toggleBookmark = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await apiRequest<{ isBookmarked: boolean }>(
        `/posts/${post.id}/bookmark`,
        { method: 'POST' },
      );
      onUpdated({ ...post, isBookmarked: res.isBookmarked });
    } catch {
      // handled silently
    }
  };

  const loadComments = async () => {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (!nextOpen) return;
    setLoadingComments(true);
    try {
      const data = await apiRequest<{ comments: CommentItem[] }>(`/posts/${post.id}/comments`);
      setComments(data.comments);
    } finally {
      setLoadingComments(false);
    }
  };

  const submitComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const text = commentBody.trim();
    if (!text) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ comment: CommentItem }>(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: text }),
      });
      setComments((prev) => [...prev, res.comment]);
      setCommentBody('');
      onUpdated({ ...post, commentCount: post.commentCount + 1 });
    } finally {
      setBusy(false);
    }
  };

  const deleteComment = async (commentId: string) => {
    await apiRequest(`/comments/${commentId}`, { method: 'DELETE' });
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    onUpdated({ ...post, commentCount: Math.max(0, post.commentCount - 1) });
  };

  const saveEdit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ post: PostItem }>(`/posts/${post.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ caption: editCaption }),
      });
      onUpdated(res.post);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    await apiRequest(`/posts/${post.id}`, { method: 'DELETE' });
    onDeleted(post.id);
  };

  return (
    <article className="border-b border-[var(--surface-hairline)] py-7 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenProfile(post.author.username)}
          className="flex items-center gap-3 text-left min-w-0 cursor-pointer group"
        >
          <UserAvatar user={post.author} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[var(--ink-primary)] group-hover:text-[var(--gold-accent)] transition-colors truncate">
                {post.author.displayName}
              </span>
              {post.author.isOfficial && (
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--gold-accent)]">
                  Official
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--ink-muted)] truncate">
              @{post.author.username} · {timeAgo(post.createdAt)}
              {post.visibility === 'FOLLOWERS_ONLY' ? ' · Followers only' : ''}
            </p>
          </div>
        </button>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Post options"
            className="p-2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-1 w-44 border border-[var(--surface-hairline)] bg-[var(--surface-panel)] py-1 z-20">
              {canModify && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setEditCaption(post.caption);
                    setEditing(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] cursor-pointer"
                >
                  Edit caption
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  className="w-full px-3.5 py-2 text-left text-xs text-[#C76868] hover:bg-[var(--surface-canvas)] cursor-pointer flex items-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete post</span>
                </button>
              )}
              {currentUser && currentUser.id !== post.author.id && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onReport('POST', post.id);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] cursor-pointer flex items-center gap-2"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report post</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="w-full px-3.5 py-2 text-left text-xs text-[var(--ink-muted)] hover:bg-[var(--surface-canvas)] cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Media or Editorial Feature Card */}
      {post.mediaUrl && post.mediaType === 'IMAGE' && (
        <div className="overflow-hidden border border-[var(--surface-hairline)] bg-[var(--surface-panel)]">
          <img
            src={post.mediaUrl}
            alt={post.caption || `Post by ${post.author.displayName}`}
            referrerPolicy="no-referrer"
            className="w-full max-h-[560px] object-cover"
          />
        </div>
      )}

      {post.mediaUrl && post.mediaType === 'VIDEO' && (
        <div className="overflow-hidden border border-[var(--surface-hairline)] bg-black">
          <video
            src={post.mediaUrl}
            controls
            preload="metadata"
            className="w-full max-h-[540px]"
          />
        </div>
      )}

      {!post.mediaUrl && post.accentCard && (
        <div className="border border-[var(--surface-hairline)] bg-[var(--surface-panel)] px-8 py-12 space-y-3">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[var(--gold-accent)]">
            {post.accentCard.kicker}
          </p>
          <p className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight text-[var(--ink-primary)] max-w-xl">
            {post.accentCard.headline}
          </p>
        </div>
      )}

      {/* Caption */}
      {editing ? (
        <form onSubmit={(e) => void saveEdit(e)} className="space-y-2">
          <textarea
            value={editCaption}
            onChange={(e) => setEditCaption(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-panel)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 text-xs font-medium bg-[var(--gold-accent)] text-[#0B0B0D] cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        post.caption && (
          <div className="space-y-2">
            <p className="text-[15px] leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap">
              {post.caption}
            </p>
            {post.hashtags.length > 0 && onFilterTag && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--gold-accent)]">
                {post.hashtags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onFilterTag(tag)}
                    className="hover:underline cursor-pointer"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      )}

      {/* Action Row */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => void toggleLike()}
            aria-label={post.isLiked ? 'Unlike post' : 'Like post'}
            className={`inline-flex items-center gap-1.5 text-xs transition-colors cursor-pointer ${
              post.isLiked ? 'text-[var(--gold-accent)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Heart className="w-[18px] h-[18px]" fill={post.isLiked ? 'currentColor' : 'none'} />
            <span className="tabular-nums font-mono">{post.likeCount}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadComments()}
            aria-label="Toggle comments"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            <MessageCircle className="w-[18px] h-[18px]" />
            <span className="tabular-nums font-mono">{post.commentCount}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void toggleBookmark()}
          aria-label={post.isBookmarked ? 'Remove bookmark' : 'Save post'}
          className={`p-1.5 transition-colors cursor-pointer ${
            post.isBookmarked
              ? 'text-[var(--gold-accent)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <Bookmark className="w-[18px] h-[18px]" fill={post.isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Comments Drawer */}
      {commentsOpen && (
        <div className="pt-3 border-t border-[var(--surface-hairline)]/70 space-y-3">
          {loadingComments ? (
            <p className="text-xs text-[var(--ink-muted)]">Loading comments…</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">No comments yet. Start a thoughtful reply.</p>
          ) : (
            <div className="space-y-3">
              {comments.map((comment) => (
                <div key={comment.id} className="flex items-start justify-between gap-3 text-sm">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => comment.author && onOpenProfile(comment.author.username)}
                        className="font-semibold text-[var(--ink-primary)] hover:text-[var(--gold-accent)] cursor-pointer"
                      >
                        {comment.author?.displayName ?? 'Member'}
                      </button>
                      <span className="text-[var(--ink-muted)]">{timeAgo(comment.createdAt)}</span>
                    </div>
                    <p className="text-[var(--ink-primary)] leading-snug">{comment.body}</p>
                  </div>
                  {comment.canDelete && (
                    <button
                      type="button"
                      onClick={() => void deleteComment(comment.id)}
                      aria-label="Delete comment"
                      className="p-1 text-[var(--ink-muted)] hover:text-[#C76868] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={(e) => void submitComment(e)} className="flex items-center gap-2 pt-1">
            <input
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder={currentUser ? 'Add a comment…' : 'Sign in to reply…'}
              className="flex-1 px-3 py-2 text-xs border border-[var(--surface-hairline)] bg-[var(--surface-panel)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
            />
            <button
              type="submit"
              disabled={busy || !commentBody.trim()}
              aria-label="Post comment"
              className="px-3 py-2 bg-[var(--ink-primary)] text-[var(--surface-canvas)] disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
