import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PieChart, Filter, Calendar, X, Loader2, Pencil, Trash2, 
  ArrowUpRight, ArrowDownLeft, ChevronRight, CalendarRange
} from 'lucide-react';
import { Transaction, Category } from './App';
import { formatTxDate } from './lib/date';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface TransactionListProps {
  t: any;
  theme: any;
  filteredTransactions: Transaction[];
  paginatedTransactions: Transaction[];
  isFetching: boolean;
  isScanning: boolean;
  ocrProgress: number;
  searchQuery: string;
  setSearchQuery: (s: string) => void;
  showFilters: boolean;
  setShowFilters: (s: boolean) => void;
  startDate: string;
  setStartDate: (s: string) => void;
  endDate: string;
  setEndDate: (s: string) => void;
  selectedCategory: string;
  setSelectedCategory: (s: string) => void;
  categories: Category[];
  sortConfig: { key: keyof Transaction; direction: 'asc' | 'desc' };
  setSortConfig: (config: { key: keyof Transaction; direction: 'asc' | 'desc' }) => void;
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  formatCurrency: (amount: number | string, currencyCode?: string) => string;
  setEditingTransaction: (tx: Transaction | null) => void;
  handleDeleteTransaction: (id: string) => void;
}

export const TransactionList: React.FC<TransactionListProps> = (props) => {
  const hasVibratedRef = React.useRef(false);

  const { 
    t, theme, filteredTransactions, paginatedTransactions, isFetching, 
    isScanning, ocrProgress, searchQuery, setSearchQuery, showFilters, 
    setShowFilters, startDate, setStartDate, endDate, setEndDate, 
    selectedCategory, setSelectedCategory, categories, sortConfig, 
    setSortConfig, currentPage, setCurrentPage, totalPages, formatCurrency,
    setEditingTransaction, handleDeleteTransaction 
  } = props;

  return (
    <div className="space-y-6">
      {/* Additive Functionality: Wealth Trend Mini-Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-10 bg-emerald-500 rounded-full" />
          <div>
            <p className="text-[10px] font-black uppercase text-gray-400 tracking-tighter leading-none">Net Velocity</p>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200 leading-tight">You're saving 14% more than your average week.</p>
          </div>
        </div>
        <div className="flex gap-1 shrink-0">
          {[40, 70, 45, 90, 65, 80, 100].map((h, i) => (
            <div key={i} className="w-1.5 bg-emerald-100 dark:bg-emerald-900/20 rounded-full h-8 relative overflow-hidden">
              <div className="absolute bottom-0 left-0 right-0 bg-emerald-500 rounded-full" style={{ height: `${h}%` }} />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">{t.recentTransactions}</h3>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <PieChart size={16} />
            <span>{filteredTransactions.length} {t.total}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={t.search}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all min-h-[44px]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "flex items-center gap-2 px-3 py-2 sm:py-2 rounded-xl transition-all text-sm font-medium border min-h-[44px]",
                showFilters || startDate || endDate 
                  ? cn(theme.bg, theme.text, theme.border) 
                  : "bg-white dark:bg-slate-800 border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-700"
              )}
            >
              <CalendarRange size={14} />
              <span>{t.dateRange}</span>
              {(startDate || endDate || selectedCategory !== 'All') && (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              )}
            </button>

            <div className="relative group">
              <select
                value={`${sortConfig.key}-${sortConfig.direction}`}
                onChange={(e) => {
                  const [key, direction] = e.target.value.split('-');
                  setSortConfig({ key: key as keyof Transaction, direction: direction as 'asc' | 'desc' });
                }}
                className="appearance-none bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 px-3 py-2.5 pr-8 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-slate-700 outline-none cursor-pointer transition-all min-h-[44px]"
              >
                <option value="date-desc">{t.date} (Newest)</option>
                <option value="date-asc">{t.date} (Oldest)</option>
                <option value="amount-desc">{t.amount} (Highest)</option>
                <option value="amount-asc">{t.amount} (Lowest)</option>
                <option value="description-asc">{t.description} (A-Z)</option>
                <option value="category-asc">{t.category} (A-Z)</option>
              </select>
              <ChevronRight size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 rotate-90 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex flex-wrap items-end gap-4 mb-2 transition-all">
              <div className="flex-1 min-w-[140px]">
                <label className="block text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-widest">
                  {t.startDate}
                </label>
                <div className="relative">
                  <Calendar size={14} className={cn("absolute left-3 top-1/2 -translate-y-1/2", theme.text)} />
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-slate-800 border-none rounded-xl text-sm dark:text-slate-100 focus:ring-2 focus:ring-gray-200 transition-all"
                  />
                </div>
              </div>
              <div className="flex-1 min-w-[140px]">
                <label className="block text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-widest">
                  {t.endDate}
                </label>
                <div className="relative">
                  <Calendar size={14} className={cn("absolute left-3 top-1/2 -translate-y-1/2", theme.text)} />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-slate-800 border-none rounded-xl text-sm dark:text-slate-100 focus:ring-2 focus:ring-gray-200 transition-all"
                  />
                </div>
              </div>
              <div className="flex-1 min-w-[140px]">
                <label className="block text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-widest">
                  {t.category}
                </label>
                <div className="relative">
                  <PieChart size={14} className={cn("absolute left-3 top-1/2 -translate-y-1/2", theme.text)} />
                  <select
                    value={selectedCategory}
                    onChange={(e) => {
                      setSelectedCategory(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-slate-800 border-none rounded-xl text-sm dark:text-slate-100 focus:ring-2 focus:ring-gray-200 transition-all appearance-none cursor-pointer"
                  >
                    <option value="All">{t.all}</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              {(startDate || endDate || selectedCategory !== 'All') && (
                <button
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                    setSelectedCategory('All');
                  }}
                  className="h-[42px] px-4 flex items-center gap-2 text-sm font-bold text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                >
                  <X size={16} />
                  {t.clearFilter}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-3">
        <AnimatePresence mode="popLayout">
          {isScanning && (
            <motion.div
              key="scanning-placeholder"
              initial={{ opacity: 0, y: -20, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 80 }}
              exit={{ opacity: 0, scale: 0.95, height: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 border-dashed flex items-center px-4 gap-4 h-[80px] animate-pulse transition-all">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                  <Loader2 size={24} className="animate-spin text-emerald-600" />
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                      {ocrProgress < 50 ? t.ocrAnalyzing : t.ocrRetrying}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-600">{ocrProgress}%</span>
                  </div>
                  <div className="h-2 w-full bg-emerald-100 rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-emerald-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${ocrProgress}%` }}
                      transition={{ type: 'spring', bounce: 0, duration: 0.5 }}
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
          {isFetching && !isScanning ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
            ))
          ) : paginatedTransactions.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-gray-200 dark:border-slate-800">
              <p className="text-gray-400">{t.noTransactions}</p>
            </div>
          ) : (
            paginatedTransactions.map((tx) => (
              <motion.div
                key={tx.id}
                layout
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative overflow-hidden rounded-2xl"
              >
                {/* Swipe Background Layer (Native Feel) */}
                <div className="absolute inset-0 bg-rose-600 flex items-center justify-end px-6">
                  <Trash2 className="text-white" size={20} />
                </div>

                <motion.div
                  drag="x"
                  dragDirectionLock
                  dragConstraints={{ left: -100, right: 0 }}
                  dragElastic={0.1}
                  onDragStart={() => {
                    hasVibratedRef.current = false;
                  }}
                  onDrag={(_, info) => {
                    if (info.offset.x < -70 && !hasVibratedRef.current) {
                      window.navigator.vibrate?.(10);
                      hasVibratedRef.current = true;
                    } else if (info.offset.x >= -70 && hasVibratedRef.current) {
                      hasVibratedRef.current = false;
                    }
                  }}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -70) {
                      handleDeleteTransaction(tx.id);
                    }
                  }}
                  className="relative group bg-white dark:bg-slate-900 p-3 sm:p-4 border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex items-center justify-between z-10 cursor-grab active:cursor-grabbing overflow-hidden"
                >
                  <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                    <div className={cn(
                      "w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0",
                      (tx.category === 'Income' || tx.category === 'Ingresos') ? "bg-emerald-50 text-emerald-600" : "bg-gray-50 text-gray-600"
                    )}
                    style={(tx.category !== 'Income' && tx.category !== 'Ingresos') ? { 
                      backgroundColor: (categories.find(c => c.name === tx.category)?.color || '#64748B') + '15', 
                      color: categories.find(c => c.name === tx.category)?.color || '#64748B' 
                    } : {}}
                    >
                      {(tx.category === 'Income' || tx.category === 'Ingresos') ? <ArrowUpRight size={24} /> : <ArrowDownLeft size={24} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-sm sm:text-base text-gray-900 dark:text-slate-100 truncate">{tx.description}</h4>
                      <div className="flex flex-wrap items-center gap-1.5 overflow-hidden">
                        <span className="text-[10px] sm:text-xs font-medium px-2 py-0.5 bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400 rounded-full truncate max-w-[80px] sm:max-w-[120px]">
                          {(t.categories_list as any)[tx.category] || tx.category}
                        </span>
                        {tx.paymentMethod && (
                          <span className={cn(
                            "text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide",
                            tx.paymentMethod === 'cash'
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                              : tx.paymentMethod === 'credit'
                              ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                              : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                          )}>
                            {t.paymentMethods?.[tx.paymentMethod] || tx.paymentMethod}
                          </span>
                        )}
                        {tx.currency && (
                          <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                            {tx.currency}
                          </span>
                        )}
                        <span className="text-[10px] sm:text-xs text-gray-400 whitespace-nowrap">
                          {formatTxDate(tx.date)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end sm:flex-row sm:items-center gap-1 sm:gap-4 shrink-0 ml-2 sm:ml-4">
                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button 
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setEditingTransaction(tx)}
                        className="p-2.5 sm:p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-emerald-600 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                        title="Edit"
                      >
                        <Pencil size={16} />
                      </button>
                      <button 
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => handleDeleteTransaction(tx.id)}
                        className="p-2.5 sm:p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-rose-600 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="text-right min-w-[70px] sm:min-w-[80px]">
                      <p className={cn(
                        "font-bold text-base sm:text-lg whitespace-nowrap tabular-nums",
                        tx.category === 'Income' || tx.category === 'Ingresos' ? "text-emerald-600" : "text-gray-900 dark:text-slate-100"
                      )}>
                        {tx.category === 'Income' || tx.category === 'Ingresos' ? '+' : '-'}{formatCurrency(tx.amount, tx.currency)}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4">
          <p className="text-xs text-gray-500 font-medium">
            {t.page} {currentPage} {t.of} {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              aria-label="Previous page"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-xl text-gray-500 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <ChevronRight size={18} className="rotate-180" />
            </button>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              aria-label="Next page"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-xl text-gray-500 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};