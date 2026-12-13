import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Camera, Upload, X, Check, Loader2, AlertCircle, DollarSign,
  Building2, Calendar, FileImage, Scan, Zap, CheckCircle2,
  XCircle, Eye, Download, RefreshCw, Edit3, Save, FileText, Users
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { aiGenerateMultimodal } from '../../../lib/api';
import { prepareReceiptImage, receiptScanErrorMessage } from '../../../lib/receipt-image';
import { parseScanResult, SCAN_JSON_SPEC, type ScannedEntry } from '../../../lib/receipt-parse';

// Define Transaction interface locally for self-containment, or import from a shared types file
interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
  paymentMethod?: 'cash' | 'credit' | 'loan';
}

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ScannedReceipt {
  id: string;
  imageUrl: string;
  transactions: Transaction[]; // Changed to array of Transactions
  status: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  createdAt: string;
}

interface ReceiptScannerProps {
  userId?: string;
  userRole?: 'employee' | 'manager' | 'ceo';
  autoApproveLimit?: number;
  currencySymbol?: string;
  theme?: { bg?: string; text?: string };
  onScanComplete?: (transactions: Transaction[]) => void;
  onApprove?: (receiptId: string) => void;
  onReject?: (receiptId: string, reason: string) => void;
  scannedReceipts?: ScannedReceipt[];
}

const CATEGORIES = [
  'Meals & Entertainment', 'Transportation', 'Office Supplies', 
  'Software/Tools', 'Travel', 'Marketing', 'Equipment', 'Utilities', 'Other'
];

/**
 * Advanced OCR with image preprocessing, retry logic, and adaptive prompts.
 * Sends the photo through Mango's server, which calls Gemini.
 */
const performRealOCR = async (file: File, categories: string[]): Promise<ScannedEntry[]> => {
  // Step 1: Shrink and sharpen the photo (PDFs are sent as they are)
  const { data: base64Data, mimeType } = await prepareReceiptImage(file);

  const primaryPrompt = `You are an expert financial document OCR specialist. Analyze this image carefully.
Look at the ENTIRE document and find the merchant/store name, the date, and the subtotal, tax, tip and TOTAL lines.
Even if the image is blurry, angled, or low quality, do your best to extract what's visible.
"category" must be the best match from: ${categories.join(', ')}. If no date is visible, use today's date.

${SCAN_JSON_SPEC}`;

  const fallbackPrompt = `CRITICAL: The previous scan did not find clear data. Perform an EXTREMELY thorough analysis of this document.
Look at every part of the image for a merchant name, a date, and the Subtotal, Tax, Tip and Total lines.
Use "Other" as the category if you're unsure. Categories available: ${categories.join(', ')}.
Better to extract something imperfect than nothing at all.

${SCAN_JSON_SPEC}`;

  // Attempt 1: Primary prompt with preprocessed image
  // Server errors (not set up, signed out, too large) are thrown straight away.
  {
    const text = await aiGenerateMultimodal(primaryPrompt, base64Data, mimeType);
    const items = parseScanResult(text);
    if (items && items.length > 0) {
      return items;
    }
  }

  // Attempt 2: Fallback prompt with enhanced instructions
  {
    const text = await aiGenerateMultimodal(fallbackPrompt, base64Data, mimeType);
    const items = parseScanResult(text);
    if (items && items.length > 0) {
      return items;
    }
  }

  // All attempts failed
  throw new Error('Could not extract any data from this document');
};

