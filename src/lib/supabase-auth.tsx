import React from 'react';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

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
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isCallback, setIsCallback] = React.useState(false);

  React.useEffect(() => {
    const hash = window.location.hash;
    const hasAuthParams = hash.includes('access_token=') || hash.includes('code=') || hash.includes('error=');
    
    if (hasAuthParams) {
      setIsCallback(true);
    }

    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        setUser(session?.user ?? null);
        setIsLoading(false);
        if (hasAuthParams) {
          setIsCallback(false);
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      })
      .catch((error) => {
        console.error('Failed to get session:', error);
        setUser(null);
        setIsLoading(false);
        if (hasAuthParams) {
          setIsCallback(false);
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setIsLoading(false);
      if (event === 'SIGNED_IN' && hasAuthParams) {
        setIsCallback(false);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signInWithGoogle = async () => {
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

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, isCallback, signUp, signIn, signInWithGoogle, signOut }}>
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
