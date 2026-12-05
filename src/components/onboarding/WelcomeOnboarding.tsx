import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, ChevronRight, ChevronLeft, Check, Sparkles, ArrowRight,
  Palette, Briefcase, Leaf, Cpu, Stethoscope, PiggyBank, TrendingUp,
  Globe, Target, Crown
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { TAGLINES, type Tagline } from '../../config/marketing';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface WelcomeOnboardingProps {
  isOpen: boolean;
  onComplete: (data: OnboardingData) => void;
  onSkip: () => void;
}

export interface OnboardingData {
  profession: string;
  currency: string;
  firstName: string;
  financialGoal: string;
}

const PROFESSIONS = [
  { id: 'creative', label: 'Creative / Designer', icon: Palette, color: 'from-violet-500 to-purple-600', description: 'Software subscriptions, studio gear & irregular freelance income' },
  { id: 'corporate', label: 'Corporate / Finance', icon: Briefcase, color: 'from-blue-500 to-blue-600', description: 'Client dining, executive travel & long-term wealth pacing' },
  { id: 'eco', label: 'Eco-Friendly / Sustainability', icon: Leaf, color: 'from-emerald-500 to-teal-500', description: 'Conscious groceries, clean transit & mindful home energy' },
  { id: 'tech', label: 'Tech / Developer', icon: Cpu, color: 'from-cyan-500 to-sky-600', description: 'Cloud & AI tools, hardware upgrades & high-rate saving' },
  { id: 'medical', label: 'Medical / Healthcare', icon: Stethoscope, color: 'from-rose-500 to-pink-600', description: 'CME & licensing, supplies & quarterly tax reserves' },
];

// The ten most traded currencies plus the Dominican peso; more are in
// Currency & region once inside the app.
const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen' },
  { code: 'GBP', symbol: '£', label: 'British Pound' },
  { code: 'CNY', symbol: '¥', label: 'Chinese Yuan' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar' },
  { code: 'CHF', symbol: 'Fr', label: 'Swiss Franc' },
  { code: 'HKD', symbol: 'HK$', label: 'Hong Kong Dollar' },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar' },
  { code: 'DOP', symbol: 'RD$', label: 'Dominican Peso' },
];

const FINANCIAL_GOALS = [
  { id: 'debt', label: 'Pay Off Debt', icon: PiggyBank, description: 'Focus on eliminating debt faster' },
  { id: 'save', label: 'Build Savings', icon: Target, description: 'Emergency fund and wealth building' },
  { id: 'invest', label: 'Start Investing', icon: TrendingUp, description: 'Grow wealth through investments' },
  { id: 'budget', label: 'Master Budgeting', icon: Globe, description: 'Track spending and save more' },
  { id: 'retire', label: 'Retire Early', icon: Crown, description: 'Work towards financial independence' },
];

