import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, Check, Loader2, Upload, FileText, User, Mail, Phone, MapPin, 
  Calendar, DollarSign, Briefcase, Building, CreditCard, AlertCircle,
  FileUp, IdCard, Eye, EyeOff, Download, Trash2, ChevronDown
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface EmployeeFormData {
  id?: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  date_of_birth?: string;
  position?: string;
  department?: string;
  employment_type?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
  salary?: number;
  pay_frequency?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  notes?: string;
  resume_data?: string;
  resume_name?: string;
  id_document_data?: string;
  id_document_name?: string;
}

interface EmployeeFormModalProps {
  employee?: Partial<EmployeeFormData>;
  onSave: (data: EmployeeFormData, resumeFile?: File, idFile?: File) => void;
  onClose: () => void;
  theme: any;
  t?: any;
}

const EMPLOYMENT_TYPES = ['full-time', 'part-time', 'contractor', 'temporary'];
const EMPLOYMENT_STATUSES = ['active', 'inactive', 'terminated', 'on-leave'];
const PAY_FREQUENCIES = ['weekly', 'bi-weekly', 'monthly', 'quarterly'];
const DEPARTMENTS = ['Administration', 'Finance', 'Human Resources', 'IT', 'Marketing', 'Operations', 'Sales', 'Support', 'Other'];

