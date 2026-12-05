import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  HelpCircle, X, Search, ChevronRight, MessageCircle, 
  BookOpen, PlayCircle, ExternalLink, Phone, Mail,
  LayoutDashboard, PieChart, Receipt, Users, Landmark
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { featureDocumentation } from '../help/featureData';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ContextualHelpProps {
  currentView?: 'dashboard' | 'transactions' | 'invoices' | 'employees' | 'payroll' | 'tax' | 'settings';
  onStartTutorial?: () => void;
  onBrowseFeatures?: () => void;
}

const SUPPORT_EMAIL = 'isaac@isaac-trinidad.com';

export function ContextualHelp({ currentView = 'dashboard', onStartTutorial, onBrowseFeatures }: ContextualHelpProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showContactOptions, setShowContactOptions] = useState(false);

  // "?" opens help from anywhere, as the panel footer says, except while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      setIsOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const getContextualFeatures = () => {
    const viewFeatureMap: Record<string, string[]> = {
      dashboard: ['ai-dashboard', 'smart-budget', 'ai-insights', 'freedom-number', 'cashflow-prophet'],
      transactions: ['transactions', 'document-scan'],
      invoices: ['invoicing'],
      employees: ['employees'],
      payroll: ['payroll'],
      tax: ['tax-vault', 'tax-report', 'tax-calculator', '1099-generator', 'audit-prep'],
      settings: [],
    };
    
    const featureSlugs = viewFeatureMap[currentView] || [];
    return featureDocumentation.filter(f => featureSlugs.includes(f.slug));
  };

  const contextualFeatures = getContextualFeatures();
  const searchResults = searchQuery 
    ? featureDocumentation.filter(f => 
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.description.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const displayFeatures = searchQuery ? searchResults : contextualFeatures;

  const quickActions = [
    onStartTutorial && { icon: PlayCircle, label: 'Start Tutorial', color: 'bg-emerald-100 text-emerald-600', onClick: () => { setIsOpen(false); onStartTutorial(); } },
    onBrowseFeatures && { icon: BookOpen, label: 'Browse All Features', color: 'bg-blue-100 text-blue-600', onClick: () => { setIsOpen(false); onBrowseFeatures(); } },
    { icon: MessageCircle, label: 'Contact Support', color: 'bg-purple-100 text-purple-600', onClick: () => setShowContactOptions(true) },
  ].filter(Boolean) as { icon: React.ElementType; label: string; color: string; onClick: () => void }[];

  return (
    <>
      <motion.button
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 left-4 sm:left-6 mb-[env(safe-area-inset-bottom)] z-50 w-14 h-14 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-full shadow-lg hover:shadow-xl flex items-center justify-center transition-shadow"
        aria-label="Open help"
      >
        <HelpCircle size={24} />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[60]"
              onClick={() => setIsOpen(false)}
            />
            
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="fixed bottom-24 left-4 sm:left-6 mb-[env(safe-area-inset-bottom)] z-[70] w-[calc(100vw-2rem)] sm:w-96 max-h-[70dvh] bg-white dark:bg-slate-900 dark:border dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-slate-800 dark:to-slate-900 border-b border-gray-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center">
                      <HelpCircle size={20} className="text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 dark:text-white">Help Center</h3>
                      <p className="text-xs text-gray-500 dark:text-slate-400">Get assistance anytime</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsOpen(false)}
                    aria-label="Close help"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search for help..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 dark:text-white text-sm focus:ring-2 focus:ring-emerald-200 outline-none"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {displayFeatures.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      {searchQuery ? 'Search Results' : `Related to ${currentView}`}
                    </p>
                    {displayFeatures.slice(0, 5).map(feature => (
                      <a
                        key={feature.slug}
                        href="#"
                        className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                          <LayoutDashboard size={16} className="text-emerald-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 text-sm group-hover:text-emerald-600 transition-colors">
                            {feature.name}
                          </p>
                          <p className="text-xs text-gray-500 truncate">{feature.description}</p>
                        </div>
                        <ChevronRight size={16} className="text-gray-300 group-hover:text-emerald-500 transition-colors" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                      <Search size={24} className="text-gray-400" />
                    </div>
                    <p className="text-sm text-gray-500">No features found</p>
                    <p className="text-xs text-gray-400 mt-1">Try a different search term</p>
                  </div>
                )}

                {!searchQuery && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Quick Actions</p>
                    {quickActions.map((action, index) => {
                      const Icon = action.icon;
                      return (
                        <button
                          key={index}
                          type="button"
                          onClick={action.onClick}
                          className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors"
                        >
                          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", action.color)}>
                            <Icon size={16} />
                          </div>
                          <span className="font-medium text-gray-900 text-sm">{action.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {!searchQuery && (
                  <div className="pt-4 border-t border-gray-100">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Need more help?</p>
                    <div className="flex gap-2">
                      <a
                        href={`mailto:${SUPPORT_EMAIL}`}
                        className="flex-1 flex items-center justify-center gap-2 p-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
                      >
                        <Mail size={16} className="text-gray-500" />
                        <span className="text-sm text-gray-600">Email support</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 bg-gray-50 border-t border-gray-100">
                <p className="text-xs text-center text-gray-400">
                  Press <kbd className="px-1.5 py-0.5 bg-white rounded border border-gray-200 text-gray-600 font-mono">?</kbd> anywhere to open help
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showContactOptions && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
            onClick={() => setShowContactOptions(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full"
              onClick={e => e.stopPropagation()}
            >
              <h3 className="text-lg font-bold text-gray-900 mb-4">Contact Support</h3>
              <p className="text-sm text-gray-600 mb-4">
                Email us your question and we'll reply as soon as we can.
              </p>
              <div className="space-y-3">
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Help%20Request`}
                  className="flex items-center gap-3 p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <Mail size={20} className="text-emerald-600" />
                  <div>
                    <p className="font-medium text-gray-900">Email Support</p>
                    <p className="text-xs text-gray-500">{SUPPORT_EMAIL}</p>
                  </div>
                </a>
              </div>
              <button
                onClick={() => setShowContactOptions(false)}
                className="w-full mt-4 py-2.5 text-gray-500 hover:text-gray-700 text-sm font-medium transition-colors"
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