export function ReceiptScanner({
  userId,
  userRole = 'employee',
  autoApproveLimit = 50,
  currencySymbol = '$',
  theme,
  onScanComplete,
  onApprove,
  onReject,
  scannedReceipts = [],
}: ReceiptScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState<'upload' | 'processing' | 'review' | 'complete' | 'error'>('upload'); // State for the current step in the scanning process
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [extractedTransactions, setExtractedTransactions] = useState<Transaction[]>([]); // Stores the initial transactions extracted by OCR
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false); // Controls whether the extracted data is in edit mode
  const [editedTransactions, setEditedTransactions] = useState<Transaction[]>([]); // Stores transactions that can be edited by the user
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const canApprove = userRole === 'manager' || userRole === 'ceo';

  const handleFilesSelect = async (filesInput: FileList | File[]) => {
    const files = Array.from(filesInput).filter(
      file => (file.type.startsWith('image/') || file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf')) &&
              file.size <= 10 * 1024 * 1024
    );

    if (files.length === 0) {
      setScanStep('error');
      setErrorMessage('Please upload image or PDF files under 10MB.');
      return;
    }

    const url = files[0].type.startsWith('image/') ? URL.createObjectURL(files[0]) : null;
    setPreviewUrl(url);
    setScanStep('processing');
    setIsScanning(true);

    try {
      const txsWithIds: Transaction[] = [];
      let nextIndex = 0;
      const workers = Array.from({ length: Math.min(3, files.length) }, async () => {
        while (nextIndex < files.length) {
          const current = files[nextIndex++];
          const transactions = await performRealOCR(current, CATEGORIES);
          for (const tx of transactions) {
            txsWithIds.push({
              id: crypto.randomUUID(),
              amount: Math.abs(tx.amount),
              description: tx.description || 'Scanned Item',
              category: tx.category || 'Other',
              date: tx.date || new Date().toISOString().split('T')[0],
              paymentMethod: tx.paymentMethod || 'cash',
            });
          }
        }
      });
      await Promise.all(workers);

      setExtractedTransactions(txsWithIds);
      setEditedTransactions(txsWithIds);

      // Automatically save and complete when all extracted items are within autoApproveLimit
      if (txsWithIds.length > 0 && txsWithIds.every(tx => Math.abs(tx.amount) <= autoApproveLimit)) {
        onScanComplete?.(txsWithIds);
        setScanStep('complete');
      } else {
        setScanStep('review');
      }
    } catch (error) {
      console.error('OCR failed:', error);
      setScanStep('error');
      setErrorMessage(
        receiptScanErrorMessage(error, 'en') ||
        "Oops! Our robots got confused by this document. Let's try another one!"
      );
    } finally {
      setIsScanning(false);
      if (url) URL.revokeObjectURL(url);
    }
  };

  // Function to update a specific transaction in the editedTransactions array
  const updateEditedTransaction = (id: string, updates: Partial<Transaction>) => {
    setEditedTransactions(prev => prev.map(tx => tx.id === id ? { ...tx, ...updates } : tx));
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.length) handleFilesSelect(e.dataTransfer.files);
  }, []);

  const handleSaveTransactions = () => {
    if (editedTransactions.length === 0) return;
    // Pass the edited transactions to the parent component for further processing (e.g., saving to DB, verification)
    onScanComplete?.(editedTransactions);
    setScanStep('complete');
  };

  // The approval logic is now primarily handled by the parent App.tsx component after receiving the transactions.
  // This component focuses on scanning and editing.
  // const needsApproval = editedTransactions.some(tx => tx.amount > autoApproveLimit);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-50 to-cyan-50 rounded-2xl p-6 border border-blue-100">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-12 h-12 rounded-xl bg-blue-500 flex items-center justify-center">
            <Scan size={24} className="text-white" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-blue-900">Receipt Scanner</h3>
            <p className="text-sm text-blue-700">OCR-powered receipt scanning with auto-approval</p>
          </div>
        </div>
        <div className="bg-white/60 rounded-xl p-3">
          <div className="flex items-center gap-2 text-sm text-blue-800">
            <Zap size={16} />
            <span>Receipts under {currencySymbol}{autoApproveLimit} are auto-approved. Above requires manager approval.</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Scanner */}
        <div className="space-y-4">
          {/* Upload Area */}
          {scanStep === 'upload' && (
            <div
              className={cn(
                "border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer",
                dragActive 
                  ? "border-blue-400 bg-blue-50" 
                  : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
              )}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) handleFilesSelect(e.target.files);
                }}
              />
              <Camera size={48} className="mx-auto mb-4 text-gray-400" />
              <p className="font-semibold text-gray-700 mb-2">Upload Receipt</p>
              <p className="text-sm text-gray-500 mb-4">Drag and drop or click to select</p>
              <p className="text-xs text-gray-400">Supports JPG, PNG, PDF (max 10MB)</p>
            </div>
          )}

          {/* Processing State */}
          {scanStep === 'processing' && (
            <div className="bg-gray-50 rounded-2xl p-8 text-center">
              <Loader2 size={48} className="mx-auto mb-4 text-blue-500 animate-spin" />
              <p className="font-semibold text-gray-700 mb-2">Processing Receipt...</p>
              <p className="text-sm text-gray-500">Extracting data with OCR</p>
            </div>
          )}

          {/* Error State */}
          {scanStep === 'error' && (
            <div className="bg-rose-50 rounded-2xl p-8 text-center border border-rose-200">
              <div className="w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle size={32} className="text-rose-500" />
              </div>
              <p className="font-bold text-rose-800 text-lg mb-2">Scan Failed!</p>
              <p className="text-sm text-rose-700 mb-6">
                {errorMessage || "Our OCR robots couldn't parse the document structure. Maybe it's blurry or too complex?"}
              </p>
              <button
                onClick={() => {
                  setScanStep('upload');
                  setPreviewUrl(null);
                  setErrorMessage(null);
                }}
                className="px-6 py-3 bg-rose-600 text-white rounded-xl font-semibold hover:bg-rose-700 transition-colors shadow-sm"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Review State */}
          {scanStep === 'review' && extractedTransactions.length > 0 && (
            <div className="space-y-4">
              {previewUrl && (
                <div className="bg-gray-100 rounded-xl overflow-hidden">
                  <img src={previewUrl} alt="Receipt" className="max-h-48 mx-auto object-contain" />
                </div>
              )}

              <div className="bg-white rounded-2xl p-5 border border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold text-gray-900 flex items-center gap-2">
                    <CheckCircle2 size={18} className="text-emerald-500" />
                    {extractedTransactions.length} Item{extractedTransactions.length > 1 ? 's' : ''} Found
                  </h4>
                  <button
                    onClick={() => setIsEditing(!isEditing)}
                    className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
                  >
                    {isEditing ? <Check size={16} /> : <Edit3 size={16} />}
                    {isEditing ? 'Done' : 'Edit'}
                  </button>
                </div>

                <div className="space-y-3">
                  {editedTransactions.map((tx, index) => (
                    <div key={tx.id} className="border border-gray-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Item {index + 1}</span>
                        {editedTransactions.length > 1 && (
                          <button
                            onClick={() => setEditedTransactions(prev => prev.filter(t => t.id !== tx.id))}
                            className="text-xs text-rose-500 hover:text-rose-700 flex items-center gap-1"
                          >
                            <XCircle size={14} /> Remove
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="text-xs text-gray-500">Business Name</label>
                        {isEditing ? (
                          <input
                            type="text"
                            required
                            value={tx.description}
                            onChange={(e) => updateEditedTransaction(tx.id, { description: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                          />
                        ) : (
                          <p className="font-semibold">{tx.description}</p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs text-gray-500">Amount</label>
                          {isEditing ? (
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              min="0.01"
                              required
                              value={tx.amount}
                              onChange={(e) => updateEditedTransaction(tx.id, { amount: parseFloat(e.target.value) || 0 })}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                            />
                          ) : (
                            <p className="font-semibold">{currencySymbol}{tx.amount.toFixed(2)}</p>
                          )}
                        </div>
                        <div>
                          <label className="text-xs text-gray-500">Purchased Date</label>
                          {isEditing ? (
                            <input
                              type="date"
                              required
                              value={tx.date}
                              onChange={(e) => updateEditedTransaction(tx.id, { date: e.target.value })}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                            />
                          ) : (
                            <p className="font-semibold">{tx.date}</p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs text-gray-500">Payment Method</label>
                          {isEditing ? (
                            <select
                              required
                              value={tx.paymentMethod || 'cash'}
                              onChange={(e) => updateEditedTransaction(tx.id, { paymentMethod: e.target.value as 'cash' | 'credit' | 'loan' })}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm capitalize"
                            >
                              <option value="cash">Cash</option>
                              <option value="credit">Credit</option>
                              <option value="loan">Loan</option>
                            </select>
                          ) : (
                            <p className="font-semibold capitalize">{tx.paymentMethod || 'cash'}</p>
                          )}
                        </div>
                        <div>
                          <label className="text-xs text-gray-500">Category</label>
                          {isEditing ? (
                            <select
                              value={tx.category}
                              onChange={(e) => updateEditedTransaction(tx.id, { category: e.target.value })}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                            >
                              {CATEGORIES.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                              ))}
                            </select>
                          ) : (
                            <p className="font-semibold">{tx.category}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-gray-200 mt-4 pt-4 flex justify-between items-center">
                  <span className="font-bold text-gray-700">Total</span>
                  <span className="text-xl font-bold text-emerald-600">
                    {currencySymbol}{editedTransactions.reduce((sum, tx) => sum + Math.abs(tx.amount), 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {editedTransactions.some(tx => Math.abs(tx.amount) > autoApproveLimit) && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-amber-800">
                    <AlertCircle size={18} />
                    <span className="font-semibold">Requires Approval</span>
                  </div>
                  <p className="text-sm text-amber-700 mt-1">
                    One or more items exceed the {currencySymbol}{autoApproveLimit} auto-approve limit.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Complete State */}
          {scanStep === 'complete' && (
            <div className="bg-emerald-50 rounded-2xl p-8 text-center border border-emerald-200">
              <CheckCircle2 size={48} className="mx-auto mb-4 text-emerald-500" />
              <p className="font-bold text-emerald-800 text-lg mb-2">Receipt Scanned!</p>
              <p className="text-sm text-emerald-700 mb-4">
                {extractedTransactions.length} item{extractedTransactions.length !== 1 ? 's' : ''} extracted. Total: {currencySymbol}{extractedTransactions.reduce((sum, tx) => sum + Math.abs(tx.amount), 0).toFixed(2)}
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => {
                    setScanStep('review');
                    setIsEditing(true);
                  }}
                  className="px-4 py-2 bg-white text-emerald-700 border border-emerald-200 rounded-xl font-semibold hover:bg-emerald-50 transition-colors"
                >
                  Edit Items
                </button>
                <button
                  onClick={() => {
                    setScanStep('upload');
                    setExtractedTransactions([]);
                    setEditedTransactions([]);
                    setPreviewUrl(null);
                    setIsEditing(false);
                  }}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition-colors"
                >
                  Scan Another
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Recent Scans & Stats */}
        <div className="space-y-4">
          {/* Quick Stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-emerald-50 rounded-xl p-4">
              <p className="text-xs text-emerald-600 font-medium">This Month</p>
              <p className="text-xl font-bold text-emerald-700">
                {scannedReceipts.filter(r => {
                  const date = new Date(r.createdAt);
                  const now = new Date();
                  return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
                }).length} receipts
              </p>
            </div>
            <div className="bg-blue-50 rounded-xl p-4">
              <p className="text-xs text-blue-600 font-medium">Total Scanned</p>
              <p className="text-xl font-bold text-blue-700">{scannedReceipts.length} receipts</p>
            </div>
          </div>

          {/* Recent Scans */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <FileText size={18} className="text-blue-600" />
              Recent Scans
            </h4>

            {scannedReceipts.length > 0 ? (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {scannedReceipts.slice(0, 5).map(receipt => {
                  const totalAmount = receipt.transactions.reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
                  const firstVendor = receipt.transactions[0]?.description || 'Receipt';
                  return (
                    <div key={receipt.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                          <FileImage size={18} className="text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{firstVendor}</p>
                          <p className="text-xs text-gray-500">{new Date(receipt.createdAt).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-sm">{currencySymbol}{totalAmount.toFixed(2)}</p>
                        <span className={cn(
                          "text-[10px] font-bold px-2 py-0.5 rounded-full",
                          receipt.status === 'approved' ? "bg-emerald-100 text-emerald-700" :
                          receipt.status === 'rejected' ? "bg-rose-100 text-rose-700" :
                          "bg-amber-100 text-amber-700"
                        )}>
                          {receipt.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-400">
                <FileImage size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm">No receipts scanned yet</p>
              </div>
            )}
          </div>

          {/* Approval Workflow Info */}
          {canApprove && scannedReceipts.some(r => r.status === 'pending') && (
            <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
              <h4 className="font-semibold text-amber-800 mb-2 flex items-center gap-2">
                <AlertCircle size={16} />
                Pending Approvals
              </h4>
              <p className="text-sm text-amber-700 mb-3">
                {scannedReceipts.filter(r => r.status === 'pending').length} receipt(s) awaiting approval
              </p>
              <div className="space-y-2">
                {scannedReceipts.filter(r => r.status === 'pending').slice(0, 3).map(receipt => {
                  const totalAmount = receipt.transactions.reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
                  const firstVendor = receipt.transactions[0]?.description || 'Receipt';
                  return (
                    <div key={receipt.id} className="flex items-center justify-between bg-white rounded-lg p-2">
                      <span className="text-sm">{firstVendor} - {currencySymbol}{totalAmount.toFixed(2)}</span>
                      <div className="flex gap-1">
                        <button
                          onClick={() => onApprove?.(receipt.id)}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          onClick={() => onReject?.(receipt.id, 'Rejected by manager')}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      {scanStep === 'review' && (
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
          <button
            onClick={() => {
              setScanStep('upload');
              setExtractedTransactions([]);
              setPreviewUrl(null);
            }}
            className="px-6 py-3 rounded-xl font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSaveTransactions}
            className="px-6 py-3 rounded-xl font-bold text-white shadow-lg flex items-center gap-2 transition-all"
            style={{ backgroundColor: '#10b981' }}
          >
            <Check size={18} />
            {editedTransactions.some(tx => Math.abs(tx.amount) > autoApproveLimit) ? 'Submit for Approval' : 'Save Receipt'}
          </button>
        </div>
      )}
    </div>
  );
}

export default ReceiptScanner;