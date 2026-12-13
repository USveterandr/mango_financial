import { Capacitor } from '@capacitor/core';
import type { SupabaseClient } from '@supabase/supabase-js';

// Inside the iPhone/Android app the page runs at https://localhost (or
// capacitor://localhost on iOS), which Google and Apple can't send a sign-in
// back to. So the native app opens sign-in in the system browser and asks
// Supabase to return to this custom URL scheme, which reopens the app.
// The scheme must be listed in Supabase → Authentication → URL Configuration
// → Redirect URLs, and is registered in ios/App/App/Info.plist and
// android/app/src/main/AndroidManifest.xml.
export const NATIVE_AUTH_REDIRECT = 'com.mangofinance.app://auth-callback';

// Where links in emails (password reset) should land. An email can be opened
// on any device, so it always goes to the website, never the app scheme.
export const WEB_ORIGIN = (import.meta.env.VITE_API_BASE_URL || 'https://mango.isaac-trinidad.work').replace(/\/+$/, '');

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export function isIOSApp(): boolean {
  return Capacitor.getPlatform() === 'ios';
}

export function isAndroidApp(): boolean {
  return Capacitor.getPlatform() === 'android';
}

/** Address for links sent by email: the site on native, this page on the web. */
export function emailRedirectUrl(): string {
  return isNativeApp() ? `${WEB_ORIGIN}/` : `${window.location.origin}/`;
}

/**
 * Runs an OAuth sign-in (Google or Apple) in the system browser and resolves
 * once the app has been reopened and the code swapped for a session.
 */
export async function nativeOAuthSignIn(
  supabase: SupabaseClient,
  provider: 'google' | 'apple',
  queryParams?: Record<string, string>,
): Promise<void> {
  const [{ Browser }, { App }] = await Promise.all([
    import('@capacitor/browser'),
    import('@capacitor/app'),
  ]);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: NATIVE_AUTH_REDIRECT, skipBrowserRedirect: true, queryParams },
  });
  if (error) throw error;
  if (!data?.url) throw new Error('Sign-in could not start. Please try again.');

  await new Promise<void>((resolve, reject) => {
    let done = false;
    const handles: Array<{ remove: () => Promise<void> }> = [];
    const cleanup = () => handles.forEach((h) => { h.remove().catch(() => undefined); });

    const finish = (err?: Error) => {
      if (done) return;
      done = true;
      cleanup();
      if (err) reject(err); else resolve();
    };

    App.addListener('appUrlOpen', async ({ url }) => {
      if (!url.startsWith(NATIVE_AUTH_REDIRECT)) return;
      Browser.close().catch(() => undefined);
      const parsed = new URL(url);
      const params = new URLSearchParams(parsed.search || parsed.hash.replace(/^#/, ''));
      const code = params.get('code');
      const errDesc = params.get('error_description') || params.get('error');
      if (errDesc) return finish(new Error("Sign-in didn't finish. Please try again."));
      if (!code) return finish(new Error("Sign-in didn't finish. Please try again."));
      const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
      finish(exErr ? new Error("Sign-in didn't finish. Please try again.") : undefined);
    }).then((h) => handles.push(h));

    // User closed the browser sheet without signing in (iOS reports this).
    Browser.addListener('browserFinished', () => {
      window.setTimeout(() => finish(new Error('Sign-in was cancelled.')), 800);
    }).then((h) => handles.push(h));

    Browser.open({ url: data.url, presentationStyle: 'popover' }).catch((e) => finish(e));
  });
}
