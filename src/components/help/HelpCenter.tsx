import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, X, ChevronRight, Sparkles, PieChart, Landmark, TrendingUp,
  Users, FileText, Camera, Target, ArrowRightLeft, Gauge, Calculator,
  FileSpreadsheet, Shield, Receipt, UserCog, DollarSign, LayoutDashboard,
  HelpCircle, BookOpen, Video, ExternalLink, Check
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { featureDocumentation, categoryInfo, tutorialSteps } from './featureData';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const iconMap: Record<string, React.ElementType> = {
  Sparkles, PieChart, Landmark, TrendingUp, Users, FileText, Camera, 
  Target, ArrowRightLeft, Gauge, Calculator, FileSpreadsheet, Shield, 
  Receipt, UserCog, DollarSign, LayoutDashboard, HelpCircle, BookOpen
};

interface HelpCenterProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTutorial?: () => void;
}

export function HelpCenter({ isOpen, onClose, onStartTutorial }: HelpCenterProps) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFeature, setSelectedFeature] = useState<typeof featureDocumentation[0] | null>(null);

  const filteredFeatures = featureDocumentation.filter(feature => {
    const matchesSearch = !searchQuery || 
      feature.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      feature.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !activeCategory || feature.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const categories = Object.entries(categoryInfo);

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gradient-to-r from-emerald-50 to-teal-50">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
              <HelpCircle size={24} className="text-emerald-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Help Center</h2>
              <p className="text-sm text-gray-500">Learn about BudgetWise features</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-white rounded-xl transition-all">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 border-b border-gray-100 bg-gray-50">
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search features..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 bg-white text-sm focus:ring-2 focus:ring-emerald-200 outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            <button
              onClick={() => setActiveCategory(null)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors",
                !activeCategory ? "bg-emerald-600 text-white" : "bg-white text-gray-600 hover:bg-gray-100"
              )}
            >
              All ({featureDocumentation.length})
            </button>
            {categories.map(([key, info]) => {
              const count = featureDocumentation.filter(f => f.category === key).length;
              return (
                <button
                  key={key}
                  onClick={() => setActiveCategory(activeCategory === key ? null : key)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5",
                    activeCategory === key ? "bg-emerald-600 text-white" : "bg-white text-gray-600 hover:bg-gray-100"
                  )}
                >
                  {info.name} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {selectedFeature ? (
            <FeatureDetail feature={selectedFeature} onBack={() => setSelectedFeature(null)} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredFeatures.map(feature => {
                const Icon = iconMap[feature.icon] || HelpCircle;
                const catInfo = categoryInfo[feature.category as keyof typeof categoryInfo];
                
                return (
                  <motion.div
                    key={feature.slug}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    onClick={() => setSelectedFeature(feature)}
                    className="bg-white p-5 rounded-2xl border border-gray-200 cursor-pointer hover:border-emerald-300 hover:shadow-md transition-all group"
                  >
                    <div className="flex items-start gap-4">
                      <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0", catInfo?.bgColor || 'bg-gray-50')}>
                        <Icon size={24} className={catInfo?.color || 'text-gray-600'} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-gray-900 mb-1 group-hover:text-emerald-600 transition-colors">
                          {feature.name}
                        </h3>
                        <p className="text-sm text-gray-500 line-clamp-2">
                          {feature.description}
                        </p>
                      </div>
                      <ChevronRight size={20} className="text-gray-300 group-hover:text-emerald-500 transition-colors shrink-0 mt-2" />
                    </div>
                    {feature.proTip && (
                      <div className="mt-4 p-3 bg-amber-50 rounded-xl">
                        <p className="text-xs text-amber-800">
                          <span className="font-bold">Pro tip:</span> {feature.proTip}
                        </p>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-100 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-500">
              <BookOpen size={16} className="inline mr-2" />
              {featureDocumentation.length} features documented
            </div>
            {onStartTutorial && (
              <button
                onClick={() => { onClose(); onStartTutorial(); }}
                className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 transition-colors flex items-center gap-2"
              >
                <Sparkles size={16} />
                Start Interactive Tutorial
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function FeatureDetail({ feature, onBack }: { feature: typeof featureDocumentation[0]; onBack: () => void }) {
  const catInfo = categoryInfo[feature.category as keyof typeof categoryInfo];
  const Icon = iconMap[feature.icon] || HelpCircle;

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
      >
        <ChevronRight size={16} className="rotate-180" />
        Back to all features
      </button>

      <div className="flex items-start gap-4">
        <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center shrink-0", catInfo?.bgColor || 'bg-gray-50')}>
          <Icon size={32} className={catInfo?.color || 'text-gray-600'} />
        </div>
        <div>
          <span className={cn("inline-block px-2 py-0.5 rounded text-xs font-semibold mb-2", catInfo?.bgColor, catInfo?.color)}>
            {catInfo?.name}
          </span>
          <h2 className="text-2xl font-bold text-gray-900">{feature.name}</h2>
        </div>
      </div>

      <p className="text-gray-600 leading-relaxed">{feature.description}</p>

      {feature.proTip && (
        <div className="p-5 bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl border border-amber-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
              <Sparkles size={20} className="text-amber-600" />
            </div>
            <div>
              <h3 className="font-bold text-amber-900 mb-1">Pro Tip</h3>
              <p className="text-sm text-amber-800">{feature.proTip}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-gray-50 rounded-xl text-center">
          <Video size={24} className="mx-auto mb-2 text-gray-400" />
          <p className="text-xs text-gray-500">Video tutorial coming soon</p>
        </div>
        <div className="p-4 bg-gray-50 rounded-xl text-center">
          <BookOpen size={24} className="mx-auto mb-2 text-gray-400" />
          <p className="text-xs text-gray-500">Related articles</p>
        </div>
        <div className="p-4 bg-gray-50 rounded-xl text-center">
          <ExternalLink size={24} className="mx-auto mb-2 text-gray-400" />
          <p className="text-xs text-gray-500">External resources</p>
        </div>
      </div>
    </div>
  );
}
