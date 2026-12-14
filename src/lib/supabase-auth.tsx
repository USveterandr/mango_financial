import React from 'react';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { emailRedirectUrl, isNativeApp, nativeOAuthSignIn } from './native-auth';

// Mango's own Supabase project. Set both in .env (local) or your host's
// environment settings. See docs/BACKEND_SETUP.md.
const supabaseUrl: string = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey: string = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
if (!isSupabaseConfigured) {
  console.error('Mango: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are not set, so sign-in and saving are off. See docs/BACKEND_SETUP.md.');
}

// createClient needs a URL, so an unconfigured app gets a placeholder that never answers.
export const supabase: SupabaseClient = createClient(supabaseUrl || 'https://supabase-not-configured.invalid', supabaseAnonKey || 'not-configured', {
  auth: {
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isCallback: boolean;
  /** A sign-in that came back with an error and left the user signed out. */
  authError: string | null;
  clearAuthError: () => void;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  /** Sign in with Apple. Required by the App Store wherever Google sign-in is offered. */
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Emails a link that lets the user choose a new password. */
  sendPasswordReset: (email: string) => Promise<void>;
  /** True after the user opened that link, until they set the new password. */
  isPasswordRecovery: boolean;
  updatePassword: (password: string) => Promise<void>;
}

const AuthContext = React.createContext<AuthContextType | null>(null);

// Parameters Supabase adds to the address when a sign-in returns, in the
// query (PKCE) or after the # (implicit flow).
const AUTH_URL_KEYS = [
  'code', 'error', 'error_code', 'error_description',
  'access_token', 'refresh_token', 'expires_in', 'expires_at',
  'token_type', 'provider_token', 'provider_refresh_token', 'type',
];

function authParams(): { search: URLSearchParams; hash: URLSearchParams } {
  return {
    search: new URLSearchParams(window.location.search),
    hash: new URLSearchParams(window.location.hash.replace(/^#/, '')),
  };
}

function hasAuthParamsInUrl(): boolean {
  const { search, hash } = authParams();
  return AUTH_URL_KEYS.some((k) => search.has(k) || hash.has(k));
}

function authErrorCodeInUrl(): string | null {
  const { search, hash } = authParams();
  return search.get('error_code') || hash.get('error_code') || search.get('error') || hash.get('error');
}

// Removes the sign-in parameters and keeps anything else, like ?checkout=success.
function removeAuthParamsFromUrl() {
  const { search, hash } = authParams();
  AUTH_URL_KEYS.forEach((k) => {
    search.delete(k);
    hash.delete(k);
  });
  const query = search.toString();
  const fragment = hash.toString();
  window.history.replaceState(
    window.history.state,
    document.title,
    window.location.pathname + (query ? `?${query}` : '') + (fragment ? `#${fragment}` : ''),
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isCallback, setIsCallback] = React.useState(false);
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = React.useState(false);

  React.useEffect(() => {
    const hasAuthParams = hasAuthParamsInUrl();
    const errorCode = authErrorCodeInUrl();

    if (hasAuthParams) {
      setIsCallback(true);
    }

    // Runs once Supabase has read the address (and swapped any ?code= for a session).
    const finishCallback = (signedIn: boolean) => {
      if (!hasAuthParams) return;
      setIsCallback(false);
      // An old or reused Google sign-in page (back button, restored tab) comes back
      // with an error such as bad_oauth_state. If the user is still signed in it
      // changes nothing, so only mention it when they ended up signed out.
      if (errorCode && !signedIn) {
        console.warn('Mango: sign-in returned', errorCode);
        setAuthError("Sign-in didn't finish. Please try again.");
      }
      removeAuthParamsFromUrl();
    };

    let settled = false;
    const authTimeout = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setIsLoading(false);
        finishCallback(false);
      }
    }, 3500);

    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(authTimeout);
        setUser(session?.user ?? null);
        setIsLoading(false);
        finishCallback(Boolean(session));
      })
      .catch((error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(authTimeout);
        console.error('Failed to get session:', error);
        setUser(null);
        setIsLoading(false);
        finishCallback(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setIsLoading(false);
      if (event === 'SIGNED_IN') setAuthError(null);
      if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
      if (event === 'SIGNED_OUT') setIsPasswordRecovery(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const clearAuthError = React.useCallback(() => setAuthError(null), []);

  const ensureConfigured = () => {
    if (!isSupabaseConfigured) {
      throw new Error('Sign-in is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env (or your host build variables) and rebuild.');
    }
  };

  const signUp = async (email: string, password: string) => {
    ensureConfigured();
    const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: emailRedirectUrl() } });
    if (error) throw error;
  };

  const signIn = async (email: string, password: string) => {
    ensureConfigured();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signInWithGoogle = async () => {
    ensureConfigured();
    if (isNativeApp()) {
      await nativeOAuthSignIn(supabase, 'google', { access_type: 'offline', prompt: 'consent' });
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      }
    });
    if (error) throw error;
  };

  const signInWithApple = async () => {
    ensureConfigured();
    if (isNativeApp()) {
      await nativeOAuthSignIn(supabase, 'apple');
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) throw error;
  };

  const sendPasswordReset = async (email: string) => {
    ensureConfigured();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: emailRedirectUrl(),
    });
    if (error) throw error;
  };

  const updatePassword = async (password: string) => {
    ensureConfigured();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setIsPasswordRecovery(false);
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, isCallback, authError, clearAuthError, signUp, signIn, signInWithGoogle, signInWithApple, signOut, sendPasswordReset, isPasswordRecovery, updatePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
