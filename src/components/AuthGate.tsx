import { useState, useEffect, useCallback } from 'react';
import App from '../App';
import { AuthScreen } from './AuthScreen';
import { LandingPage } from './LandingPage';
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
  // What an unauthenticated visitor sees: the landing page first, then one of
  // the two auth forms once they pick a CTA. Signed-out is now a front door
  // rather than a bare login box.
  const [authForm, setAuthForm] = useState<'login' | 'signup' | null>(null);
  // The landing page is outside App, which is what normally applies the theme,
  // so it reads the stored preference itself.
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('inventory-dark-mode') === 'true'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // A 401 on any API call means the token is no longer good.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearToken();
      setUser(null);
      // An expired session wants the login box, not the sales pitch. The
      // landing page is for people arriving without a session at all; its
      // "Back" link is still there if they want to read it.
      setAuthForm('login');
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
    setAuthForm('login');
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-400 dark:bg-sepia-950 dark:text-sepia-500">
        Loading…
      </div>
    );
  }

  if (!user) {
    if (!authForm) {
      return (
        <LandingPage
          darkMode={darkMode}
          onToggleTheme={() => {
            const next = !darkMode;
            setDarkMode(next);
            localStorage.setItem('inventory-dark-mode', String(next));
          }}
          onLogin={() => setAuthForm('login')}
          onSignup={() => setAuthForm('signup')}
        />
      );
    }
    return (
      <AuthScreen
        onAuthenticated={setUser}
        initialMode={authForm}
        onBack={() => setAuthForm(null)}
      />
    );
  }

  return <App user={user} onLogout={handleLogout} />;
}
