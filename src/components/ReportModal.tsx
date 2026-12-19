import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';

interface ReportModalProps {
  targetType: 'USER' | 'POST' | 'COMMENT';
  targetId: string;
  onClose: () => void;
  onSubmitted: () => void;
}

const REASONS = [
  'Spam or misleading',
  'Harassment or bullying',
  'Impersonation',
  'Hate speech or threats',
  'Non-consensual or illegal content',
  'Other safety concern',
];

export function ReportModal({ targetType, targetId, onClose, onSubmitted }: ReportModalProps) {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report content"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-md border border-[var(--surface-hairline)] bg-[var(--surface-panel)] p-6 space-y-4 relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <div>
          <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
            Report {targetType.toLowerCase()}
          </h2>
          <p className="text-xs text-[var(--ink-muted)]">
            Reports go to the protected moderation queue for review.
          </p>
        </div>

        <label className="block space-y-1.5 text-xs">
          <span className="text-[var(--ink-muted)]">Reason</span>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
          >
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>

        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          rows={3}
          placeholder="Optional context for moderators…"
          className="w-full px-3 py-2 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
        />

        {error && <p className="text-xs text-[#C76868]">{error}</p>}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-[var(--ink-muted)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs font-medium bg-[var(--gold-accent)] text-[#0B0B0D] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting…' : 'Submit report'}
          </button>
        </div>
      </form>
    </div>
  );
}
