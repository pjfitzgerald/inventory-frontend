// Authentication: JWT storage and the /api/v1/auth endpoints.
//
// The JWT is kept in localStorage (Phase 1 decision — see the multi-user auth
// note); it is sent as a Bearer token by every API request (see api.ts).

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';
const TOKEN_KEY = 'inventory-auth-token';

export interface User {
  id: number;
  email: string;
  name?: string;
  email_verified: boolean;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

// Carries a user-facing message lifted from the API response.
export class AuthError extends Error {}

// POST JSON to an /auth endpoint, normalising failures into an AuthError whose
// message is safe to show in a form.
async function postAuth(path: string, body: Record<string, unknown>): Promise<any> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthError('Could not reach the server. Check your connection and try again.');
  }

  let data: any = {};
  try {
    data = await response.json();
  } catch {
    // Some responses (or failures) have no JSON body.
  }

  if (!response.ok) {
    const message =
      data.error ||
      (Array.isArray(data.errors) && data.errors.length ? data.errors.join(', ') : null) ||
      'Something went wrong. Please try again.';
    throw new AuthError(message);
  }

  return data;
}

// Log in; persists the returned JWT and resolves with the user.
export async function login(email: string, password: string): Promise<User> {
  const data = await postAuth('login', { email, password });
  setToken(data.token);
  return data.user;
}

// Result of a signup / request-password-reset call. The token is only ever
// present when the server is configured to surface it (non-prod or
// EXPOSE_AUTH_TOKENS=true), so the UI can render a click-through that
// bypasses email delivery on staging.
export interface SignupResult {
  message: string;
  verification_token?: string;
}

export interface PasswordResetRequestResult {
  message: string;
  reset_token?: string;
}

// Create an account. Login stays blocked until the emailed link is clicked.
export async function signup(
  email: string,
  password: string,
  name: string
): Promise<SignupResult> {
  const data = await postAuth('signup', { email, password, name });
  return { message: data.message, verification_token: data.verification_token };
}

// Request a password-reset email. The API returns the same message whether or
// not the address has an account, so this never reveals account existence.
export async function requestPasswordReset(
  email: string
): Promise<PasswordResetRequestResult> {
  const data = await postAuth('request_password_reset', { email });
  return { message: data.message, reset_token: data.reset_token };
}

// Resolve the user for the stored token, used on startup to restore a session.
// Throws if there is no token or the token is no longer valid.
export async function fetchCurrentUser(): Promise<User> {
  const token = getToken();
  if (!token) throw new AuthError('Not authenticated');

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new AuthError('Could not reach the server.');
  }

  if (!response.ok) throw new AuthError('Session expired');
  const data = await response.json();
  return data.user;
}

// Log out. Auth is stateless, so this just discards the local token; the
// server call is best-effort and its outcome does not matter.
export async function logout(): Promise<void> {
  const token = getToken();
  clearToken();
  if (!token) return;
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Nothing to clean up server-side — ignore.
  }
}
