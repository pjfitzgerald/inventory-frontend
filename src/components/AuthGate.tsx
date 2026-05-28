import { useState, useEffect, useCallback } from 'react';
import App from '../App';
import { AuthScreen } from './AuthScreen';
import {
  User,
  getToken,
  clearToken,
  fetchCurrentUser,
  logout as authLogout,
} from '../services/auth';
import { setUnauthorizedHandler } from '../services/api';

// Gates the app behind authentication: shows the auth screen until a session
// exists, the main App once it does. On startup it revives a session from a
// stored token; an expired token (here or mid-session) drops back to login.
export function AuthGate() {
  const [user, setUser] = useState<User | null>(null);
  // True until the stored token has been checked — avoids flashing the login
  // screen for an already-authenticated user.
  const [checking, setChecking] = useState(true);

  // A 401 on any API call means the token is no longer good.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearToken();
      setUser(null);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!getToken()) {
        setChecking(false);
        return;
      }
      try {
        const restored = await fetchCurrentUser();
        if (!cancelled) setUser(restored);
      } catch {
        clearToken();
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = useCallback(async () => {
    await authLogout();
    setUser(null);
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-400">
        Loading…
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={setUser} />;
  }

  return <App user={user} onLogout={handleLogout} />;
}
