import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, Search, Plus, Pencil, Trash2, X, Mail, Phone, MapPin, 
  DollarSign, Calendar, MoreVertical, Loader2, ChevronDown, Check, 
  FileText, TrendingUp, Clock, AlertCircle, Download, Upload, Tag,
  CreditCard, ExternalLink
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Client } from '../invoices/types';
import * as db from '../../lib/db';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ClientWithStats extends Client {
  totalInvoiced: number;
  outstandingBalance: number;
  paidAmount: number;
  invoiceCount: number;
  lastInvoiceDate: string | null;
  averagePaymentDays: number | null;
}

interface ClientManagerProps {
  userId: string;
  theme: any;
}

export function ClientManager({ userId, theme }: ClientManagerProps) {
  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClient, setSelectedClient] = useState<ClientWithStats | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'invoices' | 'payments'>('overview');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');

  useEffect(() => {
    loadClients();
  }, [userId]);

  const loadClients = async () => {
    setIsLoading(true);
    try {
      const clientsData = await db.getClients(userId);
      const invoicesData = await db.getInvoices(userId);
      
      const clientsWithStats: ClientWithStats[] = (clientsData as Client[]).map(client => {
        const clientInvoices = (invoicesData as any[]).filter(inv => inv.client_id === client.id);
        
        let totalInvoiced = 0;
        let outstandingBalance = 0;
        let paidAmount = 0;
        
        clientInvoices.forEach(inv => {
          totalInvoiced += inv.total_amount || 0;
          if (inv.status === 'paid') {
            paidAmount += inv.total_amount || 0;
          } else if (['sent', 'viewed', 'overdue'].includes(inv.status)) {
            outstandingBalance += inv.total_amount || 0;
          }
        });

        const paidInvoices = clientInvoices.filter(inv => inv.status === 'paid' && inv.paid_at);
        let avgPaymentDays: number | null = null;
        if (paidInvoices.length > 0) {
          const totalDays = paidInvoices.reduce((sum, inv) => {
            const issue = new Date(inv.issue_date);
            const paid = new Date(inv.paid_at);
            return sum + Math.ceil((paid.getTime() - issue.getTime()) / (1000 * 60 * 60 * 24));
          }, 0);
          avgPaymentDays = Math.round(totalDays / paidInvoices.length);
        }

        return {
          ...client,
          totalInvoiced,
          outstandingBalance,
          paidAmount,
          invoiceCount: clientInvoices.length,
          lastInvoiceDate: clientInvoices.length > 0 
            ? clientInvoices.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0].created_at
            : null,
          averagePaymentDays: avgPaymentDays,
        };
      });

      setClients(clientsWithStats);
    } catch (error) {
      console.error('Failed to load clients:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this client? This will not delete their invoices.')) return;
    await db.deleteClient(id);
    loadClients();
    if (selectedClient?.id === id) setSelectedClient(null);
  };

  const handleSave = async () => {
    setShowForm(false);
    setEditingClient(null);
    loadClients();
  };

  const filteredClients = clients.filter(client => {
    const matchesSearch = !searchQuery || 
      client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filterStatus === 'all' || 
      (filterStatus === 'active' && client.invoiceCount > 0) ||
      (filterStatus === 'inactive' && client.invoiceCount === 0);
    return matchesSearch && matchesFilter;
  });

  const totalRevenue = clients.reduce((sum, c) => sum + c.totalInvoiced, 0);
  const totalOutstanding = clients.reduce((sum, c) => sum + c.outstandingBalance, 0);
  const averagePaymentTime = clients.filter(c => c.averagePaymentDays).reduce((sum, c, _, arr) => sum + (c.averagePaymentDays || 0) / arr.length, 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 size={32} className="animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className={cn("text-2xl font-bold flex items-center gap-2", theme.text)}>
            <Building2 className={theme.text} />
            Clients
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {clients.length} client{clients.length !== 1 ? 's' : ''} • 
            {totalOutstanding > 0 && ` ${formatCurrency(totalOutstanding)} outstanding`}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setEditingClient(null); setShowForm(true); }}
            className="px-4 py-2 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2"
            style={{ backgroundColor: '#10b981' }}
          >
            <Plus size={18} /> Add Client
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard 
          label="Total Clients" 
          value={clients.length.toString()} 
          icon={<Building2 size={20} />}
          color="text-blue-600" 
          bgColor="bg-blue-50" 
        />
        <StatCard 
          label="Total Revenue" 
          value={formatCurrency(totalRevenue)} 
          icon={<DollarSign size={20} />}
          color="text-emerald-600" 
          bgColor="bg-emerald-50" 
        />
        <StatCard 
          label="Outstanding" 
          value={formatCurrency(totalOutstanding)} 
          icon={<AlertCircle size={20} />}
          color="text-rose-600" 
          bgColor="bg-rose-50" 
        />
        <StatCard 
          label="Avg. Payment Time" 
          value={isNaN(averagePaymentTime) ? '-' : `${Math.round(averagePaymentTime)} days`} 
          icon={<Clock size={20} />}
          color="text-purple-600" 
          bgColor="bg-purple-50" 
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[200px] relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search clients..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
          />
        </div>
        
        <div className="flex gap-2">
          {(['all', 'active', 'inactive'] as const).map(status => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors",
                filterStatus === status ? "text-white" : "text-gray-600 hover:bg-gray-100"
              )}
              style={filterStatus === status ? { backgroundColor: '#10b981' } : {}}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {filteredClients.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <Building2 size={48} className="mx-auto mb-4 opacity-20" />
          <p className="font-medium text-lg text-gray-500">No clients found</p>
          <p className="text-sm">Add your first client to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClients.map(client => (
            <motion.div
              key={client.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={() => setSelectedClient(client)}
              className={cn(
                "bg-white p-5 rounded-2xl border border-gray-200 shadow-sm cursor-pointer transition-all hover:shadow-md hover:border-emerald-200",
                selectedClient?.id === client.id && "border-emerald-400 bg-emerald-50/30"
              )}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${theme.primary}20` }}>
                  <Building2 size={20} className={theme.text} />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); setEditingClient(client); setShowForm(true); }}
                    className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(client.id); }}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <h3 className="font-bold text-gray-900 mb-1">{client.name}</h3>
              <p className="text-sm text-gray-500 mb-3">{client.email}</p>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Total Invoiced</span>
                  <span className="text-sm font-semibold text-gray-700">{formatCurrency(client.totalInvoiced)}</span>
                </div>
                {client.outstandingBalance > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-500">Outstanding</span>
                    <span className="text-sm font-semibold text-rose-600">{formatCurrency(client.outstandingBalance)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Invoices</span>
                  <span className="text-sm font-semibold text-gray-700">{client.invoiceCount}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {selectedClient && (
          <ClientDetailPanel
            client={selectedClient}
            onClose={() => setSelectedClient(null)}
            onEdit={() => { setEditingClient(selectedClient); setShowForm(true); }}
            theme={theme}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showForm && (
          <ClientFormModal
            userId={userId}
            client={editingClient || undefined}
            onSave={handleSave}
            onClose={() => { setShowForm(false); setEditingClient(null); }}
            theme={theme}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ label, value, icon, color, bgColor }: { label: string; value: string; icon: React.ReactNode; color: string; bgColor: string }) {
  return (
    <div className={cn("p-4 rounded-xl", bgColor)}>
      <div className="flex items-center gap-2 mb-1">
        <span className={color}>{icon}</span>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
      </div>
      <p className={cn("text-xl font-bold", color)}>{value}</p>
    </div>
  );
}

function ClientDetailPanel({ client, onClose, onEdit, theme }: { client: ClientWithStats; onClose: () => void; onEdit: () => void; theme: any }) {
  const [activeTab, setActiveTab] = useState<'overview' | 'invoices'>('overview');

  return (
    <motion.div
      initial={{ opacity: 0, x: 100 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 100 }}
      className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-50 flex flex-col"
    >
      <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50">
        <h2 className="text-xl font-bold">{client.name}</h2>
        <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
          <X size={20} />
        </button>
      </div>

      <div className="flex border-b border-gray-100">
        {(['overview', 'invoices'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "flex-1 py-3 text-sm font-semibold transition-colors",
              activeTab === tab ? "text-emerald-600 border-b-2 border-emerald-600" : "text-gray-500 hover:text-gray-700"
            )}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Contact Info</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm">
                  <Mail size={16} className="text-gray-400" />
                  <span>{client.email}</span>
                </div>
                {client.phone && (
                  <div className="flex items-center gap-3 text-sm">
                    <Phone size={16} className="text-gray-400" />
                    <span>{client.phone}</span>
                  </div>
                )}
                {(client.city || client.state) && (
                  <div className="flex items-center gap-3 text-sm">
                    <MapPin size={16} className="text-gray-400" />
                    <span>{[client.city, client.state, client.postal_code].filter(Boolean).join(', ')}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Financial Summary</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 mb-1">Total Invoiced</p>
                  <p className="text-lg font-bold text-gray-900">{formatCurrency(client.totalInvoiced)}</p>
                </div>
                <div className="bg-emerald-50 rounded-xl p-4">
                  <p className="text-xs text-emerald-600 mb-1">Paid</p>
                  <p className="text-lg font-bold text-emerald-700">{formatCurrency(client.paidAmount)}</p>
                </div>
                <div className="bg-rose-50 rounded-xl p-4">
                  <p className="text-xs text-rose-600 mb-1">Outstanding</p>
                  <p className="text-lg font-bold text-rose-700">{formatCurrency(client.outstandingBalance)}</p>
                </div>
                <div className="bg-purple-50 rounded-xl p-4">
                  <p className="text-xs text-purple-600 mb-1">Avg. Payment</p>
                  <p className="text-lg font-bold text-purple-700">
                    {client.averagePaymentDays ? `${client.averagePaymentDays} days` : '-'}
                  </p>
                </div>
              </div>
            </div>

            {client.tax_id && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Tax Information</h3>
                <p className="text-sm">Tax ID: <span className="font-mono">{client.tax_id}</span></p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'invoices' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">{client.invoiceCount} invoice(s)</p>
            </div>
            {client.invoiceCount === 0 ? (
              <p className="text-center text-gray-400 py-8">No invoices yet</p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-gray-500">Invoice history will appear here</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-gray-100 bg-gray-50">
        <button
          onClick={onEdit}
          className="w-full py-3 rounded-xl font-semibold text-white flex items-center justify-center gap-2"
          style={{ backgroundColor: '#10b981' }}
        >
          <Pencil size={16} /> Edit Client
        </button>
      </div>
    </motion.div>
  );
}

function ClientFormModal({ userId, client, onSave, onClose, theme }: any) {
  const [formData, setFormData] = useState({
    name: client?.name || '',
    email: client?.email || '',
    phone: client?.phone || '',
    address_line1: client?.address_line1 || '',
    city: client?.city || '',
    state: client?.state || '',
    postal_code: client?.postal_code || '',
    country: client?.country || 'United States',
    tax_id: client?.tax_id || '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const data = {
        user_id: userId,
        ...formData,
        postal_code: formData.postal_code || undefined,
        state: formData.state || undefined,
      };
      
      if (client?.id) {
        await db.updateClient(client.id, data);
      } else {
        await db.insertClient(data);
      }
      onSave();
    } catch (error) {
      console.error('Failed to save client:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[95vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Building2 className={theme.text} size={24} />
            {client?.id ? 'Edit Client' : 'Add New Client'}
          </h2>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Business Name *</label>
              <input type="text" required value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none" placeholder="Acme Corporation" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email *</label>
                <input type="email" required value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Phone</label>
                <input type="tel" value={formData.phone} onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Address</label>
              <input type="text" value={formData.address_line1} onChange={(e) => setFormData(prev => ({ ...prev, address_line1: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none" />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">City</label>
                <input type="text" value={formData.city} onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">State</label>
                <input type="text" value={formData.state} onChange={(e) => setFormData(prev => ({ ...prev, state: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Postal Code</label>
                <input type="text" value={formData.postal_code} onChange={(e) => setFormData(prev => ({ ...prev, postal_code: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Tax ID</label>
                <input type="text" value={formData.tax_id} onChange={(e) => setFormData(prev => ({ ...prev, tax_id: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none" />
              </div>
            </div>
          </div>
        </form>

        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-6 py-3 rounded-xl font-semibold text-gray-600 hover:bg-gray-100 transition-colors">Cancel</button>
          <button onClick={handleSubmit} disabled={isSubmitting} className="px-6 py-3 rounded-xl font-semibold text-white flex items-center gap-2 disabled:opacity-50" style={{ backgroundColor: '#10b981' }}>
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            {client?.id ? 'Save Changes' : 'Add Client'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}
