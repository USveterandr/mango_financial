import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Trash2, Calculator, Receipt, Save, Send, User, FileText, Settings } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Invoice, InvoiceItem, Client } from '../../../invoicing';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { InvoicePDF } from './InvoicePDF';
import { ClientManager } from './ClientManager';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface InvoiceFormProps {
  userId: string;
  clients: Client[];
  onClientsUpdated: () => void;
  onSave: (invoice: Partial<Invoice>) => void;
  onSend: (invoice: Partial<Invoice>) => void;
  currencySymbol: string;
  theme: any;
  t: any;
}

export function InvoiceForm({ userId, clients, onClientsUpdated, onSave, onSend, currencySymbol, theme, t }: InvoiceFormProps) {
  const [clientId, setClientId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState(`INV-${Date.now().toString().slice(-6)}`);
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [showClientManager, setShowClientManager] = useState(false);
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: crypto.randomUUID(), description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0 }
  ]);

  // Real-time Calculations
  const totals = useMemo(() => {
    return items.reduce((acc, item) => {
      const itemSubtotal = item.quantity * item.unit_price;
      const itemTax = itemSubtotal * (item.tax_rate / 100);
      return {
        subtotal: acc.subtotal + itemSubtotal,
        tax: acc.tax + itemTax,
        total: acc.total + itemSubtotal + itemTax
      };
    }, { subtotal: 0, tax: 0, total: 0 });
  }, [items]);

  const addItem = () => {
    setItems([...items, { 
      id: crypto.randomUUID(), 
      description: '', 
      quantity: 1, 
      unit_price: 0, 
      amount: 0, 
      tax_rate: 0 
    }]);
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const updateItem = (id: string, updates: Partial<InvoiceItem>) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const newItem = { ...item, ...updates };
        newItem.amount = newItem.quantity * newItem.unit_price;
        return newItem;
      }
      return item;
    }));
  };

  const handleSubmit = (action: 'save' | 'send') => {
    const invoiceData: Partial<Invoice> = {
      client_id: clientId,
      invoice_number: invoiceNumber,
      issue_date: issueDate,
      due_date: dueDate,
      notes,
      items,
      subtotal: totals.subtotal,
      tax_amount: totals.tax,
      total_amount: totals.total,
      currency: currencySymbol === '$' ? 'USD' : 'EUR' // Fallback logic
    };

    if (action === 'save') onSave(invoiceData);
    return invoiceData;
  };

  const activeClient = clients.find(c => c.id === clientId);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-gray-100 dark:border-slate-800 shadow-xl space-y-8">
      {/* Client Management Toggle */}
      <div className="flex gap-4">
        <button 
          onClick={() => setShowClientManager(!showClientManager)}
          className={cn("flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all", showClientManager ? "bg-gray-100" : theme.bg, theme.text)}
        >
          <Settings size={14} /> {showClientManager ? "Back to Form" : "Manage Clients"}
        </button>
      </div>

      {showClientManager ? (
        <ClientManager 
          userId={userId} 
          clients={clients} 
          onClientsUpdated={onClientsUpdated} 
          theme={theme} 
          t={t} 
        />
      ) : (
        <>
      {/* Header Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Select Client</label>
            <div className="relative">
              <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <select 
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-slate-800 rounded-2xl border-none focus:ring-2 focus:ring-emerald-500/20 outline-none appearance-none font-bold text-sm"
              >
                <option value="">Choose a client...</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Issue Date</label>
              <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full px-4 py-3 bg-gray-50 dark:bg-slate-800 rounded-2xl border-none text-sm font-bold" />
            </div>
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Due Date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full px-4 py-3 bg-gray-50 dark:bg-slate-800 rounded-2xl border-none text-sm font-bold" />
            </div>
          </div>
        </div>
        
        <div className="space-y-4">
          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Invoice Number</label>
            <input 
              type="text" 
              value={invoiceNumber} 
              onChange={(e) => setInvoiceNumber(e.target.value)} 
              className="w-full px-4 py-3 bg-gray-50 dark:bg-slate-800 rounded-2xl border-none font-black text-emerald-600 dark:text-emerald-400"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Private Notes</label>
            <textarea 
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instructions or thank you note..."
              className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-800 rounded-2xl border-none text-sm min-h-[80px]"
            />
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h4 className="font-black text-gray-900 dark:text-white flex items-center gap-2">
            <Receipt size={20} className="text-emerald-500" />
            Line Items
          </h4>
          <button 
            onClick={addItem}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all active:scale-95", theme.bg, theme.text)}
          >
            <Plus size={14} /> Add Item
          </button>
        </div>

        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {items.map((item, index) => (
              <motion.div 
                key={item.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="p-4 bg-gray-50 dark:bg-slate-800/50 rounded-2xl border border-gray-100 dark:border-slate-800 grid grid-cols-12 gap-4 items-center group"
              >
                <div className="col-span-12 md:col-span-5">
                  <input 
                    placeholder="Description of service/product"
                    value={item.description}
                    onChange={(e) => updateItem(item.id, { description: e.target.value })}
                    className="w-full bg-transparent border-none font-bold text-sm focus:ring-0"
                  />
                </div>
                <div className="col-span-4 md:col-span-2">
                  <div className="flex flex-col">
                    <span className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter mb-1">Qty</span>
                    <input 
                      type="number" 
                      value={item.quantity}
                      onChange={(e) => updateItem(item.id, { quantity: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white dark:bg-slate-800 px-2 py-1.5 rounded-lg border-none text-xs font-bold"
                    />
                  </div>
                </div>
                <div className="col-span-4 md:col-span-2">
                  <div className="flex flex-col">
                    <span className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter mb-1">Price ({currencySymbol})</span>
                    <input 
                      type="number" 
                      value={item.unit_price}
                      onChange={(e) => updateItem(item.id, { unit_price: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white dark:bg-slate-800 px-2 py-1.5 rounded-lg border-none text-xs font-bold"
                    />
                  </div>
                </div>
                <div className="col-span-3 md:col-span-2 text-right">
                  <p className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter mb-1">Amount</p>
                  <p className="text-sm font-black text-gray-900 dark:text-white">
                    {currencySymbol}{(item.quantity * item.unit_price).toLocaleString()}
                  </p>
                </div>
                <div className="col-span-1 flex justify-end">
                  <button 
                    onClick={() => removeItem(item.id)}
                    className="p-2 text-gray-300 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Totals Section */}
      <div className="flex flex-col md:flex-row gap-6 items-start justify-between pt-6 border-t border-gray-100 dark:border-slate-800">
        <div className="flex gap-3">
          <PDFDownloadLink 
            document={<InvoicePDF invoice={handleSubmit('save')} client={activeClient} currencySymbol={currencySymbol} />} 
            fileName={`${invoiceNumber}.pdf`}
          >
            {({ loading }) => (
              <button className="flex items-center gap-2 px-6 py-3 bg-blue-50 text-blue-600 font-bold rounded-2xl hover:bg-blue-100 transition-all">
                <FileText size={18} /> {loading ? 'Preparing...' : 'Preview PDF'}
              </button>
            )}
          </PDFDownloadLink>
          
          <button 
            onClick={() => onSave(handleSubmit('save'))}
            className="flex items-center gap-2 px-6 py-3 bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 font-bold rounded-2xl transition-all"
          >
            <Save size={18} /> Save Draft
          </button>
          <button 
            onClick={() => onSend(handleSubmit('save'))}
            className={cn("flex items-center gap-2 px-8 py-3 text-white font-black rounded-2xl shadow-lg transition-all active:scale-95", theme.primary, theme.shadow)}
          >
            <Send size={18} /> Send Invoice
          </button>
        </div>

        <div className="w-full md:w-64 space-y-2 p-6 bg-gray-50 dark:bg-slate-800/50 rounded-3xl border border-gray-100 dark:border-slate-800">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500 font-medium">Subtotal</span>
            <span className="font-bold text-gray-900 dark:text-white">{currencySymbol}{totals.subtotal.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500 font-medium">Tax</span>
            <span className="font-bold text-gray-900 dark:text-white">{currencySymbol}{totals.tax.toLocaleString()}</span>
          </div>
          <div className="pt-2 border-t border-gray-200 dark:border-slate-700 flex justify-between items-center">
            <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Total Amount</span>
            <span className={cn("text-xl font-black", theme.text)}>{currencySymbol}{totals.total.toLocaleString()}</span>
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
}