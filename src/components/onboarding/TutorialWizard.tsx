import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, ChevronRight, ChevronLeft, Check, Sparkles, ArrowRight,
  MousePointer, Hand, Zap, PartyPopper
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { tutorialSteps } from '../help/featureData';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface TutorialWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  userProgress?: {
    completedSteps: number[];
    currentStep: number;
  };
}

export function TutorialWizard({ isOpen, onClose, onComplete, userProgress }: TutorialWizardProps) {
  const [currentStep, setCurrentStep] = useState(userProgress?.currentStep || 0);
  const [completedSteps, setCompletedSteps] = useState<number[]>(userProgress?.completedSteps || []);
  const [isHighlightMode, setIsHighlightMode] = useState(false);

  const step = tutorialSteps[currentStep];
  const totalSteps = tutorialSteps.length;
  const progress = ((currentStep + 1) / totalSteps) * 100;

  useEffect(() => {
    if (isOpen && step?.target) {
      setIsHighlightMode(true);
      highlightElement(step.target, step.highlight || []);
    } else {
      setIsHighlightMode(false);
      clearHighlights();
    }

    return () => {
      clearHighlights();
    };
  }, [currentStep, isOpen]);

  const highlightElement = (selector: string, additionalSelectors: string[] = []) => {
    clearHighlights();
    
    const elements = document.querySelectorAll(selector);
    elements.forEach((el, index) => {
      (el as HTMLElement).style.position = 'relative';
      (el as HTMLElement).style.zIndex = '9999';
      
      if (index === 0) {
        const overlay = document.createElement('div');
        overlay.className = 'tutorial-highlight-overlay';
        overlay.style.cssText = `
          position: absolute;
          top: -4px;
          left: -4px;
          right: -4px;
          bottom: -4px;
          border: 3px solid #10b981;
          border-radius: 12px;
          box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.2);
          pointer-events: none;
          animation: tutorial-pulse 2s infinite;
        `;
        el.appendChild(overlay);
      }
    });

    additionalSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        (el as HTMLElement).style.position = 'relative';
        (el as HTMLElement).style.zIndex = '9999';
      });
    });
  };

  const clearHighlights = () => {
    document.querySelectorAll('.tutorial-highlight-overlay').forEach(el => el.remove());
    document.querySelectorAll('[style*="z-index: 9999"]').forEach(el => {
      (el as HTMLElement).style.position = '';
      (el as HTMLElement).style.zIndex = '';
    });
  };

  const handleNext = () => {
    if (!completedSteps.includes(currentStep)) {
      setCompletedSteps(prev => [...prev, currentStep]);
    }

    if (currentStep < totalSteps - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleComplete = () => {
    if (!completedSteps.includes(currentStep)) {
      setCompletedSteps(prev => [...prev, currentStep]);
    }
    clearHighlights();
    onComplete();
    onClose();
  };

  const handleSkip = () => {
    clearHighlights();
    onClose();
  };

  if (!isOpen || !step) return null;

  return (
    <>
      <style>{`
        @keyframes tutorial-pulse {
          0%, 100% { box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.2); }
          50% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0.1); }
        }
      `}</style>
      
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-lg"
        >
          <div className="bg-white rounded-2xl shadow-2xl overflow-hidden mx-4">
            <div className="h-1 bg-gray-100">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500"
                transition={{ duration: 0.3 }}
              />
            </div>

            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shrink-0">
                  {step.id === 1 || step.id === totalSteps ? (
                    <Sparkles size={24} className="text-white" />
                  ) : step.action === 'click' ? (
                    <MousePointer size={24} className="text-white" />
                  ) : step.action === 'interact' ? (
                    <Zap size={24} className="text-white" />
                  ) : step.action === 'submit' ? (
                    <Hand size={24} className="text-white" />
                  ) : (
                    <Check size={24} className="text-white" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-emerald-600">
                      Step {currentStep + 1} of {totalSteps}
                    </span>
                    {step.optional && (
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs rounded-full">
                        Optional
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-2">{step.title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{step.description}</p>
                </div>

                <button
                  onClick={handleSkip}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors shrink-0"
                >
                  <X size={20} />
                </button>
              </div>

              {step.target && (
                <div className="mt-4 p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <p className="text-sm text-emerald-800">
                    <span className="font-semibold">Look for:</span> Click on the highlighted element in the app.
                  </p>
                </div>
              )}

              {step.action === 'acknowledge' && (
                <div className="mt-4 p-4 bg-blue-50 rounded-xl border border-blue-200">
                  <p className="text-sm text-blue-800">
                    Take a moment to explore this feature, then click Next to continue.
                  </p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-1">
                {tutorialSteps.map((_, index) => (
                  <div
                    key={index}
                    className={cn(
                      "w-2 h-2 rounded-full transition-colors",
                      index === currentStep ? "bg-emerald-500 w-4" :
                      completedSteps.includes(index) ? "bg-emerald-300" : "bg-gray-300"
                    )}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                {currentStep > 0 && (
                  <button
                    onClick={handlePrevious}
                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl font-semibold text-sm transition-colors flex items-center gap-1"
                  >
                    <ChevronLeft size={18} />
                    Back
                  </button>
                )}
                
                <button
                  onClick={currentStep === totalSteps - 1 ? handleComplete : handleNext}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm transition-all hover:shadow-lg flex items-center gap-1"
                >
                  {currentStep === totalSteps - 1 ? (
                    <>
                      <PartyPopper size={18} />
                      Finish
                    </>
                  ) : (
                    <>
                      {step.action === 'click' || step.action === 'interact' ? 'Got it' : 'Next'}
                      <ChevronRight size={18} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
