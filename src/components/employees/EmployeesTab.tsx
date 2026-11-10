import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Upload, Download, FileText, X, Check, AlertCircle, 
  Loader2, Trash2, Pencil, Users, AlertTriangle, CheckCircle2,
  User, Mail, Phone, MapPin, Calendar, DollarSign, Briefcase,
  FileUp, IdCard, Eye, EyeOff
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { EmployeeFormModal, EmployeeList, EmployeeFormData } from './EmployeeFormModal';
import * as db from '../../lib/db';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface EmployeeImportResult {
  row: number;
  status: 'success' | 'error' | 'warning';
  message: string;
  data?: Partial<EmployeeFormData>;
}

interface EmployeesTabProps {
  user: any;
  theme: any;
  t: any;
  formatCurrency: (amount: number) => string;
}

export function EmployeesTab({ user, theme, t, formatCurrency }: EmployeesTabProps) {
  const [employees, setEmployees] = useState<EmployeeFormData[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Partial<EmployeeFormData> | undefined>();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchEmployees();
  }, [user.id]);

  const fetchEmployees = async () => {
    setIsLoading(true);
    const data = await db.getEmployees(user.id);
    if (data) setEmployees(data);
    setIsLoading(false);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleSave = async (formData: EmployeeFormData, resumeFile?: File, idFile?: File) => {
    let resumeData = formData.resume_data;
    let resumeName = formData.resume_name;
    let idData = formData.id_document_data;
    let idName = formData.id_document_name;
    
    if (resumeFile) {
      resumeData = await fileToBase64(resumeFile);
      resumeName = resumeFile.name;
    }
    if (idFile) {
      idData = await fileToBase64(idFile);
      idName = idFile.name;
    }
    
    const employeeData = {
      ...formData,
      user_id: user.id,
      resume_data: resumeData,
      resume_name: resumeName,
      id_document_data: idData,
      id_document_name: idName,
    };
    
    if (formData.id) {
      await db.updateEmployee(formData.id, user.id, employeeData);
    } else {
      await db.createEmployee(employeeData);
    }
    setIsFormOpen(false);
    setEditingEmployee(undefined);
    fetchEmployees();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t?.confirmDeleteEmployee || 'Are you sure you want to delete this employee?')) return;
    await db.deleteEmployee(id, user.id);
    fetchEmployees();
  };

  const openForm = (employee?: EmployeeFormData) => {
    setEditingEmployee(employee);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className={cn("text-2xl font-bold flex items-center gap-2", theme.text)}>
          <Users className={theme.text} />
          {t?.employees || 'Employees'}
        </h2>
        <div className="flex gap-2">
          <button 
            onClick={() => setIsBulkUploadOpen(true)}
            className="px-4 py-2 text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors flex items-center gap-2"
          >
            <Upload size={18} /> {t?.bulkUpload || 'Bulk Upload'}
          </button>
          <button 
            onClick={() => openForm()}
            className={cn("px-4 py-2 text-white font-bold rounded-xl shadow-md transition-all flex items-center gap-2", theme.primary)}
          >
            <Plus size={20} /> {t?.addEmployee || 'Add Employee'}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={32} className="animate-spin text-gray-400" />
        </div>
      ) : (
        <EmployeeList 
          employees={employees} 
          onEdit={openForm} 
          onDelete={handleDelete}
          formatCurrency={formatCurrency}
          theme={theme}
        />
      )}

      <AnimatePresence>
        {isFormOpen && (
          <EmployeeFormModal
            employee={editingEmployee}
            onSave={handleSave}
            onClose={() => { setIsFormOpen(false); setEditingEmployee(undefined); }}
            theme={theme}
            t={t}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBulkUploadOpen && (
          <BulkUploadModal
            userId={user.id}
            onClose={() => setIsBulkUploadOpen(false)}
            onComplete={fetchEmployees}
            theme={theme}
            formatCurrency={formatCurrency}
            t={t}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

interface BulkUploadModalProps {
  userId: string;
  onClose: () => void;
  onComplete: () => void;
  theme: any;
  formatCurrency: (amount: number) => string;
  t?: any;
}

function BulkUploadModal({ userId, onClose, onComplete, theme, formatCurrency, t }: BulkUploadModalProps) {
  const [csvData, setCsvData] = useState<string[][]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [results, setResults] = useState<EmployeeImportResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<'upload' | 'preview' | 'results'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n').filter(line => line.trim());
      
      if (lines.length < 2) {
        alert('CSV must have at least a header row and one data row');
        return;
      }

      const parsed = lines.map(line => {
        const cells: string[] = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            cells.push(current.trim());
            current = '';
          } else {
            current += char;
          }
        }
        cells.push(current.trim());
        return cells;
      });

      setHeaders(parsed[0]);
      setCsvData(parsed.slice(1));
      setStep('preview');
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const template = 'first_name,last_name,email,phone,date_of_birth,address_line1,city,state,postal_code,country,position,department,salary,employment_type,start_date\nJohn,Smith,john@example.com,+1234567890,1990-01-15,"123 Main St",San Francisco,CA,94102,United States,Software Engineer,Engineering,75000,full-time,2024-01-15\nJane,Doe,jane@example.com,+0987654321,1985-06-20,"456 Oak Ave",Austin,TX,78701,United States,Product Manager,Product,90000,full-time,2024-02-01';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employee_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const processImport = async () => {
    setIsProcessing(true);
    const importResults: EmployeeImportResult[] = [];
    
    const columnMap: Record<string, number> = {};
    headers.forEach((h, i) => {
      const key = h.toLowerCase().trim();
      if (key.includes('first')) columnMap.first_name = i;
      else if (key.includes('last')) columnMap.last_name = i;
      else if (key.includes('email')) columnMap.email = i;
      else if (key.includes('phone') || key.includes('tel')) columnMap.phone = i;
      else if (key.includes('dob') || key.includes('birth')) columnMap.date_of_birth = i;
      else if (key.includes('address')) columnMap.address_line1 = i;
      else if (key.includes('salary') || key.includes('wage')) columnMap.salary = i;
      else if (key.includes('position') || key.includes('job')) columnMap.position = i;
      else if (key.includes('department')) columnMap.department = i;
      else if (key.includes('type')) columnMap.employment_type = i;
      else if (key.includes('start')) columnMap.start_date = i;
      else if (key.includes('city')) columnMap.city = i;
      else if (key.includes('state')) columnMap.state = i;
      else if (key.includes('zip') || key.includes('postal')) columnMap.postal_code = i;
      else if (key.includes('country')) columnMap.country = i;
    });

    for (let i = 0; i < csvData.length; i++) {
      const row = csvData[i];
      const rowNum = i + 2;

      try {
        if ((columnMap.first_name === undefined || !row[columnMap.first_name]) &&
            (columnMap.last_name === undefined || !row[columnMap.last_name])) {
          importResults.push({ row: rowNum, status: 'error', message: 'Missing required fields: first_name and last_name' });
          continue;
        }

        const employee = {
          user_id: userId,
          first_name: row[columnMap.first_name] || row[columnMap.last_name] || '',
          last_name: row[columnMap.last_name] || row[columnMap.first_name] || '',
          email: columnMap.email !== undefined ? row[columnMap.email] : undefined,
          phone: columnMap.phone !== undefined ? row[columnMap.phone] : undefined,
          date_of_birth: columnMap.date_of_birth !== undefined ? row[columnMap.date_of_birth] : undefined,
          address_line1: columnMap.address_line1 !== undefined ? row[columnMap.address_line1] : undefined,
          city: columnMap.city !== undefined ? row[columnMap.city] : undefined,
          state: columnMap.state !== undefined ? row[columnMap.state] : undefined,
          postal_code: columnMap.postal_code !== undefined ? row[columnMap.postal_code] : undefined,
          country: columnMap.country !== undefined ? row[columnMap.country] : undefined,
          position: columnMap.position !== undefined ? row[columnMap.position] : undefined,
          department: columnMap.department !== undefined ? row[columnMap.department] : undefined,
          employment_type: columnMap.employment_type !== undefined ? row[columnMap.employment_type] : undefined,
          start_date: columnMap.start_date !== undefined ? row[columnMap.start_date] : undefined,
          salary: columnMap.salary !== undefined ? parseFloat(row[columnMap.salary]) || 0 : undefined,
        };

        await db.createEmployee(employee);
        importResults.push({ row: rowNum, status: 'success', message: 'Employee created successfully', data: employee });
      } catch (error: any) {
        importResults.push({ row: rowNum, status: 'error', message: error.message || 'Failed to create employee' });
      }
    }

    setResults(importResults);
    setStep('results');
    setIsProcessing(false);
  };

  const successCount = results.filter(r => r.status === 'success').length;
  const errorCount = results.filter(r => r.status === 'error').length;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50/50">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Upload className={theme.text} size={24} />
            {t?.bulkUpload || 'Bulk Upload Employees'}
          </h2>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-white hover:shadow-sm transition-all"><X size={20} /></button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
          {step === 'upload' && (
            <div className="space-y-6">
              <div className="border-2 border-dashed border-gray-200 rounded-2xl p-12 text-center hover:border-emerald-400 transition-colors cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                <Upload size={48} className="mx-auto mb-4 text-gray-300" />
                <p className="font-semibold text-gray-700 mb-2">Click to upload CSV file</p>
                <p className="text-sm text-gray-500">or drag and drop your file here</p>
                <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
              </div>

              <div className="flex items-center gap-4">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-sm text-gray-500 font-medium">OR</span>
                <div className="flex-1 h-px bg-gray-200" />
              </div>

              <button onClick={downloadTemplate} className="w-full py-4 border border-gray-200 rounded-xl flex items-center justify-center gap-2 text-gray-700 hover:bg-gray-50 transition-colors">
                <Download size={20} />
                {t?.downloadTemplate || 'Download CSV Template'}
              </button>

              <div className="bg-blue-50 rounded-xl p-4">
                <h4 className="font-semibold text-blue-800 mb-2 flex items-center gap-2">
                  <AlertCircle size={18} /> CSV Format Requirements
                </h4>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li>• First row must be headers: first_name, last_name, email, phone, etc.</li>
                  <li>• first_name and last_name are required; all other fields are optional</li>
                  <li>• Date format: YYYY-MM-DD (e.g., 1990-01-15)</li>
                  <li>• Salary should be a number (e.g., 75000)</li>
                  <li>• employment_type: full-time, part-time, contractor, temporary</li>
                  <li>• Maximum 100 rows per upload</li>
                </ul>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-600">
                  Found <strong>{csvData.length}</strong> employee(s) to import
                </p>
                <button onClick={() => setStep('upload')} className="text-sm text-emerald-600 hover:text-emerald-700 font-semibold">
                  Change file
                </button>
              </div>

              <div className="overflow-x-auto border border-gray-200 rounded-xl">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-bold text-gray-600">#</th>
                      {headers.map((h, i) => (
                        <th key={i} className="px-4 py-3 text-left font-bold text-gray-600">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {csvData.slice(0, 10).map((row, i) => (
                      <tr key={i} className="border-t border-gray-100">
                        <td className="px-4 py-2 text-gray-500">{i + 2}</td>
                        {row.map((cell, j) => (
                          <td key={j} className="px-4 py-2">{cell || '-'}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {csvData.length > 10 && (
                <p className="text-sm text-gray-500 text-center">
                  And {csvData.length - 10} more rows...
                </p>
              )}

              <div className="bg-amber-50 rounded-xl p-4">
                <p className="text-sm text-amber-800">
                  <strong>Note:</strong> This will create {csvData.length} new employee record(s). This action cannot be undone.
                </p>
              </div>
            </div>
          )}

          {step === 'results' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-50 rounded-xl p-4 text-center">
                  <CheckCircle2 size={32} className="mx-auto mb-2 text-emerald-600" />
                  <p className="text-2xl font-bold text-emerald-700">{successCount}</p>
                  <p className="text-sm text-emerald-600">Imported</p>
                </div>
                <div className="bg-rose-50 rounded-xl p-4 text-center">
                  <AlertTriangle size={32} className="mx-auto mb-2 text-rose-600" />
                  <p className="text-2xl font-bold text-rose-700">{errorCount}</p>
                  <p className="text-sm text-rose-600">Failed</p>
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-xl">
                {results.map((result, i) => (
                  <div key={i} className={cn("px-4 py-3 border-b border-gray-100 flex items-start gap-3", result.status === 'success' ? 'bg-emerald-50/50' : 'bg-rose-50/50')}>
                    {result.status === 'success' ? (
                      <CheckCircle2 size={18} className="text-emerald-600 mt-0.5" />
                    ) : (
                      <AlertCircle size={18} className="text-rose-600 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-medium">
                        Row {result.row}: {result.data?.first_name || ''} {result.data?.last_name || 'Unknown'}
                      </p>
                      <p className="text-xs text-gray-500">{result.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
          <button onClick={onClose} className="px-6 py-3 rounded-xl font-semibold text-gray-600 hover:bg-gray-100 transition-colors">
            {step === 'results' ? 'Close' : 'Cancel'}
          </button>
          {step === 'preview' && (
            <button
              onClick={processImport}
              disabled={isProcessing}
              className="px-6 py-3 rounded-xl font-bold text-white shadow-lg flex items-center gap-2 disabled:opacity-50"
              style={{ backgroundColor: '#10b981' }}
            >
              {isProcessing ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
              {t?.importEmployees || `Import ${csvData.length} Employee${csvData.length !== 1 ? 's' : ''}`}
            </button>
          )}
          {step === 'results' && successCount > 0 && (
            <button
              onClick={() => { onComplete(); onClose(); }}
              className="px-6 py-3 rounded-xl font-bold text-white shadow-lg flex items-center gap-2"
              style={{ backgroundColor: '#10b981' }}
            >
              <Check size={18} /> Done
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default EmployeesTab;