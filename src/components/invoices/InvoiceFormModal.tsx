import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, Check, Loader2, Plus, Trash2, Eye, EyeOff, Search, ChevronDown,
  FileText, Building2, Mail, Phone, MapPin, Calendar, DollarSign,
  Send, Download, Printer, Upload, AlertCircle, GripVertical,
  User, Globe, CreditCard, FileCheck, Edit3, CheckCircle2, ExternalLink
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Invoice, InvoiceItem, Client, InvoiceFormData as OriginalInvoiceFormData, INVOICE_STATUS_CONFIG } from './types';
import * as db from '../../lib/db';
import { supabase } from '../../lib/supabase-auth';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface CompanyInfo {
  company_name?: string;
  owner_name?: string;
  email?: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  tax_id?: string;
  logo_url?: string;
  logo_data?: string;
  website?: string;
}

interface VendorInfo {
  companyName: string;
  contactPerson: string;
  address: string;
  cityStateZip: string;
  phone: string;
  email: string;
  website: string;
  taxId: string;
}

interface InvoiceFormModalProps {
  userId: string;
  invoice?: Invoice;
  clients: Client[];
  onSave: (invoice: Invoice, items: InvoiceItem[]) => void;
  onCancel: () => void;
  theme: any;
  t?: any;
  formatCurrency: (amount: number) => string;
}