export function EmployeeFormModal({ employee, onSave, onClose, theme, t }: EmployeeFormModalProps) {
  const [formData, setFormData] = useState<Partial<EmployeeFormData>>(employee || {});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [idFile, setIdFile] = useState<File | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState<'personal' | 'employment' | 'documents'>('personal');
  const [dragActive, setDragActive] = useState<'resume' | 'id' | null>(null);

  const resumeInputRef = useRef<HTMLInputElement>(null);
  const idInputRef = useRef<HTMLInputElement>(null);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.first_name || !formData.last_name) return;
    
    setIsSubmitting(true);
    try {
      await onSave(formData as EmployeeFormData, resumeFile || undefined, idFile || undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateField = (field: keyof EmployeeFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleFileChange = async (type: 'resume' | 'id', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (type === 'resume') {
      setResumeFile(file);
      updateField('resume_name', file.name);
    } else {
      setIdFile(file);
      updateField('id_document_name', file.name);
    }
  };

  const handleDrop = async (type: 'resume' | 'id', e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(null);
    
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (type === 'resume') {
      if (!file.name.match(/\.(pdf|doc|docx)$/i)) {
        alert('Resume must be PDF or Word document');
        return;
      }
      setResumeFile(file);
      updateField('resume_name', file.name);
    } else {
      if (!file.type.startsWith('image/') && !file.name.match(/\.(pdf)$/i)) {
        alert('ID must be image or PDF');
        return;
      }
      setIdFile(file);
      updateField('id_document_name', file.name);
    }
  };

  const removeFile = (type: 'resume' | 'id') => {
    if (type === 'resume') {
      setResumeFile(null);
      updateField('resume_data', undefined);
      updateField('resume_name', undefined);
      if (resumeInputRef.current) resumeInputRef.current.value = '';
    } else {
      setIdFile(null);
      updateField('id_document_data', undefined);
      updateField('id_document_name', undefined);
      if (idInputRef.current) idInputRef.current.value = '';
    }
  };

  const Tabs = () => (
    <div className="flex border-b border-gray-200 mb-6">
      {[
        { key: 'personal', label: 'Personal', icon: User },
        { key: 'employment', label: 'Employment', icon: Briefcase },
        { key: 'documents', label: 'Documents', icon: FileText },
      ].map(tab => (
        <button
          key={tab.key}
          onClick={() => setActiveTab(tab.key as any)}
          className={cn(
            "flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors",
            activeTab === tab.key 
              ? "border-emerald-500 text-emerald-600" 
              : "border-transparent text-gray-500 hover:text-gray-700"
          )}
        >
          <tab.icon size={16} />
          {tab.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }} 
        animate={{ opacity: 1 }} 
        exit={{ opacity: 0 }} 
        onClick={onClose} 
        className="absolute inset-0 bg-black/40 backdrop-blur-sm" 
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }} 
        animate={{ opacity: 1, scale: 1, y: 0 }} 
        exit={{ opacity: 0, scale: 0.95, y: 20 }} 
        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gradient-to-r from-emerald-50 to-white">
          <h2 className="text-xl font-black flex items-center gap-2 text-gray-900">
            <User size={24} className="text-emerald-600" />
            {formData.id ? 'Edit Employee' : 'Add New Employee'}
          </h2>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-all">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          <Tabs />

          {activeTab === 'personal' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">First Name *</label>
                  <input 
                    type="text" 
                    required 
                    value={formData.first_name || ''} 
                    onChange={e => updateField('first_name', e.target.value)} 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                    placeholder="John"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Last Name *</label>
                  <input 
                    type="text" 
                    required 
                    value={formData.last_name || ''} 
                    onChange={e => updateField('last_name', e.target.value)} 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                    placeholder="Smith"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                      type="email" 
                      value={formData.email || ''} 
                      onChange={e => updateField('email', e.target.value)} 
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                      placeholder="john.smith@company.com"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Phone</label>
                  <div className="relative">
                    <Phone size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                      type="tel" 
                      value={formData.phone || ''} 
                      onChange={e => updateField('phone', e.target.value)} 
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                      placeholder="+1 (555) 123-4567"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Date of Birth</label>
                <div className="relative">
                  <Calendar size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input 
                    type="date" 
                    value={formData.date_of_birth || ''} 
                    onChange={e => updateField('date_of_birth', e.target.value)} 
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Street Address</label>
                <div className="relative">
                  <MapPin size={16} className="absolute left-4 top-3 text-gray-400" />
                  <input 
                    type="text" 
                    value={formData.address_line1 || ''} 
                    onChange={e => updateField('address_line1', e.target.value)} 
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                    placeholder="123 Main Street"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Apartment, Suite, etc.</label>
                <input 
                  type="text" 
                  value={formData.address_line2 || ''} 
                  onChange={e => updateField('address_line2', e.target.value)} 
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                  placeholder="Apt 4B"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">City</label>
                  <input 
                    type="text" 
                    value={formData.city || ''} 
                    onChange={e => updateField('city', e.target.value)} 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                    placeholder="San Francisco"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">State</label>
                  <input 
                    type="text" 
                    value={formData.state || ''} 
                    onChange={e => updateField('state', e.target.value)} 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                    placeholder="CA"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">ZIP</label>
                  <input 
                    type="text" 
                    value={formData.postal_code || ''} 
                    onChange={e => updateField('postal_code', e.target.value)} 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                    placeholder="94102"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Country</label>
                <select 
                  value={formData.country || 'United States'} 
                  onChange={e => updateField('country', e.target.value)} 
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                >
                  <option value="United States">United States</option>
                  <option value="Canada">Canada</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="Australia">Australia</option>
                  <option value="Germany">Germany</option>
                  <option value="France">France</option>
                  <option value="Spain">Spain</option>
                  <option value="Mexico">Mexico</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          )}

          {activeTab === 'employment' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Position / Job Title</label>
                  <div className="relative">
                    <Briefcase size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                      type="text" 
                      value={formData.position || ''} 
                      onChange={e => updateField('position', e.target.value)} 
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                      placeholder="Software Engineer"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Department</label>
                  <div className="relative">
                    <Building size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <select 
                      value={formData.department || ''} 
                      onChange={e => updateField('department', e.target.value)} 
                      className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all appearance-none"
                    >
                      <option value="">Select department...</option>
                      {DEPARTMENTS.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Employment Type</label>
                  <select 
                    value={formData.employment_type || 'full-time'} 
                    onChange={e => updateField('employment_type', e.target.value)} 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                  >
                    {EMPLOYMENT_TYPES.map(type => (
                      <option key={type} value={type}>{type.charAt(0).toUpperCase() + type.slice(1).replace('-', ' ')}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Status</label>
                  <select 
                    value={formData.status || 'active'} 
                    onChange={e => updateField('status', e.target.value)} 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                  >
                    {EMPLOYMENT_STATUSES.map(status => (
                      <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1).replace('-', ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Start Date</label>
                  <div className="relative">
                    <Calendar size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                      type="date" 
                      value={formData.start_date || ''} 
                      onChange={e => updateField('start_date', e.target.value)} 
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">End Date</label>
                  <div className="relative">
                    <Calendar size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                      type="date" 
                      value={formData.end_date || ''} 
                      onChange={e => updateField('end_date', e.target.value)} 
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Salary / Wage</label>
                  <div className="relative">
                    <DollarSign size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                      type="number" 
                      step="0.01" 
                      min="0" 
                      value={formData.salary || ''} 
                      onChange={e => updateField('salary', parseFloat(e.target.value) || undefined)} 
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                      placeholder="75,000.00"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Pay Frequency</label>
                  <select 
                    value={formData.pay_frequency || 'monthly'} 
                    onChange={e => updateField('pay_frequency', e.target.value)} 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                  >
                    {PAY_FREQUENCIES.map(freq => (
                      <option key={freq} value={freq}>{freq.charAt(0).toUpperCase() + freq.slice(1).replace('-', ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4 mt-4">
                <h4 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                  <AlertCircle size={16} className="text-amber-500" />
                  Emergency Contact
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Contact Name</label>
                    <input 
                      type="text" 
                      value={formData.emergency_contact_name || ''} 
                      onChange={e => updateField('emergency_contact_name', e.target.value)} 
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                      placeholder="Jane Smith"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Contact Phone</label>
                    <div className="relative">
                      <Phone size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input 
                        type="tel" 
                        value={formData.emergency_contact_phone || ''} 
                        onChange={e => updateField('emergency_contact_phone', e.target.value)} 
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all" 
                        placeholder="+1 (555) 987-6543"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Notes</label>
                <textarea 
                  value={formData.notes || ''} 
                  onChange={e => updateField('notes', e.target.value)} 
                  rows={3} 
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all resize-none" 
                  placeholder="Additional notes about this employee..."
                />
              </div>
            </div>
          )}

          {activeTab === 'documents' && (
            <div className="space-y-6">
              <div className="bg-blue-50 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle size={20} className="text-blue-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-blue-800">Document Upload</p>
                    <p className="text-xs text-blue-700 mt-1">Upload employee resume and ID documents for record keeping. All files are stored securely.</p>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Resume / CV</label>
                
                {(resumeFile || formData.resume_name) ? (
                  <div className="flex items-center justify-between p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                        <FileText size={20} className="text-emerald-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{resumeFile?.name || formData.resume_name}</p>
                        <p className="text-xs text-gray-500">{resumeFile ? `${(resumeFile.size / 1024).toFixed(1)} KB` : 'Previously uploaded'}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        type="button"
                        onClick={() => removeFile('resume')}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={cn(
                      "border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer",
                      dragActive === 'resume' ? "border-emerald-400 bg-emerald-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                    )}
                    onDragOver={(e) => { e.preventDefault(); setDragActive('resume'); }}
                    onDragLeave={() => setDragActive(null)}
                    onDrop={(e) => handleDrop('resume', e)}
                    onClick={() => resumeInputRef.current?.click()}
                  >
                    <input 
                      ref={resumeInputRef}
                      type="file" 
                      accept=".pdf,.doc,.docx" 
                      className="hidden" 
                      onChange={(e) => handleFileChange('resume', e)} 
                    />
                    <FileUp size={32} className="mx-auto mb-3 text-gray-400" />
                    <p className="font-medium text-gray-700 mb-1">Upload Resume</p>
                    <p className="text-sm text-gray-500">PDF or Word document up to 10MB</p>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">ID Document</label>
                
                {(idFile || formData.id_document_name) ? (
                  <div className="flex items-center justify-between p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                        <CreditCard size={20} className="text-emerald-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{idFile?.name || formData.id_document_name}</p>
                        <p className="text-xs text-gray-500">{idFile ? `${(idFile.size / 1024).toFixed(1)} KB` : 'Previously uploaded'}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        type="button"
                        onClick={() => removeFile('id')}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={cn(
                      "border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer",
                      dragActive === 'id' ? "border-emerald-400 bg-emerald-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                    )}
                    onDragOver={(e) => { e.preventDefault(); setDragActive('id'); }}
                    onDragLeave={() => setDragActive(null)}
                    onDrop={(e) => handleDrop('id', e)}
                    onClick={() => idInputRef.current?.click()}
                  >
                    <input 
                      ref={idInputRef}
                      type="file" 
                      accept="image/*,.pdf" 
                      className="hidden" 
                      onChange={(e) => handleFileChange('id', e)} 
                    />
                    <IdCard size={32} className="mx-auto mb-3 text-gray-400" />
                    <p className="font-medium text-gray-700 mb-1">Upload ID Document</p>
                    <p className="text-sm text-gray-500">Passport, Driver's License, or National ID (Image or PDF)</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </form>

        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
          <button 
            type="button"
            onClick={onClose} 
            className="px-6 py-3 rounded-xl font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
          <button 
            type="submit"
            form="employee-form"
            disabled={isSubmitting || !formData.first_name || !formData.last_name}
            onClick={handleSubmit}
            className="px-6 py-3 rounded-xl font-bold text-white shadow-lg flex items-center gap-2 disabled:opacity-50 transition-all"
            style={{ backgroundColor: '#10b981' }}
          >
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            {formData.id ? 'Save Changes' : 'Create Employee'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

interface EmployeeListProps {
  employees: EmployeeFormData[];
  onEdit: (employee: EmployeeFormData) => void;
  onDelete: (id: string) => void;
  formatCurrency: (amount: number) => string;
  theme: any;
}

export function EmployeeList({ employees, onEdit, onDelete, formatCurrency, theme }: EmployeeListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (employees.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        <User size={48} className="mx-auto mb-4 opacity-20" />
        <p className="font-medium text-lg text-gray-500">No employees yet</p>
        <p className="text-sm">Add your first team member to get started.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {employees.map(emp => (
        <motion.div 
          key={emp.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow"
        >
          <button
            onClick={() => setExpandedId(expandedId === emp.id ? null : (emp.id ?? null))}
            className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-lg">
                {emp.first_name?.[0]}{emp.last_name?.[0]}
              </div>
              <div className="text-left">
                <p className="font-bold text-gray-900">{emp.first_name} {emp.last_name}</p>
                <p className="text-sm text-gray-500">{emp.position || 'No position'} {emp.department ? `• ${emp.department}` : ''}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {emp.salary && emp.salary > 0 && (
                <p className="font-bold text-emerald-600">{formatCurrency(emp.salary)}</p>
              )}
              <span className={cn(
                "px-3 py-1 rounded-full text-xs font-bold uppercase",
                emp.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'
              )}>
                {emp.status || 'active'}
              </span>
            </div>
          </button>

          <AnimatePresence>
            {expandedId === emp.id && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden"
              >
                <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    {emp.email && (
                      <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wider">Email</p>
                        <p className="font-medium">{emp.email}</p>
                      </div>
                    )}
                    {emp.phone && (
                      <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wider">Phone</p>
                        <p className="font-medium">{emp.phone}</p>
                      </div>
                    )}
                    {emp.start_date && (
                      <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wider">Start Date</p>
                        <p className="font-medium">{new Date(emp.start_date).toLocaleDateString()}</p>
                      </div>
                    )}
                    {emp.employment_type && (
                      <div>
                        <p className="text-gray-500 text-xs uppercase tracking-wider">Type</p>
                        <p className="font-medium capitalize">{emp.employment_type.replace('-', ' ')}</p>
                      </div>
                    )}
                  </div>

                  {(emp.resume_name || emp.id_document_name) && (
                    <div className="flex gap-4 pt-2">
                      {emp.resume_name && (
                        <div className="flex items-center gap-2 text-sm text-emerald-600">
                          <FileText size={16} />
                          <span>{emp.resume_name}</span>
                        </div>
                      )}
                      {emp.id_document_name && (
                        <div className="flex items-center gap-2 text-sm text-blue-600">
                          <IdCard size={16} />
                          <span>{emp.id_document_name}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => onEdit(emp)}
                      className="px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition-colors flex items-center gap-2"
                    >
                      <User size={16} /> Edit
                    </button>
                    <button
                      onClick={() => onDelete(emp.id!)}
                      className="px-4 py-2 bg-rose-50 text-rose-600 rounded-lg font-semibold text-sm hover:bg-rose-100 transition-colors flex items-center gap-2"
                    >
                      <Trash2 size={16} /> Delete
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      ))}
    </div>
  );
}

export default EmployeeFormModal;