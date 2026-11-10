import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, 
  Plus, 
  Search, 
  Filter, 
  ChevronRight, 
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  Send,
  Download,
  CheckCircle,
  Clock,
  AlertCircle,
  X
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface Invoice {
  id: string;
  invoice_number: string;
  client_id?: string;
  client?: {
    name: string;
    email: string;
  };
  status: 'draft' | 'sent' | 'viewed' | 'paid' | 'overdue' | 'cancelled';
  issue_date: string;
  due_date: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  currency: string;
  notes?: string;
  created_at: string;
}

interface InvoiceListProps {
  invoices: Invoice[];
  onViewInvoice: (invoice: Invoice) => void;
  onEditInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (invoice: Invoice) => void;
  onSendInvoice: (invoice: Invoice) => void;
  onCreateInvoice: () => void;
  currencySymbol?: string;
}

const statusConfig: Record<string, { bg: string; text: string; icon: any; label: string }> = {
  draft: { bg: 'bg-gray-100', text: 'text-gray-600', icon: FileText, label: 'Draft' },
  sent: { bg: 'bg-blue-100', text: 'text-blue-600', icon: Send, label: 'Sent' },
  viewed: { bg: 'bg-amber-100', text: 'text-amber-600', icon: Eye, label: 'Viewed' },
  paid: { bg: 'bg-emerald-100', text: 'text-emerald-600', icon: CheckCircle, label: 'Paid' },
  overdue: { bg: 'bg-rose-100', text: 'text-rose-600', icon: AlertCircle, label: 'Overdue' },
  cancelled: { bg: 'bg-slate-100', text: 'text-slate-500', icon: X, label: 'Cancelled' },
};

export function InvoiceList({
  invoices,
  onViewInvoice,
  onEditInvoice,
  onDeleteInvoice,
  onSendInvoice,
  onCreateInvoice,
  currencySymbol = '$'
}: InvoiceListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const filteredInvoices = invoices.filter(invoice => {
    const matchesSearch = 
      invoice.invoice_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      invoice.client?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      invoice.client?.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const formatCurrency = (amount: number) => {
    return `${currencySymbol}${amount.toFixed(2)}`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getTotalPaid = () => invoices
    .filter(i => i.status === 'paid')
    .reduce((sum, i) => sum + i.total_amount, 0);

  const getTotalOutstanding = () => invoices
    .filter(i => ['sent', 'viewed', 'overdue'].includes(i.status))
    .reduce((sum, i) => sum + i.total_amount, 0);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm"
        >
          <p className="text-sm text-gray-500 mb-1">Total Invoices</p>
          <p className="text-2xl font-bold text-gray-900">{invoices.length}</p>
        </motion.div>
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100"
        >
          <p className="text-sm text-emerald-600 mb-1">Total Paid</p>
          <p className="text-2xl font-bold text-emerald-700">{formatCurrency(getTotalPaid())}</p>
        </motion.div>
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-amber-50 p-4 rounded-2xl border border-amber-100"
        >
          <p className="text-sm text-amber-600 mb-1">Outstanding</p>
          <p className="text-2xl font-bold text-amber-700">{formatCurrency(getTotalOutstanding())}</p>
        </motion.div>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Invoices</h2>
          <p className="text-sm text-gray-500">Create and manage professional invoices</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onCreateInvoice}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors"
        >
          <Plus size={18} />
          New Invoice
        </motion.button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search invoices..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-100 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={18} className="text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-gray-100 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 outline-none cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="viewed">Viewed</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Invoice List */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {filteredInvoices.length === 0 ? (
          <div className="text-center py-12">
            <FileText size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 font-medium">No invoices found</p>
            <p className="text-sm text-gray-400 mt-1">Create your first invoice to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filteredInvoices.map((invoice, index) => {
              const status = statusConfig[invoice.status] || statusConfig.draft;
              const StatusIcon = status.icon;
              return (
                <motion.div
                  key={invoice.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="p-4 hover:bg-gray-50 transition-colors group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                        <FileText size={24} className="text-emerald-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-gray-900">{invoice.invoice_number}</p>
                          <span className={cn("px-2 py-0.5 rounded-full text-xs font-bold", status.bg, status.text)}>
                            <StatusIcon size={12} className="inline mr-1" />
                            {status.label}
                          </span>
                        </div>
                        <p className="text-sm text-gray-500 truncate">
                          {invoice.client?.name || 'No client'} • {invoice.client?.email || ''}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-6">
                      <div className="text-right hidden sm:block">
                        <p className="text-sm text-gray-500">Amount</p>
                        <p className="font-bold text-gray-900">{formatCurrency(invoice.total_amount)}</p>
                      </div>
                      <div className="text-right hidden md:block">
                        <p className="text-sm text-gray-500">Due Date</p>
                        <p className="font-medium text-gray-700">{formatDate(invoice.due_date)}</p>
                      </div>
                      
                      <div className="relative">
                        <button
                          onClick={() => setOpenMenuId(openMenuId === invoice.id ? null : invoice.id)}
                          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          <MoreVertical size={18} />
                        </button>
                        
                        <AnimatePresence>
                          {openMenuId === invoice.id && (
                            <>
                              <div 
                                className="fixed inset-0 z-10" 
                                onClick={() => setOpenMenuId(null)}
                              />
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-20"
                              >
                                <button
                                  onClick={() => { onViewInvoice(invoice); setOpenMenuId(null); }}
                                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                >
                                  <Eye size={16} /> View
                                </button>
                                <button
                                  onClick={() => { onEditInvoice(invoice); setOpenMenuId(null); }}
                                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                >
                                  <Edit size={16} /> Edit
                                </button>
                                {invoice.status === 'draft' && (
                                  <button
                                    onClick={() => { onSendInvoice(invoice); setOpenMenuId(null); }}
                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-emerald-600 hover:bg-emerald-50"
                                  >
                                    <Send size={16} /> Send
                                  </button>
                                )}
                                <button
                                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                >
                                  <Download size={16} /> Download PDF
                                </button>
                                <hr className="my-1" />
                                <button
                                  onClick={() => { onDeleteInvoice(invoice); setOpenMenuId(null); }}
                                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 size={16} /> Delete
                                </button>
                              </motion.div>
                            </>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