export function WelcomeOnboarding({ isOpen, onComplete, onSkip }: WelcomeOnboardingProps) {
  const [step, setStep] = useState(0);
  const [data, setData] = useState<OnboardingData>({
    profession: '',
    currency: 'USD',
    firstName: '',
    financialGoal: '',
  });
  const [taglineIndex, setTaglineIndex] = useState(0);

  const totalSteps = 4;
  const currentTagline = TAGLINES[taglineIndex];

  useEffect(() => {
    if (isOpen) {
      setStep(0);
      setData({ profession: '', currency: 'USD', firstName: '', financialGoal: '' });
      setTaglineIndex(Math.floor(Math.random() * TAGLINES.length));
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      setTaglineIndex((prev) => (prev + 1) % TAGLINES.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [isOpen]);

  const handleNext = () => {
    if (step < totalSteps - 1) {
      setStep(step + 1);
    } else {
      onComplete(data);
    }
  };

  const handleBack = () => {
    if (step > 0) {
      setStep(step - 1);
    }
  };

  const canProceed = () => {
    switch (step) {
      case 0: return data.firstName.trim().length > 0;
      case 1: return data.profession !== '';
      case 2: return data.currency !== '';
      case 3: return data.financialGoal !== '';
      default: return true;
    }
  };

  const progress = ((step + 1) / totalSteps) * 100;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900"
      >
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/4 -left-32 w-96 h-96 bg-gradient-to-br from-emerald-500/20 to-transparent rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-gradient-to-br from-violet-500/20 to-transparent rounded-full blur-3xl" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          className="relative z-10 w-full max-w-lg mx-4"
        >
          <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
            <div className="h-1.5 bg-gray-100">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                className="h-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-500"
                transition={{ duration: 0.3 }}
              />
            </div>

            <div className="p-8">
              <AnimatePresence mode="wait">
                {step === 0 && (
                  <motion.div
                    key="step0"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <div className="text-center">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
                        <Sparkles size={32} className="text-white" />
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900">Welcome to Mango!</h2>
                      <p className="text-gray-500 mt-2">Let's personalize your experience</p>

                      <div className="mt-4 h-14 flex items-center justify-center overflow-hidden">
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={currentTagline.id}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            transition={{ duration: 0.4 }}
                            className="text-center"
                          >
                            <p className="text-lg font-bold">
                              <span className="text-rose-500">{currentTagline.stop}</span>{' '}
                              <span className="text-emerald-600">{currentTagline.start}</span>
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">{currentTagline.feature}</p>
                          </motion.div>
                        </AnimatePresence>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        What's your name?
                      </label>
                      <input
                        type="text"
                        value={data.firstName}
                        onChange={(e) => setData({ ...data, firstName: e.target.value })}
                        placeholder="Enter your first name"
                        className="w-full px-4 py-4 rounded-xl border-2 border-gray-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 outline-none text-lg transition-all"
                        autoFocus
                      />
                    </div>

                    <p className="text-sm text-gray-400 text-center">
                      Step {step + 1} of {totalSteps}
                    </p>
                  </motion.div>
                )}

                {step === 1 && (
                  <motion.div
                    key="step1"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <div className="text-center">
                      <h2 className="text-2xl font-bold text-gray-900">Select Your Role</h2>
                      <p className="text-gray-500 mt-2">This helps us customize your dashboard</p>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {PROFESSIONS.map((prof) => {
                        const Icon = prof.icon;
                        const isSelected = data.profession === prof.id;
                        return (
                          <button
                            key={prof.id}
                            onClick={() => setData({ ...data, profession: prof.id })}
                            className={cn(
                              "p-4 rounded-xl border-2 text-left transition-all flex items-center gap-4",
                              isSelected 
                                ? `border-emerald-500 bg-emerald-50 ${prof.color.replace('from-', 'bg-').replace(' to-', '/').split(' ')[0].replace('from-', 'bg-')}/10` 
                                : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                            )}
                          >
                            <div className={cn(
                              "w-12 h-12 rounded-xl flex items-center justify-center",
                              isSelected ? `bg-gradient-to-br ${prof.color} text-white` : "bg-gray-100 text-gray-600"
                            )}>
                              <Icon size={24} />
                            </div>
                            <div className="flex-1">
                              <p className={cn(
                                "font-semibold",
                                isSelected ? "text-gray-900" : "text-gray-700"
                              )}>
                                {prof.label}
                              </p>
                              <p className="text-sm text-gray-500">{prof.description}</p>
                            </div>
                            {isSelected && (
                              <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
                                <Check size={16} className="text-white" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-sm text-gray-400 text-center">
                      Step {step + 1} of {totalSteps}
                    </p>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="step2"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <div className="text-center">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                        <Globe size={32} className="text-white" />
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900">Choose Your Currency</h2>
                      <p className="text-gray-500 mt-2">All amounts will display in this currency</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {CURRENCIES.map((curr) => {
                        const isSelected = data.currency === curr.code;
                        return (
                          <button
                            key={curr.code}
                            onClick={() => setData({ ...data, currency: curr.code })}
                            className={cn(
                              "p-4 rounded-xl border-2 text-center transition-all",
                              isSelected 
                                ? "border-emerald-500 bg-emerald-50" 
                                : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                            )}
                          >
                            <p className="text-2xl font-bold mb-1">{curr.symbol}</p>
                            <p className="text-sm font-medium text-gray-700">{curr.label}</p>
                            <p className="text-xs text-gray-400">{curr.code}</p>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-xs text-gray-400 text-center">
                      More currencies, your country and number style are in Currency &amp; region after setup.
                    </p>

                    <p className="text-sm text-gray-400 text-center">
                      Step {step + 1} of {totalSteps}
                    </p>
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="step3"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <div className="text-center">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center">
                        <Target size={32} className="text-white" />
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900">What's Your Main Goal?</h2>
                      <p className="text-gray-500 mt-2">We'll tailor insights to help you succeed</p>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {FINANCIAL_GOALS.map((goal) => {
                        const Icon = goal.icon;
                        const isSelected = data.financialGoal === goal.id;
                        return (
                          <button
                            key={goal.id}
                            onClick={() => setData({ ...data, financialGoal: goal.id })}
                            className={cn(
                              "p-4 rounded-xl border-2 text-left transition-all flex items-center gap-4",
                              isSelected 
                                ? "border-emerald-500 bg-emerald-50" 
                                : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                            )}
                          >
                            <div className={cn(
                              "w-12 h-12 rounded-xl flex items-center justify-center",
                              isSelected ? "bg-emerald-500 text-white" : "bg-gray-100 text-gray-600"
                            )}>
                              <Icon size={24} />
                            </div>
                            <div className="flex-1">
                              <p className="font-semibold text-gray-900">{goal.label}</p>
                              <p className="text-sm text-gray-500">{goal.description}</p>
                            </div>
                            {isSelected && (
                              <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
                                <Check size={16} className="text-white" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-sm text-gray-400 text-center">
                      Step {step + 1} of {totalSteps}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="px-8 py-6 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-1">
                {Array.from({ length: totalSteps }).map((_, index) => (
                  <div
                    key={index}
                    className={cn(
                      "w-2 h-2 rounded-full transition-colors",
                      index === step ? "bg-emerald-500 w-6" :
                      index < step ? "bg-emerald-300" : "bg-gray-300"
                    )}
                  />
                ))}
              </div>

              <div className="flex items-center gap-3">
                {step > 0 && (
                  <button
                    onClick={handleBack}
                    className="px-4 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl font-semibold text-sm transition-colors flex items-center gap-1"
                  >
                    <ChevronLeft size={18} />
                    Back
                  </button>
                )}
                
                <button
                  onClick={handleNext}
                  disabled={!canProceed()}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold text-sm transition-all hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  {step === totalSteps - 1 ? (
                    <>
                      Get Started
                      <Sparkles size={18} />
                    </>
                  ) : (
                    <>
                      Continue
                      <ChevronRight size={18} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <button
            onClick={onSkip}
            className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-300 transition-colors"
          >
            <X size={20} />
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default WelcomeOnboarding;
