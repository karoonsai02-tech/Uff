import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { NotificationPrefs, UserSummary } from '../types';
import { AevoraLogo } from './AevoraLogo';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (user: UserSummary, prefs: NotificationPrefs) => void;
}

export function AuthModal({ initialMode = 'login', onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload =
        mode === 'login'
          ? await apiRequest<{ token: string; user: UserSummary; preferences: NotificationPrefs }>(
              '/auth/login',
              { method: 'POST', body: JSON.stringify({ identifier, password }) },
            )
          : await apiRequest<{ token: string; user: UserSummary; preferences: NotificationPrefs }>(
              '/auth/register',
              { method: 'POST', body: JSON.stringify({ email, username, displayName, password }) },
            );

      setAuthToken(payload.token);
      onAuthenticated(payload.user, payload.preferences);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Sign in to AEVORA' : 'Create AEVORA account'}
    >
      <div className="w-full max-w-md border border-[var(--surface-hairline)] bg-[var(--surface-panel)] p-7 space-y-6 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute top-4 right-4 p-2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <AevoraLogo className="w-6 h-6 text-[var(--ink-primary)]" accentColor="var(--gold-accent)" />
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
              {mode === 'login' ? 'Sign in to AEVORA' : 'Join AEVORA'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">Beyond Connection · Free &amp; ad-free</p>
          </div>
        </div>

        <div className="flex border-b border-[var(--surface-hairline)] text-sm">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`pb-2.5 pr-5 border-b-2 transition-colors cursor-pointer ${
              mode === 'login'
                ? 'border-[var(--gold-accent)] text-[var(--ink-primary)] font-medium'
                : 'border-transparent text-[var(--ink-muted)]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`pb-2.5 px-5 border-b-2 transition-colors cursor-pointer ${
              mode === 'register'
                ? 'border-[var(--gold-accent)] text-[var(--ink-primary)] font-medium'
                : 'border-transparent text-[var(--ink-muted)]'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === 'login' ? (
            <label className="block space-y-1.5 text-xs">
              <span className="text-[var(--ink-muted)]">Email or username</span>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
              />
            </label>
          ) : (
            <>
              <label className="block space-y-1.5 text-xs">
                <span className="text-[var(--ink-muted)]">Display name</span>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Maya Lin"
                  className="w-full px-3.5 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="text-[var(--ink-muted)]">Username</span>
                <input
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="mayalin"
                  className="w-full px-3.5 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="text-[var(--ink-muted)]">Email</span>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
                />
              </label>
            </>
          )}

          <label className="block space-y-1.5 text-xs">
            <span className="text-[var(--ink-muted)]">Password</span>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="Minimum 8 characters"
              className="w-full px-3.5 py-2.5 text-sm border border-[var(--surface-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
            />
          </label>

          {error && <p className="text-xs text-[#C76868]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-medium bg-[var(--gold-accent)] text-[#0B0B0D] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
          >
            {submitting
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>

          <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
            Passwords are salted and hashed with scrypt on the server. Session tokens stay in
            memory only—no ad tracking, no third-party data resale.
          </p>
        </form>
      </div>
    </div>
  );
}
