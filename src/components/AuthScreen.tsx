import { useState } from 'react';
import {
  AuthError,
  User,
  login,
  signup,
  requestPasswordReset,
} from '../services/auth';

type Mode = 'login' | 'signup' | 'forgot';

// Mirrors User::PASSWORD_MIN_LENGTH in the API. This is only a hint for the
// browser's own validation — the server enforces the real rules (length,
// common-password blocklist, no email fragments) and its errors are shown.
const PASSWORD_MIN_LENGTH = 10;

interface AuthScreenProps {
  // Called once a session is established (login only — signup and password
  // reset require clicking an emailed link before login is allowed).
  onAuthenticated: (user: User) => void;
  // Which form to open on. The landing page's two CTAs pick this.
  initialMode?: Mode;
  // Shown as a back link when the user arrived from the landing page.
  onBack?: () => void;
}

// Confirmation shown after a successful signup or password-reset request.
// If the server returned a token directly (non-prod / staging with no real
// email sender), surface a click-through so the flow is testable.
interface Notice {
  message: string;
  emailToken?: { kind: 'verify' | 'reset'; value: string };
}

const HEADINGS: Record<Mode, string> = {
  login: 'Log in to your account',
  signup: 'Create an account',
  forgot: 'Reset your password',
};

const inputClass =
  'w-full px-3 py-2 border border-gray-300 rounded-md text-gray-800 ' +
  'focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent';

const labelClass = 'block text-sm font-medium text-gray-700 mb-1';

export function AuthScreen({ onAuthenticated, initialMode = 'login', onBack }: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // When set, the request succeeded and the user must now act on an email —
  // shown instead of the form.
  const [notice, setNotice] = useState<Notice | null>(null);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        onAuthenticated(await login(email, password));
      } else if (mode === 'signup') {
        const result = await signup(email, password, name);
        setNotice({
          message: result.message,
          emailToken: result.verification_token
            ? { kind: 'verify', value: result.verification_token }
            : undefined,
        });
      } else {
        const result = await requestPasswordReset(email);
        setNotice({
          message: result.message,
          emailToken: result.reset_token
            ? { kind: 'reset', value: result.reset_token }
            : undefined,
        });
      }
    } catch (err) {
      setError(
        err instanceof AuthError
          ? err.message
          : 'Something went wrong. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-sm bg-white border border-gray-200 rounded-lg shadow-sm p-6 sm:p-8">
        <h1
          style={{ fontFamily: "'Pacifico', cursive" }}
          className="text-3xl text-accent text-center mb-1"
        >
          inventory
        </h1>
        <p className="text-sm text-gray-500 text-center mb-6">{HEADINGS[mode]}</p>

        {notice ? (
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 text-green-800 text-sm rounded-md p-3">
              {notice.message}
            </div>
            {notice.emailToken && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-md p-3 space-y-2">
                <p className="font-medium">
                  No email sender configured here — use this link directly:
                </p>
                <a
                  href={`/${notice.emailToken.kind === 'verify' ? 'verify_email' : 'reset_password'}?token=${encodeURIComponent(notice.emailToken.value)}`}
                  className="inline-block underline text-accent hover:text-accent-hover break-all"
                >
                  {notice.emailToken.kind === 'verify'
                    ? 'Verify email →'
                    : 'Open reset form →'}
                </a>
                <details className="pt-1">
                  <summary className="cursor-pointer text-amber-800 select-none">
                    Show raw token
                  </summary>
                  <pre className="mt-1 bg-amber-100 border border-amber-200 rounded p-2 overflow-x-auto text-[11px] whitespace-pre-wrap break-all">
                    {notice.emailToken.value}
                  </pre>
                </details>
              </div>
            )}
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full py-2 px-4 bg-accent hover:bg-accent-hover text-white font-medium rounded-md"
            >
              Back to log in
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md p-3">
                {error}
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className={labelClass}>
                  Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className={labelClass}>
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className={labelClass + ' mb-0'}>
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-accent hover:text-accent-hover hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'signup' ? PASSWORD_MIN_LENGTH : undefined}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                />
                {mode === 'signup' && (
                  <p className="text-xs text-gray-400 mt-1">
                    At least {PASSWORD_MIN_LENGTH} characters. Avoid common passwords
                    and anything based on your email address.
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 px-4 bg-accent hover:bg-accent-hover text-white font-medium rounded-md disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Log in'
                  : mode === 'signup'
                    ? 'Sign up'
                    : 'Send reset link'}
            </button>
          </form>
        )}

        {!notice && (
          <div className="mt-6 text-center text-sm text-gray-500">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="text-accent hover:text-accent-hover hover:underline"
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-accent hover:text-accent-hover hover:underline"
                >
                  Log in
                </button>
              </>
            )}
          </div>
        )}
        {onBack && (
          <button
            onClick={onBack}
            className="mt-6 w-full text-center text-sm text-gray-500 hover:text-gray-700"
          >
            &larr; Back
          </button>
        )}
      </div>
    </div>
  );
}
