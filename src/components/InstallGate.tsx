import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, Share, MoreVertical } from 'lucide-react';
import { promptInstall, useInstallApp } from '../lib/installPrompt';
import { MangoLogo } from './MangoLogo';

// Full-screen install screen for phones using Mango in a mobile browser.
// The native iPhone/Android apps and an installed web app never see it.
// "Continue in browser" hides it for 7 days, so people from a shared link
// can still look around first.
const SKIP_KEY = 'mango.installGate.skippedAt';
const SKIP_DAYS = 7;

interface InstallGateProps {
  strings: {
    title: string;
    intro: string;
    iosSteps: string[];
    iosNote: string;
    androidSteps: string[];
    buttonLong: string;
  };
  language: 'en' | 'es';
}

function isPhone(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse && Math.min(window.screen.width, window.screen.height) < 820;
}

function skippedRecently(): boolean {
  try {
    const at = Number(window.localStorage.getItem(SKIP_KEY) || 0);
    return at > 0 && Date.now() - at < SKIP_DAYS * 86400000;
  } catch {
    return false;
  }
}

export function InstallGate({ strings, language }: InstallGateProps) {
  const { mode } = useInstallApp();
  const [hidden, setHidden] = useState(() => skippedRecently());

  if (Capacitor.isNativePlatform() || hidden || !isPhone()) return null;
  if (mode !== 'ios' && mode !== 'android' && mode !== 'prompt') return null;

  const skip = () => {
    try {
      window.localStorage.setItem(SKIP_KEY, String(Date.now()));
    } catch {
      /* storage unavailable */
    }
    setHidden(true);
  };

  const steps = mode === 'ios' ? strings.iosSteps : strings.androidSteps;

  return (
    <div className="fixed inset-0 z-[300] bg-white dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center" role="dialog" aria-modal="true" aria-labelledby="install-gate-title" style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))', paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-center"><MangoLogo size={72} /></div>
        <div className="space-y-2">
          <h1 id="install-gate-title" className="text-2xl font-black text-gray-900 dark:text-white">{strings.title}</h1>
          <p className="text-sm text-gray-600 dark:text-slate-300">{strings.intro}</p>
        </div>

        {mode === 'prompt' ? (
          <button onClick={() => promptInstall()} className="w-full min-h-[52px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2">
            <Download size={20} /> {strings.buttonLong}
          </button>
        ) : (
          <ol className="text-left space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 items-start p-3 rounded-2xl bg-gray-50 dark:bg-slate-900">
                <span className="w-7 h-7 shrink-0 rounded-full bg-emerald-600 text-white text-sm font-bold flex items-center justify-center">{i + 1}</span>
                <span className="text-sm text-gray-800 dark:text-slate-200 pt-0.5">
                  {s}
                  {i === 0 && (mode === 'ios' ? <Share size={14} className="inline ml-1 -mt-0.5" /> : <MoreVertical size={14} className="inline ml-1 -mt-0.5" />)}
                </span>
              </li>
            ))}
            {mode === 'ios' && <p className="text-xs text-gray-500 dark:text-slate-400">{strings.iosNote}</p>}
          </ol>
        )}

        <button onClick={skip} className="text-sm font-semibold text-gray-500 dark:text-slate-400 underline underline-offset-4 min-h-[44px]">
          {language === 'es' ? 'Seguir en el navegador' : 'Continue in browser'}
        </button>
      </div>
    </div>
  );
}