export interface InvoiceFormData extends Omit<OriginalInvoiceFormData, 'items'> {
  items: InvoiceItem[];
  companyInfo?: CompanyInfo;
  vendorInfo?: VendorInfo;
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const INITIAL_VENDOR_INFO: VendorInfo = {
  companyName: '',
  contactPerson: '',
  address: '',
  cityStateZip: '',
  phone: '',
  email: '',
  website: '',
  taxId: '',
};

export function InvoiceFormModal({ userId, invoice, clients, onSave, onCancel, theme, t, formatCurrency }: InvoiceFormModalProps) {
  const [formData, setFormData] = useState<InvoiceFormData>({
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
    companyInfo: undefined,
    vendorInfo: INITIAL_VENDOR_INFO,
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [searchClients, setSearchClients] = useState('');
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [isLoadingCompany, setIsLoadingCompany] = useState(true);
  const [activeSection, setActiveSection] = useState<'vendor' | 'client' | 'items' | 'settings'>('vendor');
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadCompanyInfo();
  }, [userId]);

  useEffect(() => {
    calculateTotals();
  }, [formData.items, formData.discount]);

  useEffect(() => {
    if (!formData.invoiceNumber && userId) {
      generateInvoiceNumber();
    }
  }, [userId]);

  const loadCompanyInfo = async () => {
    setIsLoadingCompany(true);
    try {
      const info = await db.getCompanyInfo(userId);
      if (info) {
        setCompanyInfo(info);
        setFormData(prev => ({ 
          ...prev, 
          companyInfo: info,
          vendorInfo: {
            companyName: info.company_name || info.owner_name || '',
            contactPerson: info.owner_name || '',
            address: info.address_line1 || '',
            cityStateZip: `${info.city || ''}${info.state ? ', ' + info.state : ''} ${info.postal_code || ''}`.trim(),
            phone: info.phone || '',
            email: info.email || '',
            website: info.website || '',
            taxId: info.tax_id || '',
          }
        }));
      }
    } catch (error) {
      console.error('Failed to load company info:', error);
    } finally {
      setIsLoadingCompany(false);
    }
  };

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
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      const lineAmt = round2(qty * price);
      subtotal += lineAmt;
      taxTotal += lineAmt * ((Number(item.tax_rate) || 0) / 100);
    });

    subtotal = round2(subtotal);
    taxTotal = round2(taxTotal);
    const safeDiscount = Math.max(0, round2(Number(formData.discount) || 0));
    const total = Math.max(0, round2(subtotal + taxTotal - safeDiscount));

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
      items: prev.items.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, [field]: value };
        next.amount = round2((Number(next.quantity) || 0) * (Number(next.unit_price) || 0));
        return next;
      })
    }));
  };

  const selectClient = (client: Client) => {
    setFormData(prev => ({ ...prev, clientId: client.id, client }));
    setShowClientDropdown(false);
  };

  const updateVendorInfo = (field: keyof VendorInfo, value: string) => {
    setFormData(prev => ({
      ...prev,
      vendorInfo: { ...prev.vendorInfo!, [field]: value }
    }));
  };

  const handlePrint = () => {
    const printContent = previewRef.current;
    if (!printContent) return;
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.opener = null;
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Invoice ${escapeHtml(formData.invoiceNumber)}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; color: #1a1a1a; }
            .invoice-header { display: flex; justify-content: space-between; margin-bottom: 40px; }
            .company-info h1 { font-size: 24px; font-weight: 800; color: #1a1a1a; }
            .invoice-title { font-size: 32px; font-weight: 800; color: #10b981; text-align: right; }
            .invoice-meta { text-align: right; margin-top: 10px; }
            .invoice-meta p { color: #666; font-size: 14px; margin-bottom: 4px; }
            .bill-to { margin-bottom: 30px; }
            .bill-to h3 { font-size: 12px; color: #999; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
            .bill-to p { font-weight: 600; font-size: 16px; margin-bottom: 4px; }
            .bill-to span { color: #666; font-size: 14px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th { background: #f5f5f5; padding: 12px 16px; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #666; }
            th:last-child { text-align: right; }
            td { padding: 16px; border-bottom: 1px solid #eee; }
            td:last-child { text-align: right; }
            .totals { display: flex; justify-content: flex-end; }
            .totals-table { width: 300px; }
            .totals-table tr td { padding: 8px 0; border: none; }
            .totals-table tr.total { font-size: 20px; font-weight: 800; border-top: 2px solid #1a1a1a; padding-top: 16px; }
            .notes { background: #f9f9f9; padding: 20px; border-radius: 8px; margin-top: 30px; }
            .notes h4 { font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #666; margin-bottom: 8px; }
            .footer { margin-top: 40px; text-align: center; color: #999; font-size: 12px; }
            @media print { body { padding: 20px; } }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const handleDownload = () => {
    const content = previewRef.current;
    if (!content) return;
    
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <title>Invoice ${escapeHtml(formData.invoiceNumber)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; color: #1a1a1a; }
    .invoice-header { display: flex; justify-content: space-between; margin-bottom: 40px; }
    .company-info h1 { font-size: 24px; font-weight: 800; color: #1a1a1a; }
    .invoice-title { font-size: 32px; font-weight: 800; color: #10b981; text-align: right; }
    .invoice-meta { text-align: right; margin-top: 10px; }
    .invoice-meta p { color: #666; font-size: 14px; margin-bottom: 4px; }
    .bill-to { margin-bottom: 30px; }
    .bill-to h3 { font-size: 12px; color: #999; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
    .bill-to p { font-weight: 600; font-size: 16px; margin-bottom: 4px; }
    .bill-to span { color: #666; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    th { background: #f5f5f5; padding: 12px 16px; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #666; }
    th:last-child { text-align: right; }
    td { padding: 16px; border-bottom: 1px solid #eee; }
    td:last-child { text-align: right; }
    .totals { display: flex; justify-content: flex-end; }
    .totals-table { width: 300px; }
    .totals-table tr td { padding: 8px 0; border: none; }
    .totals-table tr.total { font-size: 20px; font-weight: 800; border-top: 2px solid #1a1a1a; padding-top: 16px; }
    .notes { background: #f9f9f9; padding: 20px; border-radius: 8px; margin-top: 30px; }
    .notes h4 { font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #666; margin-bottom: 8px; }
    .footer { margin-top: 40px; text-align: center; color: #999; font-size: 12px; }
  </style>
</head>
<body>
  ${content.innerHTML}
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Invoice-${formData.invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSend = async () => {
    setSendError(null);
    if (!formData.client?.email) {
      setSendError('Please select a client with an email address first.');
      return;
    }

    setIsSending(true);
    try {
      const subject = `Invoice ${formData.invoiceNumber} from ${formData.vendorInfo?.companyName || 'Our Company'}`;
      const bodyLines = [
        `Hello ${formData.client.name || ''},`,
        '',
        `Please find your invoice ${formData.invoiceNumber} details below:`,
        `Amount Due: ${formatCurrency(formData.total)}`,
        `Due Date: ${formData.dueDate}`,
        '',
        'Thank you for your business.',
      ];
      const mailtoLink = `mailto:${encodeURIComponent(formData.client.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
      
      window.location.href = mailtoLink;
      
      setSendSuccess(true);
      setTimeout(() => setSendSuccess(false), 3000);
    } catch (error) {
      console.error('Failed to send invoice:', error);
      setSendError('Could not open your email client. Please download the invoice and attach it manually.');
    } finally {
      setIsSending(false);
    }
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

  const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CHF', 'CNY', 'INR', 'MXN'];

  const isFormValid = formData.clientId && formData.items.some(i => i.description.trim());

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
      <motion.div 
        initial={{ opacity: 0 }} 
        animate={{ opacity: 1 }} 
        exit={{ opacity: 0 }} 
        onClick={onCancel} 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm" 
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }} 
        animate={{ opacity: 1, scale: 1, y: 0 }} 
        className="relative bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-6xl max-h-[98vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-100 bg-gradient-to-r from-emerald-50 to-white">
          <h2 className="text-lg sm:text-xl font-black flex items-center gap-2 text-gray-900">
            <FileText size={24} className="text-emerald-600" />
            <span className="hidden sm:inline">{invoice?.id ? 'Edit Invoice' : 'Create Invoice'}</span>
            <span className="sm:hidden">{invoice?.id ? 'Edit' : 'New Invoice'}</span>
          </h2>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowPreview(!showPreview)} 
              className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-lg sm:rounded-xl flex items-center gap-2 transition-colors"
            >
              {showPreview ? <Edit3 size={16} /> : <Eye size={16} />} 
              <span className="hidden sm:inline">{showPreview ? 'Edit' : 'Preview'}</span>
            </button>
            <button onClick={onCancel} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-all">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-6 custom-scrollbar">
          {showPreview ? (
            <div className="space-y-4">
              <div ref={previewRef}>
                <InvoicePreviewFull 
                  invoice={formData} 
                  client={formData.client}
                  vendorInfo={formData.vendorInfo!}
                  formatCurrency={formatCurrency}
                />
              </div>
              
              <div className="flex flex-wrap justify-center gap-3 p-4 bg-gray-50 rounded-xl">
                <button
                  onClick={handlePrint}
                  className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-colors flex items-center gap-2"
                >
                  <Printer size={18} /> Print Invoice
                </button>
                <button
                  onClick={handleDownload}
                  className="px-4 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-colors flex items-center gap-2"
                >
                  <Download size={18} /> Download PDF
                </button>
                <button
                  onClick={handleSend}
                  disabled={isSending || !formData.client?.email}
                  className="px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isSending ? <Loader2 size={18} className="animate-spin" /> : sendSuccess ? <CheckCircle2 size={18} /> : <Mail size={18} />}
                  {sendSuccess ? 'Email Opened!' : 'Send via Email'}
                </button>
              </div>
              {sendError && (
                <p className="text-center text-sm font-medium text-rose-600" role="alert">{sendError}</p>
              )}
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-6">
              <div className="flex border-b border-gray-200 overflow-x-auto">
                {[
                  { key: 'vendor', label: 'Your Company', icon: Building2 },
                  { key: 'client', label: 'Client', icon: User },
                  { key: 'items', label: 'Services', icon: FileCheck },
                  { key: 'settings', label: 'Settings', icon: AlertCircle },
                ].map(section => (
                  <button
                    key={section.key}
                    onClick={() => setActiveSection(section.key as any)}
                    className={cn(
                      "flex-shrink-0 px-3 sm:px-4 py-3 text-xs sm:text-sm font-semibold flex items-center gap-1 sm:gap-2 border-b-2 transition-colors whitespace-nowrap",
                      activeSection === section.key 
                        ? "border-emerald-500 text-emerald-600" 
                        : "border-transparent text-gray-500 hover:text-gray-700"
                    )}
                  >
                    <section.icon size={14} className="sm:w-4 sm:h-4" />
                    <span>{section.label}</span>
                  </button>
                ))}
              </div>

              {activeSection === 'vendor' && (
                <div className="space-y-4">
                  <div className="bg-gradient-to-r from-emerald-50 to-white rounded-xl p-4 sm:p-6 border border-emerald-100">
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <Building2 size={18} className="text-emerald-600" />
                      Vendor / Your Company Information
                    </h3>
                    <p className="text-xs text-gray-500 mb-4">This information will appear on your invoice as the sender.</p>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Company Name *</label>
                        <input 
                          type="text" 
                          value={formData.vendorInfo?.companyName || ''} 
                          onChange={(e) => updateVendorInfo('companyName', e.target.value)}
                          placeholder="Acme Corporation"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Contact Person</label>
                        <input 
                          type="text" 
                          value={formData.vendorInfo?.contactPerson || ''} 
                          onChange={(e) => updateVendorInfo('contactPerson', e.target.value)}
                          placeholder="John Smith"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email</label>
                        <input 
                          type="email" 
                          value={formData.vendorInfo?.email || ''} 
                          onChange={(e) => updateVendorInfo('email', e.target.value)}
                          placeholder="billing@acme.com"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Phone</label>
                        <input 
                          type="tel" 
                          value={formData.vendorInfo?.phone || ''} 
                          onChange={(e) => updateVendorInfo('phone', e.target.value)}
                          placeholder="+1 (555) 123-4567"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Street Address</label>
                        <input 
                          type="text" 
                          value={formData.vendorInfo?.address || ''} 
                          onChange={(e) => updateVendorInfo('address', e.target.value)}
                          placeholder="123 Business Ave, Suite 100"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">City, State ZIP</label>
                        <input 
                          type="text" 
                          value={formData.vendorInfo?.cityStateZip || ''} 
                          onChange={(e) => updateVendorInfo('cityStateZip', e.target.value)}
                          placeholder="San Francisco, CA 94102"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Tax ID / VAT</label>
                        <input 
                          type="text" 
                          value={formData.vendorInfo?.taxId || ''} 
                          onChange={(e) => updateVendorInfo('taxId', e.target.value)}
                          placeholder="XX-XXXXXXX"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Website</label>
                        <input 
                          type="url" 
                          value={formData.vendorInfo?.website || ''} 
                          onChange={(e) => updateVendorInfo('website', e.target.value)}
                          placeholder="https://acme.com"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeSection === 'client' && (
                <div className="space-y-4">
                  <div className="space-y-1 relative">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Bill To (Client) *</label>
                    <button
                      type="button"
                      onClick={() => setShowClientDropdown(!showClientDropdown)}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-left flex items-center justify-between hover:bg-gray-100 transition-colors"
                    >
                      {formData.client ? (
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
                            <User size={16} className="text-emerald-600" />
                          </div>
                          <div>
                            <p className="font-medium">{formData.client.name}</p>
                            <p className="text-xs text-gray-500">{formData.client.email}</p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400">Select a client...</span>
                      )}
                      <ChevronDown size={18} className="text-gray-400" />
                    </button>
                    
                    {showClientDropdown && (
                      <div className="absolute z-20 w-full mt-1 bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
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
                                <User size={18} className="text-gray-400 mt-0.5" />
                                <div>
                                  <p className="font-medium text-sm">{client.name}</p>
                                  <p className="text-xs text-gray-500">{client.email}</p>
                                  {client.phone && <p className="text-xs text-gray-400">{client.phone}</p>}
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {formData.client && (
                    <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                      <h4 className="font-semibold text-gray-900">Selected Client Details:</h4>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        {formData.client.address_line1 && (
                          <p className="flex items-center gap-2"><MapPin size={14} className="text-gray-400" /> {formData.client.address_line1}</p>
                        )}
                        {formData.client.city && (
                          <p className="flex items-center gap-2"><Building2 size={14} className="text-gray-400" /> {formData.client.city}{formData.client.state ? `, ${formData.client.state}` : ''} {formData.client.postal_code}</p>
                        )}
                        {formData.client.phone && (
                          <p className="flex items-center gap-2"><Phone size={14} className="text-gray-400" /> {formData.client.phone}</p>
                        )}
                        {formData.client.tax_id && (
                          <p className="flex items-center gap-2"><CreditCard size={14} className="text-gray-400" /> Tax ID: {formData.client.tax_id}</p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Invoice #</label>
                      <input
                        type="text"
                        value={formData.invoiceNumber}
                        onChange={(e) => setFormData(prev => ({ ...prev, invoiceNumber: e.target.value }))}
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 font-mono text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Currency</label>
                      <select
                        value={formData.currency}
                        onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm"
                      >
                        {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Issue Date</label>
                      <input
                        type="date"
                        value={formData.issueDate}
                        onChange={(e) => setFormData(prev => ({ ...prev, issueDate: e.target.value }))}
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Due Date</label>
                      <input
                        type="date"
                        value={formData.dueDate}
                        onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeSection === 'items' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-gray-900 flex items-center gap-2">
                      <FileCheck size={18} className="text-emerald-600" />
                      Services / Line Items
                    </h3>
                    <button
                      type="button"
                      onClick={addItem}
                      className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-xl flex items-center gap-1 transition-all shadow-md"
                      style={{ backgroundColor: '#10b981' }}
                    >
                      <Plus size={16} /> Add Item
                    </button>
                  </div>

                  <div className="border border-gray-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs sm:text-sm min-w-[600px]">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left font-bold text-gray-600 w-8"></th>
                            <th className="px-2 sm:px-3 py-2 sm:py-3 text-left font-bold text-gray-600">Description of Service</th>
                            <th className="px-2 sm:px-3 py-2 sm:py-3 text-center font-bold text-gray-600 w-16 sm:w-20">Qty</th>
                            <th className="px-2 sm:px-3 py-2 sm:py-3 text-right font-bold text-gray-600 w-24 sm:w-32">Unit Price</th>
                            <th className="px-2 sm:px-3 py-2 sm:py-3 text-center font-bold text-gray-600 w-16 sm:w-20">Tax %</th>
                            <th className="px-2 sm:px-3 py-2 sm:py-3 text-right font-bold text-gray-600 w-24 sm:w-32">Amount</th>
                            <th className="w-10"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {formData.items.map((item, index) => (
                            <tr key={index} className="border-t border-gray-100 hover:bg-gray-50 transition-colors">
                              <td className="px-1 sm:px-2 py-2">
                                <GripVertical size={14} className="text-gray-300 cursor-grab" />
                              </td>
                              <td className="px-1 sm:px-2 py-2">
                                <textarea
                                  placeholder="Web development services - 10 hours..."
                                  value={item.description}
                                  onChange={(e) => updateItem(index, 'description', e.target.value)}
                                  rows={2}
                                  className="w-full px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-gray-200 bg-white text-xs sm:text-sm resize-none"
                                />
                              </td>
                              <td className="px-1 sm:px-2 py-2">
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={item.quantity}
                                  onChange={(e) => updateItem(index, 'quantity', parseInt(e.target.value) || 0)}
                                  className="w-full px-1 sm:px-2 py-1.5 sm:py-2 rounded-lg border border-gray-200 bg-white text-sm text-center"
                                />
                              </td>
                              <td className="px-1 sm:px-2 py-2">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.unit_price}
                                  onChange={(e) => updateItem(index, 'unit_price', parseFloat(e.target.value) || 0)}
                                  className="w-full px-1 sm:px-2 py-1.5 sm:py-2 rounded-lg border border-gray-200 bg-white text-sm text-right"
                                />
                              </td>
                              <td className="px-1 sm:px-2 py-2">
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.01"
                                  value={item.tax_rate}
                                  onChange={(e) => updateItem(index, 'tax_rate', parseFloat(e.target.value) || 0)}
                                  className="w-full px-1 sm:px-2 py-1.5 sm:py-2 rounded-lg border border-gray-200 bg-white text-sm text-center"
                                />
                              </td>
                              <td className="px-2 sm:px-3 py-2 text-right font-semibold text-gray-700 text-xs sm:text-sm">
                                {formatCurrency(item.quantity * item.unit_price * (1 + item.tax_rate / 100))}
                              </td>
                              <td className="px-1 sm:px-2 py-2">
                                <button
                                  onClick={() => removeItem(index)}
                                  disabled={formData.items.length === 1}
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <div className="w-full sm:w-72 bg-gray-50 rounded-xl p-3 sm:p-4 space-y-2">
                      <div className="flex justify-between text-xs sm:text-sm">
                        <span className="text-gray-600">Subtotal</span>
                        <span className="font-medium">{formatCurrency(formData.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-xs sm:text-sm">
                        <span className="text-gray-600">Tax</span>
                        <span className="font-medium">{formatCurrency(formData.taxTotal)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs sm:text-sm text-gray-600">Discount</span>
                        <div className="flex items-center gap-1 sm:gap-2">
                          <span className="text-gray-400 text-xs">{formData.currency}</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={formData.discount}
                            onChange={(e) => setFormData(prev => ({ ...prev, discount: parseFloat(e.target.value) || 0 }))}
                            className="w-16 sm:w-24 px-1 sm:px-2 py-1 rounded-lg border border-gray-200 bg-white text-xs sm:text-sm text-right"
                          />
                        </div>
                      </div>
                      <div className="border-t border-gray-200 pt-2 flex justify-between">
                        <span className="font-bold text-gray-900 text-sm sm:text-base">Total</span>
                        <span className="font-black text-lg sm:text-xl" style={{ color: '#10b981' }}>
                          {formatCurrency(formData.total)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeSection === 'settings' && (
                <div className="space-y-4">
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Notes / Instructions</label>
                    <textarea
                      value={formData.notes}
                      onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Payment is due within 30 days. Thank you for your business!"
                      rows={4}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 resize-none text-sm"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Terms & Conditions</label>
                    <textarea
                      value={formData.terms}
                      onChange={(e) => setFormData(prev => ({ ...prev, terms: e.target.value }))}
                      rows={4}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 resize-none text-sm"
                    />
                  </div>

                  <div className="bg-amber-50 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle size={20} className="text-amber-600 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-amber-800">Invoice Tips</p>
                        <ul className="text-xs text-amber-700 mt-2 space-y-1">
                          <li>• Be specific with service descriptions</li>
                          <li>• Include tax rates for each item if applicable</li>
                          <li>• Preview invoice before sending to client</li>
                          <li>• Download or print for your records</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-3 sm:p-6 border-t border-gray-100 bg-gray-50 flex flex-wrap justify-end gap-2 sm:gap-3">
          <button
            onClick={onCancel}
            className="px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold text-gray-600 hover:bg-gray-100 transition-colors text-sm"
          >
            Cancel
          </button>
          <button
            onClick={() => handleSubmit('draft')}
            disabled={isSubmitting || !isFormValid}
            className="px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold text-gray-700 bg-gray-200 hover:bg-gray-300 transition-colors flex items-center gap-2 disabled:opacity-50 text-sm"
          >
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            Save Draft
          </button>
          <button
            onClick={() => { setShowPreview(true); }}
            disabled={!isFormValid}
            className="px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold text-emerald-700 bg-emerald-100 hover:bg-emerald-200 transition-colors flex items-center gap-2 disabled:opacity-50 text-sm"
          >
            <Eye size={16} /> Preview & Send
          </button>
          <button
            onClick={() => handleSubmit('sent')}
            disabled={isSubmitting || !isFormValid}
            className="px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-bold text-white shadow-lg flex items-center gap-2 disabled:opacity-50 transition-all text-sm"
            style={{ backgroundColor: '#10b981' }}
          >
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            Create & Send
          </button>
        </div>
      </motion.div>
    </div>
  );
}

interface InvoicePreviewFullProps {
  invoice: InvoiceFormData;
  client?: Client;
  vendorInfo: VendorInfo;
  formatCurrency: (amount: number) => string;
}

function InvoicePreviewFull({ invoice, client, vendorInfo, formatCurrency }: InvoicePreviewFullProps) {
  const vendor = vendorInfo || invoice.vendorInfo;
  
  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-lg">
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 p-6 sm:p-8 text-white">
        <div className="flex flex-col sm:flex-row justify-between gap-6">
          <div className="flex gap-4 sm:gap-6">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-white/10 backdrop-blur flex items-center justify-center flex-shrink-0">
              {invoice.companyInfo?.logo_data || invoice.companyInfo?.logo_url ? (
                <img 
                  src={invoice.companyInfo.logo_data || invoice.companyInfo.logo_url} 
                  alt="Logo" 
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <Building2 size={32} className="text-white/50" />
              )}
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black">{vendor?.companyName || 'Your Company'}</h1>
              {vendor?.contactPerson && (
                <p className="text-gray-300 mt-1">{vendor.contactPerson}</p>
              )}
              <div className="mt-3 space-y-1 text-sm text-gray-300">
                {vendor?.address && <p className="flex items-start gap-2"><MapPin size={14} className="mt-0.5 flex-shrink-0" /> {vendor.address}</p>}
                {vendor?.cityStateZip && <p className="pl-6">{vendor.cityStateZip}</p>}
                {vendor?.phone && <p className="flex items-center gap-2"><Phone size={14} /> {vendor.phone}</p>}
                {vendor?.email && <p className="flex items-center gap-2"><Mail size={14} /> {vendor.email}</p>}
                {vendor?.website && <p className="flex items-center gap-2"><Globe size={14} /> {vendor.website}</p>}
                {vendor?.taxId && <p className="flex items-center gap-2"><CreditCard size={14} /> Tax ID: {vendor.taxId}</p>}
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight" style={{ color: '#10b981' }}>INVOICE</h2>
            <p className="text-gray-400 font-mono text-sm mt-2">#{invoice.invoiceNumber}</p>
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 mb-8">
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Bill To</p>
            {client ? (
              <div className="space-y-1">
                <p className="font-bold text-lg text-gray-900">{client.name}</p>
                <p className="text-gray-600">{client.email}</p>
                {client.phone && <p className="text-gray-500 text-sm">{client.phone}</p>}
                {client.address_line1 && <p className="text-gray-500 text-sm">{client.address_line1}</p>}
                {(client.city || client.state || client.postal_code) && (
                  <p className="text-gray-500 text-sm">
                    {[client.city, client.state, client.postal_code].filter(Boolean).join(', ')}
                  </p>
                )}
                {client.country && <p className="text-gray-500 text-sm">{client.country}</p>}
                {client.tax_id && <p className="text-gray-400 text-xs mt-2">Tax ID: {client.tax_id}</p>}
              </div>
            ) : (
              <p className="text-gray-400 italic">No client selected</p>
            )}
          </div>
          <div className="text-left sm:text-right">
            <div className="space-y-2">
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Issue Date</p>
                <p className="font-semibold text-gray-900">{new Date(invoice.issueDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Due Date</p>
                <p className="font-bold text-rose-600">{new Date(invoice.dueDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Currency</p>
                <p className="font-semibold text-gray-900">{invoice.currency}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto mb-6">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b-2 border-gray-900">
                <th className="py-3 px-2 sm:px-4 text-left font-black text-gray-900">Description of Service</th>
                <th className="py-3 px-2 sm:px-4 text-center font-black text-gray-900">Qty</th>
                <th className="py-3 px-2 sm:px-4 text-right font-black text-gray-900">Unit Price</th>
                <th className="py-3 px-2 sm:px-4 text-center font-black text-gray-900">Tax</th>
                <th className="py-3 px-2 sm:px-4 text-right font-black text-gray-900">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.filter(i => i.description).map((item, i) => (
                <tr key={i} className="border-b border-gray-100">
                  <td className="py-3 px-2 sm:px-4 text-gray-700 whitespace-pre-wrap">{item.description}</td>
                  <td className="py-3 px-2 sm:px-4 text-center text-gray-600">{item.quantity}</td>
                  <td className="py-3 px-2 sm:px-4 text-right text-gray-600">{formatCurrency(item.unit_price)}</td>
                  <td className="py-3 px-2 sm:px-4 text-center text-gray-600">{item.tax_rate}%</td>
                  <td className="py-3 px-2 sm:px-4 text-right font-semibold text-gray-900">
                    {formatCurrency(item.quantity * item.unit_price * (1 + item.tax_rate / 100))}
                  </td>
                </tr>
              ))}
              {invoice.items.filter(i => i.description).length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-400 italic">No services listed</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end mb-6">
          <div className="w-full sm:w-72 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-medium text-gray-900">{formatCurrency(invoice.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Tax</span>
              <span className="font-medium text-gray-900">{formatCurrency(invoice.taxTotal)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between text-sm text-emerald-600">
                <span>Discount</span>
                <span>-{formatCurrency(invoice.discount)}</span>
              </div>
            )}
            <div className="flex justify-between font-black text-lg sm:text-xl border-t-2 border-gray-900 pt-2">
              <span className="text-gray-900">Total</span>
              <span style={{ color: '#10b981' }}>{formatCurrency(invoice.total)}</span>
            </div>
            <p className="text-right text-xs text-gray-500">{invoice.currency}</p>
          </div>
        </div>

        {(invoice.notes || invoice.terms) && (
          <div className="border-t border-gray-200 pt-6 space-y-4">
            {invoice.notes && (
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Notes</p>
                <p className="text-sm text-gray-600 whitespace-pre-wrap">{invoice.notes}</p>
              </div>
            )}
            {invoice.terms && (
              <div className="text-xs text-gray-400">
                <p className="font-bold text-gray-500 uppercase tracking-wider mb-1">Terms & Conditions</p>
                <p className="whitespace-pre-wrap">{invoice.terms}</p>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-gray-100 text-center">
          <p className="text-sm text-gray-500">Thank you for your business!</p>
          {vendor?.website && (
            <p className="text-xs text-gray-400 mt-1">{vendor.website}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default InvoiceFormModal;