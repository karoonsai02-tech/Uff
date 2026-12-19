import { Plus, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { apiRequest, fileToDataUrl, timeAgo } from '../lib/api';
import type { StoryItem, UserSummary } from '../types';
import { UserAvatar } from './PostCard';

interface StoriesBarProps {
  stories: StoryItem[];
  currentUser: UserSummary | null;
  onRequireAuth: () => void;
  onStoryCreated: () => void;
}

export function StoriesBar({
  stories,
  currentUser,
  onRequireAuth,
  onStoryCreated,
}: StoriesBarProps) {
  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [caption, setCaption] = useState('');
  const [tone, setTone] = useState<'obsidian' | 'ivory' | 'champagne'>('obsidian');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openStory = (story: StoryItem) => {
    setActiveStory(story);
    void apiRequest(`/stories/${story.id}/view`, { method: 'POST' }).catch(() => undefined);
  };

  const handleFile = (selected: File | undefined) => {
    if (!selected) return;
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      let mediaId: string | undefined;
      if (file) {
        const dataUrl = await fileToDataUrl(file);
        const uploaded = await apiRequest<{ mediaId: string }>('/media/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        });
        mediaId = uploaded.mediaId;
      }
      await apiRequest('/stories', {
        method: 'POST',
        body: JSON.stringify({ caption, tone, mediaId }),
      });
      setCaption('');
      setFile(null);
      setPreviewUrl(null);
      setCreating(false);
      onStoryCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share moment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border-b border-[var(--surface-hairline)] pb-6">
      <div className="flex items-center gap-4 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => (currentUser ? setCreating(true) : onRequireAuth())}
          className="flex flex-col items-center gap-2 shrink-0 group cursor-pointer"
        >
          <div className="w-16 h-16 rounded-full border border-dashed border-[var(--gold-accent)]/70 flex items-center justify-center bg-[var(--surface-panel)] text-[var(--gold-accent)] group-hover:bg-[var(--surface-canvas)] transition-colors">
            <Plus className="w-5 h-5" />
          </div>
          <span className="text-[11px] text-[var(--ink-muted)] whitespace-nowrap">Add moment</span>
        </button>

        {stories.map((story) => (
          <button
            key={story.id}
            type="button"
            onClick={() => openStory(story)}
            className="flex flex-col items-center gap-2 shrink-0 cursor-pointer group"
          >
            <div
              className={`p-[2px] rounded-full border-2 ${
                story.hasViewed
                  ? 'border-[var(--surface-hairline)]'
                  : 'border-[var(--gold-accent)]'
              }`}
            >
              <UserAvatar user={story.author} size="lg" />
            </div>
            <span className="text-[11px] text-[var(--ink-primary)] max-w-[72px] truncate">
              {story.author.username}
            </span>
          </button>
        ))}
      </div>

      {/* Story Viewer */}
      {activeStory && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Story viewer"
        >
          <div
            className={`relative w-full max-w-sm min-h-[520px] flex flex-col justify-between p-6 border border-[var(--surface-hairline)] ${
              activeStory.tone === 'ivory'
                ? 'bg-[#F4F0E8] text-[#141312]'
                : activeStory.tone === 'champagne'
                  ? 'bg-[#C6A769] text-[#0B0B0D]'
                  : 'bg-[#0B0B0D] text-[#F4F0E8]'
            }`}
          >
            <div className="flex items-center justify-between gap-3 z-10">
              <div className="flex items-center gap-2.5">
                <UserAvatar user={activeStory.author} size="sm" />
                <div>
                  <p className="text-xs font-semibold">{activeStory.author.displayName}</p>
                  <p className="text-[10px] opacity-75">
                    {timeAgo(activeStory.createdAt)} · expires in 24h
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                aria-label="Close story"
                className="p-2 opacity-80 hover:opacity-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeStory.mediaUrl ? (
              activeStory.mediaType === 'VIDEO' ? (
                <video
                  src={activeStory.mediaUrl}
                  controls
                  autoPlay
                  className="my-4 w-full max-h-[360px] object-contain"
                />
              ) : (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || 'Story moment'}
                  referrerPolicy="no-referrer"
                  className="my-4 w-full max-h-[360px] object-cover border border-white/10"
                />
              )
            ) : (
              <p className="text-2xl font-semibold leading-snug tracking-tight my-auto py-8">
                {activeStory.caption}
              </p>
            )}

            <div className="space-y-1 z-10">
              {activeStory.mediaUrl && activeStory.caption && (
                <p className="text-sm leading-snug">{activeStory.caption}</p>
              )}
              <p className="text-[11px] font-mono opacity-70 tabular-nums">
                {activeStory.viewerCount} {activeStory.viewerCount === 1 ? 'view' : 'views'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Create Story Modal */}
      {creating && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share a 24-hour moment"
        >
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="w-full max-w-md border border-[var(--surface-hairline)] bg-[var(--surface-panel)] p-6 space-y-5 relative"
          >
            <button
              type="button"
              onClick={() => setCreating(false)}
              aria-label="Close"
              className="absolute top-4 right-4 p-2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-lg font-semibold text-[var(--ink-primary)]">Share a Moment</h2>
              <p className="text-xs text-[var(--ink-muted)]">Visible for 24 hours, then automatically expires.</p>
            </div>

            {previewUrl && (
              <img
                src={previewUrl}
                alt="Moment preview"
                className="w-full max-h-56 object-cover border border-[var(--surface-hairline)]"
              />
            )}

            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={3}
              maxLength={280}
              placeholder="Write a brief note for your circle…"
              className="w-full px-3 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
            />

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {(['obsidian', 'ivory', 'champagne'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`px-2.5 py-1 text-xs capitalize border cursor-pointer ${
                      tone === t
                        ? 'border-[var(--gold-accent)] text-[var(--ink-primary)]'
                        : 'border-[var(--surface-hairline)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <input
                ref={inputRef}
                type="file"
                accept="image/*,video/mp4,video/webm"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="text-xs text-[var(--gold-accent)] hover:underline cursor-pointer"
              >
                {file ? 'Change media' : 'Attach media'}
              </button>
            </div>

            {error && <p className="text-xs text-[#C76868]">{error}</p>}

            <button
              type="submit"
              disabled={submitting || (!caption.trim() && !file)}
              className="w-full py-2.5 text-sm font-medium bg-[var(--gold-accent)] text-[#0B0B0D] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Sharing…' : 'Share moment'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
