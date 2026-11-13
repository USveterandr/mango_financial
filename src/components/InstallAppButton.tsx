import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, X, CheckCircle2 } from 'lucide-react';
import { promptInstall, useInstallApp, type InstallMode } from '../lib/installPrompt';

type InstallStrings = {
  button: string;
  buttonLong: string;
  title: string;
  intro: string;
  iosSteps: string[];
  iosNote: string;
  androidSteps: string[];
  macSafariSteps: string[];
  desktopSteps: string[];
  done: string;
  installed: string;
};

interface InstallAppButtonProps {
  /** The `install` block of the current language from translations.ts. */
  strings: InstallStrings;
  /** `compact` is the small pill for the header; `wide` is the full-width button on the sign-in screen. */
  variant?: 'compact' | 'wide';
}

function stepsFor(mode: InstallMode, s: InstallStrings): string[] {
  switch (mode) {
    case 'ios':
      return s.iosSteps;
    case 'android':
      return s.androidSteps;
    case 'mac-safari':
      return s.macSafariSteps;
    case 'desktop':
      return s.desktopSteps;
    default:
      return [];
  }
}

export function InstallAppButton({ strings, variant = 'compact' }: InstallAppButtonProps) {
  const { mode, canShow } = useInstallApp();
  const [showSteps, setShowSteps] = useState(false);
  const [stepsMode, setStepsMode] = useState<InstallMode>(mode);

  if (!canShow && !showSteps) return null;

  const handleClick = async () => {
    if (mode === 'prompt') {
      // Opens the browser's own install dialog. If the person dismisses it, the
      // browser won't offer it again on this page, so the next tap shows the
      // browser-menu steps instead.
      await promptInstall();
      return;
    }
    setStepsMode(mode);
    setShowSteps(true);
  };

  const steps = stepsFor(stepsMode, strings);

  return (
    <>
      {canShow &&
        (variant === 'compact' ? (
          <button
            type="button"
            onClick={handleClick}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
            aria-label={strings.title}
            title={strings.title}
          >
            <Download size={14} />
            <span>{strings.button}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleClick}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-emerald-600 text-emerald-700 font-medium bg-white hover:bg-emerald-50 transition-colors"
          >
            <Download size={18} />
            <span>{strings.buttonLong}</span>
          </button>
        ))}

      {/* Rendered into <body>: the header's blur effect would otherwise trap this
          full-screen sheet inside the 64px header bar. */}
      {showSteps && createPortal(
        <div
          className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center bg-black/50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-mango-title"
          onClick={() => setShowSteps(false)}
        >
          <div
            className="w-full max-w-sm max-h-full overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 shadow-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <img src="/icon-192.png" alt="" className="w-10 h-10 rounded-xl" />
                <h2 id="install-mango-title" className="text-lg font-bold">
                  {strings.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSteps(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-slate-800"
                aria-label={strings.done}
              >
                <X size={18} />
              </button>
            </div>

            {mode === 'installed' ? (
              <p className="flex items-start gap-2 text-sm text-gray-600 dark:text-slate-300">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                {strings.installed}
              </p>
            ) : (
              <>
                <p className="text-sm text-gray-600 dark:text-slate-300 mb-4">{strings.intro}</p>
                <ol className="space-y-3">
                  {steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span className="w-6 h-6 shrink-0 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 flex items-center justify-center text-xs font-bold">
                        {i + 1}
                      </span>
                      <span className="pt-0.5">
                        {step}
                        {stepsMode === 'ios' && i === 0 && (
                          <Share size={14} className="inline-block ml-1 -mt-0.5 text-sky-600" aria-hidden="true" />
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
                {stepsMode === 'ios' && (
                  <p className="mt-4 text-xs text-gray-500 dark:text-slate-400">{strings.iosNote}</p>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setShowSteps(false)}
              className="mt-5 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors"
            >
              {strings.done}
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
