// Lets people install Mango as an app on their phone, tablet or computer.
//
// Chrome, Edge and Samsung Internet fire `beforeinstallprompt` once the app can
// be installed; we keep that event so a button can open the browser's own
// install dialog later. Safari on iPhone and iPad has no such event, so there
// we show the Share > Add to Home Screen steps instead.
//
// This module is imported from main.tsx before React renders, because the
// event can fire before any component has mounted.

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallMode =
  | 'installed' // already running as an installed app: show nothing
  | 'prompt' // the browser's own install dialog is available
  | 'ios' // iPhone / iPad: Share > Add to Home Screen
  | 'android' // Android browser without the dialog: use the browser menu
  | 'mac-safari' // Safari on a Mac: File > Add to Dock
  | 'desktop' // Chrome / Edge on a computer without the dialog: address bar or menu
  | 'unsupported'; // e.g. Firefox on a computer: can't install, show nothing

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let justInstalled = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keep the event so our own button can open the dialog when people ask.
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    justInstalled = true;
    notify();
  });
}

export function isRunningInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = (q: string) => window.matchMedia?.(q).matches ?? false;
  return (
    mq('(display-mode: standalone)') ||
    mq('(display-mode: fullscreen)') ||
    mq('(display-mode: minimal-ui)') ||
    mq('(display-mode: window-controls-overlay)') ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function detectMode(): InstallMode {
  if (typeof window === 'undefined') return 'unsupported';
  if (justInstalled || isRunningInstalled()) return 'installed';
  if (deferredPrompt) return 'prompt';

  const ua = navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS reports itself as a Mac; touch support gives it away.
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';

  const isFirefox = /Firefox\//.test(ua);
  if (isFirefox) return 'unsupported';

  const isOtherEngine = /Chrome|Chromium|CriOS|Edg\/|OPR\//.test(ua);
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !isOtherEngine) return 'mac-safari';
  if (isOtherEngine) return 'desktop';
  return 'unsupported';
}

/** Opens the browser's install dialog. Resolves true when the person accepted. */
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt;
  if (!event) return false;
  // The event can only be used once.
  deferredPrompt = null;
  notify();
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === 'accepted') {
    justInstalled = true;
    notify();
  }
  return outcome === 'accepted';
}

export function useInstallApp() {
  const [mode, setMode] = useState<InstallMode>(() => detectMode());

  useEffect(() => {
    const update = () => setMode(detectMode());
    listeners.add(update);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    mq?.addEventListener?.('change', update);
    update();
    return () => {
      listeners.delete(update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  return { mode, canShow: mode !== 'installed' && mode !== 'unsupported' };
}
