import React, { useState, useEffect } from 'react';
import * as db from '../lib/db';
import { Plus, Pencil, Trash2, Calendar, FileText, User as UserIcon, DollarSign, X, ArrowLeft, Download, FileCheck, GripVertical } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface Employee {
  id: string;
  name?: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  address_line1?: string;
  position?: string;
  start_date?: string;
  salary?: number;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
  tax_rate: number;
  sort_order?: number;
}

export interface Invoice {
  id: string;
  client_name: string;
  amount: number;
  status: string;
  due_date: string;
  invoice_number?: string;
  issue_date?: string;
  subtotal?: number;
  tax_amount?: number;
  total_amount?: number;
  items?: InvoiceLineItem[];
}

export function EmployeesTab({ user, theme, t, formatCurrency }: any) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Employee>>({});

  useEffect(() => {
    fetchEmployees();
  }, [user.id]);

  const fetchEmployees = async () => {
    const data = await db.getEmployees(user.id);
    if (data) setEmployees(data);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.first_name && !formData.last_name) return;
    
    const employeeData = {
      ...formData,
      first_name: formData.first_name || '',
      last_name: formData.last_name || '',
      user_id: user.id as string,
    };
    
    if (formData.id) {
      await db.updateEmployee(formData.id, user.id, employeeData);
    } else {
      await db.createEmployee(employeeData);
    }
    setIsOpen(false);
    setFormData({});
    fetchEmployees();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t?.areYouSure || 'Are you sure?')) return;
    await db.deleteEmployee(id, user.id);
    fetchEmployees();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className={cn("text-2xl font-bold flex items-center gap-2", theme.text)}>
          <UserIcon className={theme.text} />
          Employees
        </h2>
        <button onClick={() => { setFormData({}); setIsOpen(true); }} className={cn("px-4 py-2 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2", theme.primary)}>
          <Plus size={20} /> Add Employee
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {employees.map(emp => (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} key={emp.id} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-2 relative overflow-hidden group">
            <div className={cn("absolute top-0 left-0 w-1 h-full", theme.primary)} />
            <h3 className="font-bold text-lg">{emp.first_name} {emp.last_name}</h3>
            {emp.email && <p className="text-gray-500 text-sm">{emp.email}</p>}
            {emp.phone && <p className="text-gray-500 text-sm">{emp.phone}</p>}
            {emp.position && <p className="text-gray-400 text-xs mt-1">{emp.position}</p>}
            {emp.salary && emp.salary > 0 && <p className={cn("font-bold text-lg mt-2", theme.text)}>{formatCurrency(emp.salary)} / year</p>}
            
            <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-100 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
              <button onClick={() => { setFormData(emp); setIsOpen(true); }} className="flex-1 flex justify-center py-2 bg-gray-50 text-gray-600 rounded-lg font-bold text-sm hover:bg-gray-100 transition-colors">
                <Pencil size={16} />
              </button>
              <button onClick={() => handleDelete(emp.id)} className="flex-1 flex justify-center py-2 bg-rose-50 text-rose-600 rounded-lg font-bold text-sm hover:bg-rose-100 transition-colors">
                <Trash2 size={16} />
              </button>
            </div>
          </motion.div>
        ))}
        {employees.length === 0 && (
          <div className="col-span-full py-12 text-center text-gray-400">
            <UserIcon size={48} className="mx-auto mb-4 opacity-20" />
            <p className="font-medium text-lg text-gray-500">No employees yet</p>
            <p className="text-sm">Add your first team member above.</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsOpen(false)} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50/50">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <UserIcon className={theme.text} size={24} />
                  {formData.id ? 'Edit Employee Info' : 'Add New Employee'}
                </h2>
                <button onClick={() => setIsOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-white hover:shadow-sm transition-all"><X size={20} /></button>
              </div>

              <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4 custom-scrollbar">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">First Name *</label>
                    <input type="text" required value={formData.first_name || ''} onChange={e => setFormData({...formData, first_name: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all placeholder:text-gray-300" placeholder="John" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Last Name *</label>
                    <input type="text" required value={formData.last_name || ''} onChange={e => setFormData({...formData, last_name: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all placeholder:text-gray-300" placeholder="Doe" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email</label>
                    <input type="email" value={formData.email || ''} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" placeholder="john@example.com" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Phone</label>
                    <input type="tel" value={formData.phone || ''} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" placeholder="+1 234 567 890" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Position</label>
                    <input type="text" value={formData.position || ''} onChange={e => setFormData({...formData, position: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" placeholder="Software Engineer" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Start Date</label>
                    <input type="date" value={formData.start_date || ''} onChange={e => setFormData({...formData, start_date: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Annual Salary</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">$</span>
                    <input type="number" step="0.01" value={formData.salary || ''} onChange={e => setFormData({...formData, salary: parseFloat(e.target.value)})} className="w-full pl-8 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" placeholder="0.00" />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Address</label>
                  <input type="text" value={formData.address_line1 || ''} onChange={e => setFormData({...formData, address_line1: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" placeholder="123 Main St, City, Country" />
                </div>
                
                <div className="pt-4">
                  <button type="submit" className={cn("w-full py-4 rounded-xl font-bold text-white shadow-lg mt-2 transition-all hover:-translate-y-0.5", theme.primary, theme.shadow)}>
                    {formData.id ? 'Save Changes' : 'Create Employee Profile'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function InvoicesTab({ user, theme, t, formatCurrency }: any) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Invoice>>({ 
    status: 'pending',
    items: [{ description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0, sort_order: 0 }]
  });
  const [viewMode, setViewMode] = useState<'list' | 'preview'>('list');
  const [previewInvoice, setPreviewInvoice] = useState<Partial<Invoice> | null>(null);

  useEffect(() => {
    fetchInvoices();
  }, [user.id]);

  const fetchInvoices = async () => {
    const data = await db.getInvoices(user.id);
    if (data) setInvoices(data);
  };

  const calculateSubtotal = () => {
    return (formData.items || []).reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
  };

  const calculateTax = () => {
    return (formData.items || []).reduce((sum, item) => sum + (item.quantity * item.unit_price * item.tax_rate / 100), 0);
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTax();
  };

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...(formData.items || [])];
    newItems[index] = { ...newItems[index], [field]: value };
    if (field === 'quantity' || field === 'unit_price') {
      newItems[index].amount = newItems[index].quantity * newItems[index].unit_price;
    }
    setFormData({ ...formData, items: newItems });
  };

  const addItem = () => {
    setFormData({ 
      ...formData, 
      items: [...(formData.items || []), { description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0, sort_order: formData.items?.length || 0 }] 
    });
  };

  const removeItem = (index: number) => {
    if ((formData.items?.length || 0) > 1) {
      const newItems = [...(formData.items || [])];
      newItems.splice(index, 1);
      setFormData({ ...formData, items: newItems });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.client_name) return;
    
    const invoiceData = {
      ...formData,
      invoice_number: formData.invoice_number || `INV-${Date.now()}`,
      subtotal: calculateSubtotal(),
      tax_amount: calculateTax(),
      total_amount: calculateTotal(),
      user_id: user.id as string,
    };
    
    if (formData.id) {
      const { id: _id, ...updates } = invoiceData;
      await db.updateInvoice(formData.id, updates);
    } else {
      await db.insertInvoice(invoiceData);
    }
    setIsOpen(false);
    setFormData({ status: 'pending', items: [{ description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0, sort_order: 0 }] });
    fetchInvoices();
  };

  const handleGenerateAndPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.client_name) return;
    
    const invoiceData = {
      ...formData,
      subtotal: calculateSubtotal(),
      tax_amount: calculateTax(),
      total_amount: calculateTotal(),
      invoice_number: formData.invoice_number || `INV-${Date.now()}`,
      issue_date: formData.issue_date || new Date().toISOString().split('T')[0],
      due_date: formData.due_date || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      user_id: user.id as string,
    };
    
    if (formData.id) {
      const { id: _id, ...updates } = invoiceData;
      await db.updateInvoice(formData.id, updates);
    } else {
      await db.insertInvoice(invoiceData);
    }
    
    setPreviewInvoice(invoiceData);
    setViewMode('preview');
    fetchInvoices();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t?.areYouSure || 'Are you sure?')) return;
    await db.deleteInvoice(id);
    fetchInvoices();
  };

  const toggleStatus = async (invoice: Invoice, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const newStatus = invoice.status === 'paid' ? 'pending' : 'paid';
    await db.updateInvoice(invoice.id, { status: newStatus });
    fetchInvoices();
  };

  if (viewMode === 'preview' && previewInvoice) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button onClick={() => { setViewMode('list'); setPreviewInvoice(null); setIsOpen(false); setFormData({ status: 'pending', items: [{ description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0, sort_order: 0 }] }); }} className="flex items-center gap-2 text-gray-600 hover:text-gray-900 font-medium">
            <ArrowLeft size={20} /> Back to Invoices
          </button>
          <button onClick={() => window.print()} className={cn("px-4 py-2 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2", theme.primary)}>
            <Download size={20} /> Download
          </button>
        </div>
        
        <div className="bg-white p-8 rounded-2xl shadow-lg border max-w-2xl mx-auto">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h1 className="text-3xl font-black text-emerald-600">INVOICE</h1>
              <p className="text-gray-500 mt-1">#{previewInvoice.invoice_number}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-lg">{previewInvoice.client_name}</p>
              <p className="text-sm text-gray-500">Issue: {previewInvoice.issue_date}</p>
              <p className="text-sm text-gray-500">Due: {previewInvoice.due_date}</p>
            </div>
          </div>
          
          <table className="w-full mb-6">
            <thead>
              <tr className="border-b-2 border-gray-200">
                <th className="text-left py-3 text-gray-600 font-bold">Description</th>
                <th className="text-center py-3 text-gray-600 font-bold">Qty</th>
                <th className="text-right py-3 text-gray-600 font-bold">Unit Price</th>
                <th className="text-right py-3 text-gray-600 font-bold">Tax %</th>
                <th className="text-right py-3 text-gray-600 font-bold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(previewInvoice.items || []).filter(i => i.description).map((item, i) => (
                <tr key={i} className="border-b border-gray-100">
                  <td className="py-3">{item.description}</td>
                  <td className="py-3 text-center">{item.quantity}</td>
                  <td className="py-3 text-right">{formatCurrency(item.unit_price)}</td>
                  <td className="py-3 text-right">{item.tax_rate}%</td>
                  <td className="py-3 text-right font-medium">{formatCurrency(item.quantity * item.unit_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          
          <div className="flex justify-end">
            <div className="w-64 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium">{formatCurrency(previewInvoice.subtotal || 0)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Tax</span>
                <span className="font-medium">{formatCurrency(previewInvoice.tax_amount || 0)}</span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="font-bold">Total</span>
                <span className="font-black text-xl text-emerald-600">{formatCurrency(previewInvoice.total_amount || 0)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className={cn("text-2xl font-bold flex items-center gap-2", theme.text)}>
          <FileText className={theme.text} />
          Invoices
        </h2>
        <button onClick={() => { setFormData({ status: 'pending', items: [{ description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0, sort_order: 0 }] }); setIsOpen(true); }} className={cn("px-4 py-2 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2", theme.primary)}>
          <Plus size={20} /> Create Invoice
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {invoices.map(inv => (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} key={inv.id} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-2 relative group overflow-hidden">
            <div className={cn("absolute top-0 left-0 w-1 h-full", inv.status === 'paid' ? 'bg-emerald-500' : 'bg-amber-400')} />
            <div className="flex items-center justify-between">
              <span className={cn("px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider", inv.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}>
                {inv.status}
              </span>
              {inv.due_date && <span className="text-xs text-gray-500 font-medium flex items-center gap-1"><Calendar size={12}/> Due: {new Date(inv.due_date).toLocaleDateString()}</span>}
            </div>
            
            <h3 className="font-bold text-lg mt-2">{inv.client_name}</h3>
            <p className={cn("font-black text-3xl mt-1 tracking-tight", theme.text)}>{formatCurrency(inv.total_amount || inv.amount || 0)}</p>
            
            <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-100 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
              <button onClick={(e) => toggleStatus(inv, e)} className={cn("flex-1 text-center py-2 rounded-lg font-bold text-sm transition-colors", inv.status === 'paid' ? 'bg-amber-50 text-amber-600 hover:bg-amber-100' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100')}>{inv.status === 'paid' ? 'Mark Pending' : 'Mark Paid'}</button>
              <button title="Edit" onClick={() => { setFormData({...inv, items: inv.items || [{ description: '', quantity: 1, unit_price: 0, amount: 0, tax_rate: 0, sort_order: 0 }]}); setIsOpen(true); }} className="flex-none px-4 py-2 bg-gray-50 text-gray-600 rounded-lg font-bold text-sm hover:bg-gray-200 transition-colors"><Pencil size={18} /></button>
              <button title="Delete" onClick={() => handleDelete(inv.id)} className="flex-none px-4 py-2 bg-rose-50 text-rose-600 rounded-lg font-bold text-sm hover:bg-rose-100 transition-colors"><Trash2 size={18} /></button>
            </div>
          </motion.div>
        ))}
        {invoices.length === 0 && (
          <div className="col-span-full py-12 text-center text-gray-400">
            <FileText size={48} className="mx-auto mb-4 opacity-20" />
            <p className="font-medium text-lg text-gray-500">No invoices generated yet</p>
            <p className="text-sm">Create an invoice from your first client.</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsOpen(false)} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden max-h-[95vh] flex flex-col">
              <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-100 bg-gray-50/50">
                <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                  <FileText className={theme.text} size={24} />
                  {formData.id ? 'Edit Invoice' : 'Create New Invoice'}
                </h2>
                <button onClick={() => setIsOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-white hover:shadow-sm transition-all"><X size={20} /></button>
              </div>

              <form onSubmit={handleSave} className="p-4 sm:p-6 overflow-y-auto space-y-4 custom-scrollbar">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Invoice Number</label>
                    <input type="text" value={formData.invoice_number || ''} onChange={e => setFormData({...formData, invoice_number: e.target.value})} className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" placeholder="INV-001" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Client Name *</label>
                    <input type="text" required value={formData.client_name || ''} onChange={e => setFormData({...formData, client_name: e.target.value})} className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" placeholder="Acme Corp." />
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Issue Date</label>
                    <input type="date" value={formData.issue_date || ''} onChange={e => setFormData({...formData, issue_date: e.target.value})} className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Due Date</label>
                    <input type="date" value={formData.due_date || ''} onChange={e => setFormData({...formData, due_date: e.target.value})} className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Status</label>
                    <select value={formData.status || 'pending'} onChange={e => setFormData({...formData, status: e.target.value})} className="w-full px-3 sm:px-4 py-2 sm:py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 outline-none transition-all font-medium text-sm">
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="overdue">Overdue</option>
                    </select>
                  </div>
                </div>
                
                {/* Line Items Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                      <FileCheck size={16} className="text-emerald-600" />
                      Line Items
                    </h3>
                    <button type="button" onClick={addItem} className="px-3 py-1.5 text-xs font-semibold text-white rounded-lg flex items-center gap-1 transition-all shadow-sm" style={{ backgroundColor: '#10b981' }}>
                      <Plus size={14} /> Add Item
                    </button>
                  </div>

                  <div className="border border-gray-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs sm:text-sm min-w-[500px]">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-2 py-2 text-left font-bold text-gray-600 w-8"></th>
                            <th className="px-2 py-2 text-left font-bold text-gray-600">Description</th>
                            <th className="px-2 py-2 text-center font-bold text-gray-600 w-16">Qty</th>
                            <th className="px-2 py-2 text-right font-bold text-gray-600 w-24">Unit Price</th>
                            <th className="px-2 py-2 text-center font-bold text-gray-600 w-16">Tax %</th>
                            <th className="px-2 py-2 text-right font-bold text-gray-600 w-24">Amount</th>
                            <th className="w-10"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {(formData.items || []).map((item, index) => (
                            <tr key={index} className="border-t border-gray-100">
                              <td className="px-1 py-2">
                                <GripVertical size={14} className="text-gray-300 cursor-grab" />
                              </td>
                              <td className="px-1 py-2">
                                <textarea
                                  placeholder="Service description..."
                                  value={item.description}
                                  onChange={(e) => updateItem(index, 'description', e.target.value)}
                                  rows={2}
                                  className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-xs resize-none"
                                />
                              </td>
                              <td className="px-1 py-2">
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={item.quantity}
                                  onChange={(e) => updateItem(index, 'quantity', parseInt(e.target.value) || 0)}
                                  className="w-full px-1 py-1.5 rounded-lg border border-gray-200 bg-white text-sm text-center"
                                />
                              </td>
                              <td className="px-1 py-2">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.unit_price}
                                  onChange={(e) => updateItem(index, 'unit_price', parseFloat(e.target.value) || 0)}
                                  className="w-full px-1 py-1.5 rounded-lg border border-gray-200 bg-white text-sm text-right"
                                />
                              </td>
                              <td className="px-1 py-2">
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.01"
                                  value={item.tax_rate}
                                  onChange={(e) => updateItem(index, 'tax_rate', parseFloat(e.target.value) || 0)}
                                  className="w-full px-1 py-1.5 rounded-lg border border-gray-200 bg-white text-sm text-center"
                                />
                              </td>
                              <td className="px-2 py-2 text-right font-semibold text-gray-700 text-xs sm:text-sm">
                                {formatCurrency(item.quantity * item.unit_price * (1 + item.tax_rate / 100))}
                              </td>
                              <td className="px-1 py-2">
                                <button
                                  type="button"
                                  onClick={() => removeItem(index)}
                                  disabled={(formData.items?.length || 0) === 1}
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
                    <div className="w-56 sm:w-64 bg-gray-50 rounded-xl p-3 sm:p-4 space-y-2">
                      <div className="flex justify-between text-xs sm:text-sm">
                        <span className="text-gray-600">Subtotal</span>
                        <span className="font-medium">{formatCurrency(calculateSubtotal())}</span>
                      </div>
                      <div className="flex justify-between text-xs sm:text-sm">
                        <span className="text-gray-600">Tax</span>
                        <span className="font-medium">{formatCurrency(calculateTax())}</span>
                      </div>
                      <div className="border-t border-gray-200 pt-2 flex justify-between">
                        <span className="font-bold text-gray-900 text-sm sm:text-base">Total</span>
                        <span className="font-black text-lg sm:text-xl" style={{ color: '#10b981' }}>
                          {formatCurrency(calculateTotal())}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="flex gap-3 pt-2">
                  <button type="submit" className={cn("flex-1 py-3 sm:py-4 rounded-xl font-bold text-white shadow-lg transition-all hover:-translate-y-0.5", theme.primary, theme.shadow)}>
                    Save as Draft
                  </button>
                  <button type="button" onClick={handleGenerateAndPreview} className={cn("flex-1 py-3 sm:py-4 rounded-xl font-bold text-white shadow-lg transition-all hover:-translate-y-0.5", theme.primary, theme.shadow)}>
                    Generate & Preview
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PayrollTab({ user, theme, t, formatCurrency }: any) {
  const [employees, setEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    fetchEmployees();
  }, [user.id]);

  const fetchEmployees = async () => {
    const data = await db.getEmployees(user.id);
    if (data) setEmployees(data);
  };

  const totalPayroll = employees.reduce((sum, emp) => sum + (emp.salary || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className={cn("text-2xl font-bold flex items-center gap-2", theme.text)}>
          <DollarSign className={theme.text} />
          Payroll Overview
        </h2>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-2 relative overflow-hidden group">
        <div className={cn("absolute top-0 left-0 w-1 h-full bg-indigo-500")} />
        <h3 className="font-bold text-lg text-gray-500">Total Monthly Payroll</h3>
        <p className={cn("font-black text-4xl mt-1 tracking-tight", theme.text)}>{formatCurrency(totalPayroll)}</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 text-sm font-bold uppercase tracking-wider">
            <tr>
              <th className="px-6 py-4">Employee</th>
              <th className="px-6 py-4">Role / Contact</th>
              <th className="px-6 py-4 text-right">Monthly Salary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {employees.map(emp => (
              <tr key={emp.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4">
                  <p className="font-bold text-gray-900">{emp.name || `${emp.first_name} ${emp.last_name}`.trim()}</p>
                </td>
                <td className="px-6 py-4">
                  <p className="text-sm text-gray-600">{emp.email || emp.phone || '-'}</p>
                </td>
                <td className="px-6 py-4 text-right">
                  <p className={cn("font-bold", theme.text)}>{formatCurrency(emp.salary || 0)}</p>
                </td>
              </tr>
            ))}
            {employees.length === 0 && (
              <tr>
                <td colSpan={3} className="px-6 py-12 text-center text-gray-400">
                  <p>No employees configured for payroll.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
