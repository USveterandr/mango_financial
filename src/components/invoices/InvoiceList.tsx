import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Trash2, Pencil, X, Check, ChevronDown, Loader2, 
  Calendar, Search, Building2, Mail, Phone, MapPin, AlertCircle,
  FileText, Eye, Send, Download, MoreVertical, RefreshCw
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Invoice, InvoiceItem, Client, InvoiceFormData as OriginalInvoiceFormData, INVOICE_STATUS_CONFIG } from './types';
import { InvoiceFormModal } from './InvoiceFormModal';
import * as db from '../../lib/db';
import { supabase } from '../../lib/supabase-auth';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];

interface InvoiceFormProps {
  userId: string;
  invoice?: Invoice;
  clients: Client[];
  onSave: (invoice: Invoice, items: InvoiceItem[]) => void;
  onCancel: () => void;
  theme: any;
  t: any;
  formatCurrency: (amount: number) => string;
}

export function InvoiceForm({ userId, invoice, clients, onSave, onCancel, theme, t, formatCurrency }: InvoiceFormProps) {
  const [formData, setFormData] = useState<OriginalInvoiceFormData>({
    clientId: invoice?.client_id || '',
    client: invoice?.client || undefined,
    invoiceNumber: invoice?.invoice_number || '',
    issueDate: invoice?.issue_date || new Date().toISOString().split('T')[0],
    dueDate: invoice?.due_date || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    currency: invoice?.currency || 'USD',
    items: invoice?.items || [{ description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0, sort_order: 0 }],
    subtotal: invoice?.subtotal || 0,
    taxTotal: invoice?.tax_amount || 0,
    discount: invoice?.discount_amount || 0,
    total: invoice?.total_amount || 0,
    notes: invoice?.notes || '',
    terms: invoice?.terms || 'Payment due within 30 days.',
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [searchClients, setSearchClients] = useState('');

  useEffect(() => {
    calculateTotals();
  }, [formData.items, formData.discount]);

  useEffect(() => {
    if (!formData.invoiceNumber && userId) {
      generateInvoiceNumber();
    }
  }, [userId]);

  const generateInvoiceNumber = async () => {
    try {
      const { data, error } = await supabase.rpc('get_next_invoice_number', { p_user_id: userId });
      if (data && !error) {
        setFormData(prev => ({ ...prev, invoiceNumber: data }));
      } else {
        const fallback = `INV-${Date.now()}`;
        setFormData(prev => ({ ...prev, invoiceNumber: fallback }));
      }
    } catch {
      const fallback = `INV-${Date.now()}`;
      setFormData(prev => ({ ...prev, invoiceNumber: fallback }));
    }
  };

  const calculateTotals = () => {
    let subtotal = 0;
    let taxTotal = 0;
    
    formData.items.forEach(item => {
      const amount = item.quantity * item.unit_price;
      item.amount = amount;
      taxTotal += amount * (item.tax_rate / 100);
    });
    
    subtotal = formData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
    const total = subtotal + taxTotal - formData.discount;
    
    setFormData(prev => ({ ...prev, subtotal, taxTotal, total }));
  };

  const addItem = () => {
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, { description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0, sort_order: prev.items.length }]
    }));
  };

  const removeItem = (index: number) => {
    if (formData.items.length === 1) return;
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.map((item, i) => 
        i === index ? { ...item, [field]: value } : item
      )
    }));
  };

  const selectClient = (client: Client) => {
    setFormData(prev => ({ ...prev, clientId: client.id, client }));
    setShowClientDropdown(false);
  };

  const handleSubmit = async (saveAs: 'draft' | 'sent' = 'draft') => {
    if (!formData.clientId || formData.items.length === 0) return;
    
    setIsSubmitting(true);
    try {
      const invoiceData = {
        user_id: userId,
        client_id: formData.clientId,
        invoice_number: formData.invoiceNumber,
        status: saveAs,
        issue_date: formData.issueDate,
        due_date: formData.dueDate,
        subtotal: formData.subtotal,
        tax_amount: formData.taxTotal,
        discount_amount: formData.discount,
        total_amount: formData.total,
        currency: formData.currency,
        notes: formData.notes,
        terms: formData.terms,
      };

      let savedInvoice: Invoice;
      if (invoice?.id) {
        savedInvoice = await db.updateInvoice(invoice.id, invoiceData) as Invoice;
        await db.deleteInvoiceItemsByInvoiceId(invoice.id);
      } else {
        savedInvoice = await db.insertInvoice(invoiceData) as Invoice;
      }

      const savedItems: InvoiceItem[] = [];
      for (let i = 0; i < formData.items.length; i++) {
        const item = formData.items[i];
        if (item.description.trim()) {
          const savedItem = await db.insertInvoiceItem({
            invoice_id: savedInvoice.id,
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unit_price,
            amount: item.amount,
            tax_rate: item.tax_rate,
            sort_order: i,
          });
          if (savedItem) savedItems.push(savedItem);
        }
      }

      onSave({ ...savedInvoice, items: savedItems }, savedItems);
    } catch (error) {
      console.error('Failed to save invoice:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchClients.toLowerCase()) ||
    c.email.toLowerCase().includes(searchClients.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[95vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <FileText className={theme.text} size={24} />
            {invoice?.id ? 'Edit Invoice' : 'Create New Invoice'}
          </h2>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowPreview(!showPreview)} className="px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-lg flex items-center gap-2">
              <Eye size={16} /> Preview
            </button>
            <button onClick={onCancel} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {showPreview ? (
            <InvoicePreview 
              invoice={formData as any} 
              client={formData.client}
              formatCurrency={formatCurrency}
              theme={theme}
            />
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1 relative">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Client *</label>
                  <button
                    type="button"
                    onClick={() => setShowClientDropdown(!showClientDropdown)}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-left flex items-center justify-between hover:bg-gray-100 transition-colors"
                  >
                    {formData.client ? (
                      <span className="font-medium">{formData.client.name}</span>
                    ) : (
                      <span className="text-gray-400">Select a client...</span>
                    )}
                    <ChevronDown size={18} className="text-gray-400" />
                  </button>
                  
                  {showClientDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
                      <div className="p-2 border-b border-gray-100">
                        <div className="relative">
                          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="text"
                            placeholder="Search clients..."
                            value={searchClients}
                            onChange={(e) => setSearchClients(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm"
                          />
                        </div>
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {filteredClients.length === 0 ? (
                          <p className="p-4 text-center text-gray-500 text-sm">No clients found</p>
                        ) : (
                          filteredClients.map(client => (
                            <button
                              key={client.id}
                              onClick={() => selectClient(client)}
                              className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-start gap-3"
                            >
                              <Building2 size={18} className="text-gray-400 mt-0.5" />
                              <div>
                                <p className="font-medium text-sm">{client.name}</p>
                                <p className="text-xs text-gray-500">{client.email}</p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Invoice #</label>
                    <input
                      type="text"
                      value={formData.invoiceNumber}
                      onChange={(e) => setFormData(prev => ({ ...prev, invoiceNumber: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Currency</label>
                    <select
                      value={formData.currency}
                      onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50"
                    >
                      {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Issue Date</label>
                    <input
                      type="date"
                      value={formData.issueDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, issueDate: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Due Date</label>
                    <input
                      type="date"
                      value={formData.dueDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-900">Line Items</h3>
                  <button
                    type="button"
                    onClick={addItem}
                    className="px-3 py-1.5 text-sm font-semibold text-white rounded-lg flex items-center gap-1"
                    style={{ backgroundColor: '#10b981' }}
                  >
                    <Plus size={16} /> Add Item
                  </button>
                </div>

                <div className="border border-gray-200 rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left font-bold text-gray-600">Description</th>
                        <th className="px-3 py-3 text-center font-bold text-gray-600 w-24">Qty</th>
                        <th className="px-3 py-3 text-right font-bold text-gray-600 w-32">Unit Price</th>
                        <th className="px-3 py-3 text-center font-bold text-gray-600 w-24">Tax %</th>
                        <th className="px-3 py-3 text-right font-bold text-gray-600 w-28">Amount</th>
                        <th className="w-12"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {formData.items.map((item, index) => (
                        <tr key={index} className="border-t border-gray-100">
                          <td className="px-4 py-2">
                            <input
                              type="text"
                              placeholder="Service or product description..."
                              value={item.description}
                              onChange={(e) => updateItem(index, 'description', e.target.value)}
                              className="w-full px-2 py-2 rounded-lg border border-gray-200 bg-white text-sm"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.quantity}
                              onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                              className="w-full px-2 py-2 rounded-lg border border-gray-200 bg-white text-sm text-center"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unit_price}
                              onChange={(e) => updateItem(index, 'unit_price', parseFloat(e.target.value) || 0)}
                              className="w-full px-2 py-2 rounded-lg border border-gray-200 bg-white text-sm text-right"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={item.tax_rate}
                              onChange={(e) => updateItem(index, 'tax_rate', parseFloat(e.target.value) || 0)}
                              className="w-full px-2 py-2 rounded-lg border border-gray-200 bg-white text-sm text-center"
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-gray-700">
                            {formatCurrency(item.quantity * item.unit_price * (1 + item.tax_rate / 100))}
                          </td>
                          <td className="px-2 py-2">
                            <button
                              onClick={() => removeItem(index)}
                              disabled={formData.items.length === 1}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Notes</label>
                    <textarea
                      value={formData.notes}
                      onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Additional notes for the client..."
                      rows={3}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 resize-none text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Terms & Conditions</label>
                    <textarea
                      value={formData.terms}
                      onChange={(e) => setFormData(prev => ({ ...prev, terms: e.target.value }))}
                      rows={3}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 resize-none text-sm"
                    />
                  </div>
                </div>

                <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Subtotal</span>
                    <span className="font-medium">{formatCurrency(formData.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Tax</span>
                    <span className="font-medium">{formatCurrency(formData.taxTotal)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Discount</span>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">$</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.discount}
                        onChange={(e) => setFormData(prev => ({ ...prev, discount: parseFloat(e.target.value) || 0 }))}
                        className="w-24 px-2 py-1 rounded-lg border border-gray-200 bg-white text-sm text-right"
                      />
                    </div>
                  </div>
                  <div className="border-t border-gray-200 pt-3 flex justify-between">
                    <span className="font-bold text-gray-900">Total</span>
                    <span className="font-black text-2xl" style={{ color: '#10b981' }}>
                      {formatCurrency(formData.total)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-6 py-3 rounded-xl font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => handleSubmit('draft')}
            disabled={isSubmitting || !formData.clientId}
            className="px-6 py-3 rounded-xl font-semibold text-gray-700 bg-gray-200 hover:bg-gray-300 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
            Save as Draft
          </button>
          <button
            onClick={() => handleSubmit('sent')}
            disabled={isSubmitting || !formData.clientId}
            className="px-6 py-3 rounded-xl font-semibold text-white shadow-lg flex items-center gap-2 disabled:opacity-50"
            style={{ backgroundColor: '#10b981' }}
          >
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            Create & Send
          </button>
        </div>
      </motion.div>
    </div>
  );
}

interface InvoicePreviewProps {
  invoice: OriginalInvoiceFormData;
  client?: Client;
  formatCurrency: (amount: number) => string;
  theme: any;
}

export function InvoicePreview({ invoice, client, formatCurrency, theme }: InvoicePreviewProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-8 max-w-2xl mx-auto">
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-2xl font-black text-gray-900">INVOICE</h1>
          <p className="text-gray-500 font-mono text-sm mt-1">{invoice.invoiceNumber}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-500">Issue Date</p>
          <p className="font-semibold">{new Date(invoice.issueDate).toLocaleDateString()}</p>
          <p className="text-sm text-gray-500 mt-2">Due Date</p>
          <p className="font-semibold text-rose-600">{new Date(invoice.dueDate).toLocaleDateString()}</p>
        </div>
      </div>

      <div className="mb-8">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Bill To</p>
        {client ? (
          <div>
            <p className="font-bold text-lg">{client.name}</p>
            <p className="text-gray-600 text-sm">{client.email}</p>
            {client.address_line1 && <p className="text-gray-500 text-sm">{client.address_line1}</p>}
            {(client.city || client.state || client.postal_code) && (
              <p className="text-gray-500 text-sm">
                {[client.city, client.state, client.postal_code].filter(Boolean).join(', ')}
              </p>
            )}
          </div>
        ) : (
          <p className="text-gray-400 italic">No client selected</p>
        )}
      </div>

      <table className="w-full text-sm mb-6">
        <thead>
          <tr className="border-b-2 border-gray-900">
            <th className="py-3 text-left font-bold">Description</th>
            <th className="py-3 text-center font-bold">Qty</th>
            <th className="py-3 text-right font-bold">Price</th>
            <th className="py-3 text-right font-bold">Tax</th>
            <th className="py-3 text-right font-bold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.filter(i => i.description).map((item, i) => (
            <tr key={i} className="border-b border-gray-100">
              <td className="py-3">{item.description}</td>
              <td className="py-3 text-center">{item.quantity}</td>
              <td className="py-3 text-right">{formatCurrency(item.unit_price)}</td>
              <td className="py-3 text-right">{item.tax_rate}%</td>
              <td className="py-3 text-right font-medium">
                {formatCurrency(item.quantity * item.unit_price * (1 + item.tax_rate / 100))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end mb-6">
        <div className="w-64 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Subtotal</span>
            <span>{formatCurrency(invoice.subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Tax</span>
            <span>{formatCurrency(invoice.taxTotal)}</span>
          </div>
          {invoice.discount > 0 && (
            <div className="flex justify-between text-sm text-emerald-600">
              <span>Discount</span>
              <span>-{formatCurrency(invoice.discount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-lg border-t border-gray-200 pt-2">
            <span>Total</span>
            <span style={{ color: '#10b981' }}>{formatCurrency(invoice.total)}</span>
          </div>
        </div>
      </div>

      {invoice.notes && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Notes</p>
          <p className="text-sm text-gray-600">{invoice.notes}</p>
        </div>
      )}

      {invoice.terms && (
        <div className="text-xs text-gray-400">
          <p className="font-bold text-gray-500 uppercase tracking-wider mb-1">Terms & Conditions</p>
          <p>{invoice.terms}</p>
        </div>
      )}
    </div>
  );
}

interface InvoiceListProps {
  userId: string;
  theme: any;
  t: any;
  formatCurrency: (amount: number) => string;
}

export function InvoiceList({ userId, theme, t, formatCurrency }: InvoiceListProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [stats, setStats] = useState({ totalOutstanding: 0, overdueAmount: 0, paidThisMonth: 0, totalReceived: 0 });

  useEffect(() => {
    loadData();
  }, [userId]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [invoicesData, clientsData] = await Promise.all([
        db.getInvoices(userId),
        db.getClients(userId),
      ]);
      setInvoices(invoicesData as Invoice[]);
      setClients(clientsData as Client[]);
      calculateStats(invoicesData as Invoice[]);
    } catch (error) {
      console.error('Failed to load invoices:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const calculateStats = (inv: Invoice[]) => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    let totalOutstanding = 0;
    let overdueAmount = 0;
    let paidThisMonth = 0;
    let totalReceived = 0;

    inv.forEach(invoice => {
      if (invoice.status === 'paid') {
        totalReceived += invoice.total_amount;
        if (invoice.paid_at && new Date(invoice.paid_at) >= startOfMonth) {
          paidThisMonth += invoice.total_amount;
        }
      } else if (['sent', 'viewed', 'overdue'].includes(invoice.status)) {
        totalOutstanding += invoice.total_amount;
        if (invoice.status === 'overdue' || new Date(invoice.due_date) < now) {
          overdueAmount += invoice.total_amount;
        }
      }
    });

    setStats({ totalOutstanding, overdueAmount, paidThisMonth, totalReceived });
  };

  const handleSave = async (invoice: Invoice) => {
    await loadData();
    setShowForm(false);
    setEditingInvoice(null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this invoice?')) return;
    await db.deleteInvoice(id);
    loadData();
  };

  const updateInvoiceStatus = async (id: string, status: string) => {
    await db.updateInvoice(id, { status });
    loadData();
  };

  const filteredInvoices = invoices.filter(inv => {
    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
    const matchesSearch = !searchQuery || 
      inv.invoice_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.client?.name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const getClientName = (inv: Invoice) => inv.client?.name || 'Unknown Client';

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 size={32} className="animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard 
          label="Outstanding" 
          value={formatCurrency(stats.totalOutstanding)} 
          color="text-blue-600" 
          bgColor="bg-blue-50" 
        />
        <StatCard 
          label="Overdue" 
          value={formatCurrency(stats.overdueAmount)} 
          color="text-rose-600" 
          bgColor="bg-rose-50" 
        />
        <StatCard 
          label="Paid This Month" 
          value={formatCurrency(stats.paidThisMonth)} 
          color="text-emerald-600" 
          bgColor="bg-emerald-50" 
        />
        <StatCard 
          label="Total Received" 
          value={formatCurrency(stats.totalReceived)} 
          color="text-purple-600" 
          bgColor="bg-purple-50" 
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search invoices..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
            />
          </div>
        </div>
        
        <div className="flex gap-2">
          {['all', 'draft', 'sent', 'paid', 'overdue'].map(status => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors",
                statusFilter === status 
                  ? "text-white" 
                  : "text-gray-600 hover:bg-gray-100"
              )}
              style={statusFilter === status ? { backgroundColor: '#10b981' } : {}}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        <button
          onClick={() => { setEditingInvoice(null); setShowForm(true); }}
          className="px-4 py-2 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2"
          style={{ backgroundColor: '#10b981' }}
        >
          <Plus size={18} /> New Invoice
        </button>
      </div>

      {filteredInvoices.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <FileText size={48} className="mx-auto mb-4 opacity-20" />
          <p className="font-medium text-lg text-gray-500">No invoices found</p>
          <p className="text-sm">Create your first invoice to get started.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Invoice</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Client</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Due Date</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-gray-600 uppercase tracking-wider">Amount</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-gray-600 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredInvoices.map(inv => {
                  const statusConfig = INVOICE_STATUS_CONFIG[inv.status] || INVOICE_STATUS_CONFIG.draft;
                  return (
                    <tr key={inv.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-4">
                        <p className="font-mono font-semibold text-sm">{inv.invoice_number}</p>
                        <p className="text-xs text-gray-500">{new Date(inv.created_at).toLocaleDateString()}</p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium text-sm">{getClientName(inv)}</p>
                      </td>
                      <td className="px-4 py-4">
                        <span className={cn("px-2.5 py-1 rounded-full text-xs font-bold uppercase", statusConfig.color, statusConfig.bgColor)}>
                          {statusConfig.label}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <p className={cn("text-sm font-medium", inv.status === 'overdue' ? 'text-rose-600' : 'text-gray-700')}>
                          {new Date(inv.due_date).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <p className="font-bold text-lg">{formatCurrency(inv.total_amount)}</p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-1">
                          {inv.status === 'draft' && (
                            <button
                              onClick={() => updateInvoiceStatus(inv.id, 'sent')}
                              title="Send Invoice"
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <Send size={16} />
                            </button>
                          )}
                          <button
                            onClick={() => { setEditingInvoice(inv); setShowForm(true); }}
                            title="Edit"
                            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(inv.id)}
                            title="Delete"
                            className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AnimatePresence>
        {showForm && (
          <InvoiceForm
            userId={userId}
            invoice={editingInvoice || undefined}
            clients={clients}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditingInvoice(null); }}
            theme={theme}
            t={t}
            formatCurrency={formatCurrency}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ label, value, color, bgColor }: { label: string; value: string; color: string; bgColor: string }) {
  return (
    <div className={cn("p-4 rounded-xl", bgColor)}>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={cn("text-xl font-bold", color)}>{value}</p>
    </div>
  );
}

export default InvoiceList;
