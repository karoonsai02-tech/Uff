import { ImagePlus, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { apiRequest, fileToDataUrl } from '../lib/api';
import type { PostItem } from '../types';

interface CreatePostModalProps {
  onClose: () => void;
  onCreated: (post: PostItem) => void;
}

export function CreatePostModal({ onClose, onCreated }: CreatePostModalProps) {
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'FOLLOWERS_ONLY'>('PUBLIC');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pickFile = (selected: File | undefined) => {
    if (!selected) return;
    if (selected.size > 10 * 1024 * 1024) {
      setError('Please select a file smaller than 10 MB.');
      return;
    }
    setError(null);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleSubmit = async (e: FormEvent) => {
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
      const res = await apiRequest<{ post: PostItem }>('/posts', {
        method: 'POST',
        body: JSON.stringify({ caption, visibility, mediaId }),
      });
      onCreated(res.post);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create new post"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-lg border border-[var(--surface-hairline)] bg-[var(--surface-panel)] p-6 space-y-5 relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close composer"
          className="absolute top-4 right-4 p-2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <h2 className="text-lg font-semibold text-[var(--ink-primary)]">Create Post</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            Share a photo, video (MP4/WebM), or written note. Max 10 MB.
          </p>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />

        {previewUrl ? (
          <div className="relative border border-[var(--surface-hairline)] bg-black">
            {file?.type.startsWith('video/') ? (
              <video src={previewUrl} controls className="w-full max-h-64" />
            ) : (
              <img src={previewUrl} alt="Upload preview" className="w-full max-h-64 object-cover" />
            )}
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPreviewUrl(null);
              }}
              aria-label="Remove attachment"
              className="absolute top-2 right-2 p-1.5 bg-black/70 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full py-8 border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-canvas)] flex flex-col items-center gap-2 text-[var(--ink-muted)] hover:border-[var(--gold-accent)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            <ImagePlus className="w-5 h-5" />
            <span className="text-xs">Attach photo or video</span>
          </button>
        )}

        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={4}
          maxLength={2200}
          placeholder="Write your caption or use #hashtags…"
          className="w-full px-3.5 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
        />

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--ink-muted)]">Audience</span>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'PUBLIC' | 'FOLLOWERS_ONLY')}
              className="px-2.5 py-1.5 border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
            >
              <option value="PUBLIC">Public</option>
              <option value="FOLLOWERS_ONLY">Followers only</option>
            </select>
          </div>
          <span className="text-[11px] font-mono text-[var(--ink-muted)] tabular-nums">
            {caption.length}/2200
          </span>
        </div>

        {error && <p className="text-xs text-[#C76868]">{error}</p>}

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || (!caption.trim() && !file)}
            className="px-5 py-2 text-xs font-medium bg-[var(--gold-accent)] text-[#0B0B0D] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Publishing…' : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
}
