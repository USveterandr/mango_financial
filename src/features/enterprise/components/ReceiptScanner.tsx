import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Camera, Upload, X, Check, Loader2, AlertCircle, DollarSign,
  Building2, Calendar, FileImage, Scan, Zap, CheckCircle2,
  XCircle, Eye, Download, RefreshCw, Edit3, Save, FileText, Users
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Define Transaction interface locally for self-containment, or import from a shared types file
interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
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
 * Preprocesses an image for optimal OCR:
 * - Resizes to max 1600px (reduces payload, improves AI focus)
 * - Enhances contrast and brightness
 * - Converts to high-quality JPEG
 */
function preprocessImageForOCR(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_DIM = 1600;
      let w = img.width;
      let h = img.height;
      if (w > MAX_DIM || h > MAX_DIM) {
        const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Canvas context unavailable')); return; }
      // Draw with slight contrast/brightness boost for better OCR
      ctx.filter = 'contrast(1.15) brightness(1.05)';
      ctx.drawImage(img, 0, 0, w, h);
      // High quality JPEG (0.92) - better for text/numbers than PNG
      const base64 = canvas.toDataURL('image/jpeg', 0.92).split(',')[1];
      resolve(base64);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error('Failed to load image for preprocessing'));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Extracts JSON array from AI response text, handling markdown and edge cases.
 */
function extractJsonArray(text: string): any[] | null {
  const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  // Try to find a JSON array
  const match = clean.match(/\[[\s\S]*\]/);
  if (match) {
    try { return JSON.parse(match[0]); } catch { /* fall through */ }
  }
  if (clean.startsWith('[')) {
    try { return JSON.parse(clean); } catch { /* fall through */ }
  }
  // Try to find JSON in common wrapper patterns
  const wrapperMatch = clean.match(/(?:items|transactions|data)\s*:\s*(\[[\s\S]*\])/i);
  if (wrapperMatch) {
    try { return JSON.parse(wrapperMatch[1]); } catch { /* fall through */ }
  }
  return null;
}

/**
 * Advanced OCR with image preprocessing, retry logic, and adaptive prompts.
 * Uses Gemini 2.0 Flash with structured output guidance.
 */
const performRealOCR = async (file: File, categories: string[]): Promise<Transaction[]> => {
  // Step 1: Preprocess image for optimal OCR
  let base64Data: string;
  try {
    base64Data = await preprocessImageForOCR(file);
  } catch {
    // Fallback: use raw base64 if preprocessing fails (e.g., PDF)
    const reader = new FileReader();
    base64Data = await new Promise<string>((resolve, reject) => {
      reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  const primaryPrompt = `You are an expert financial document OCR specialist. Analyze this image carefully and extract ALL financial data.

DOCUMENT ANALYSIS INSTRUCTIONS:
1. Look at the ENTIRE document - top to bottom, left to right
2. Identify: merchant/store name, date, individual items, subtotal, tax, tip, and total
3. Even if the image is blurry, angled, or low quality, do your best to extract what's visible

EXTRACTION RULES:
- For each line item or charge, create a separate entry
- "description": Use the merchant name for the total, or item description for line items
- "amount": The numeric value as a positive number (e.g., 12.99). Do NOT include currency symbols.
- "category": Choose the BEST match from: ${categories.join(', ')}
- "date": Extract the date in YYYY-MM-DD format. If no date visible, use today's date.

IMPORTANT:
- Extract EVERYTHING visible, even partial data
- If you see a "Total" line, include it as a separate entry with the merchant name as description
- For receipts with multiple items, extract each item separately PLUS the total
- If the document is a bank statement, extract each transaction row
- If it's an invoice, extract line items and the total amount due
- Return ONLY a valid JSON array, nothing else

Example output format:
[{"description":"Starbucks Coffee","amount":5.49,"category":"Meals & Entertainment","date":"2026-03-28"},{"description":"Total - Starbucks","amount":5.49,"category":"Meals & Entertainment","date":"2026-03-28"}]`;

  const fallbackPrompt = `CRITICAL: The previous scan did not find clear data. Perform an EXTREMELY thorough analysis of this document.

DEEP SCAN INSTRUCTIONS:
1. Look at EVERY part of the image - corners, edges, faded text, stamps
2. Search for ANY numbers that could be amounts (look for $, €, £, ¥ symbols)
3. Search for ANY text that could be a merchant name or vendor
4. Search for ANY date patterns (MM/DD/YYYY, DD-MM-YY, etc.)
5. Look for keywords: Total, Subtotal, Tax, Tip, Balance, Due, Paid, Amount, Cash, Card

EXTRACTION RULES:
- Even if you can only read PARTIAL information, extract what you CAN see
- Use "Other" as the category if you're unsure
- If you see a total amount, create an entry with description "Unknown Merchant" or whatever text is visible
- Better to extract something imperfect than nothing at all
- Return ONLY a valid JSON array

Categories available: ${categories.join(', ')}

Example: [{"description":"Unknown - blurry receipt","amount":15.00,"category":"Other","date":"2026-03-28"}]`;

  // Attempt 1: Primary prompt with preprocessed image
  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        prompt: primaryPrompt, 
        multimodal: { data: base64Data, mimeType: 'image/jpeg' } 
      }),
    });
    
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    
    const items = extractJsonArray(data.text);
    if (items && items.length > 0) {
      return items;
    }
  } catch (err) {
    console.warn('Primary OCR attempt failed:', err);
  }

  // Attempt 2: Fallback prompt with enhanced instructions
  try {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        prompt: fallbackPrompt, 
        multimodal: { data: base64Data, mimeType: 'image/jpeg' } 
      }),
    });
    
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    
    const items = extractJsonArray(data.text);
    if (items && items.length > 0) {
      return items;
    }
  } catch (err) {
    console.warn('Fallback OCR attempt failed:', err);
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

  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith('image/') && !file.type.includes('pdf')) {
      alert('Please upload an image or PDF file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert('File size must be under 10MB');
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setScanStep('processing');
    setIsScanning(true);

    try {
      const transactions = await performRealOCR(file, CATEGORIES);
      const txsWithIds = transactions.map(tx => ({
        id: crypto.randomUUID(),
        amount: Math.abs(tx.amount),
        description: tx.description || 'Scanned Item',
        category: tx.category || 'Other',
        date: tx.date || new Date().toISOString().split('T')[0],
      }));
      setExtractedTransactions(txsWithIds);
      setEditedTransactions(txsWithIds);
      setScanStep('review');
    } catch (error) {
      console.error('OCR failed:', error);
      setScanStep('error');
      setErrorMessage("Oops! Our robots got confused by this document. Let's try another one!");
    } finally {
      setIsScanning(false);
      URL.revokeObjectURL(url);
    }
  };

  // Function to update a specific transaction in the editedTransactions array
  const updateEditedTransaction = (id: string, updates: Partial<Transaction>) => {
    setEditedTransactions(prev => prev.map(tx => tx.id === id ? { ...tx, ...updates } : tx));
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelect(file);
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
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelect(file);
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
                        <label className="text-xs text-gray-500">Description</label>
                        {isEditing ? (
                          <input
                            type="text"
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
                              step="0.01"
                              value={tx.amount}
                              onChange={(e) => updateEditedTransaction(tx.id, { amount: parseFloat(e.target.value) || 0 })}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                            />
                          ) : (
                            <p className="font-semibold">{currencySymbol}{tx.amount.toFixed(2)}</p>
                          )}
                        </div>
                        <div>
                          <label className="text-xs text-gray-500">Date</label>
                          {isEditing ? (
                            <input
                              type="date"
                              value={tx.date}
                              onChange={(e) => updateEditedTransaction(tx.id, { date: e.target.value })}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                            />
                          ) : (
                            <p className="font-semibold">{tx.date}</p>
                          )}
                        </div>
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