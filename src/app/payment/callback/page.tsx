import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { 
  CheckCircle2, XCircle, AlertTriangle, Loader2, Home, FileText, 
  Mail, ArrowLeft, RefreshCw, ExternalLink
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface PaymentStatus {
  status: 'success' | 'failed' | 'processing' | 'expired';
  invoice?: {
    id: string;
    invoice_number: string;
    total_amount: number;
    client_name?: string;
  };
  amount?: number;
  errorMessage?: string;
}

export default function PaymentCallbackPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showConfetti, setShowConfetti] = useState(false);

  const sessionId = searchParams.get('session_id');
  const status = searchParams.get('status');
  const invoiceId = searchParams.get('invoice_id');

  useEffect(() => {
    verifyPayment();
  }, []);

  const verifyPayment = async () => {
    if (!sessionId && !status) {
      setPaymentStatus({ status: 'failed', errorMessage: 'No payment information provided' });
      setIsLoading(false);
      return;
    }

    if (status === 'cancel') {
      setPaymentStatus({ status: 'failed', errorMessage: 'Payment was cancelled' });
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/payment/verify?session_id=${sessionId || ''}&invoice_id=${invoiceId || ''}`);
      const data = await response.json();
      
      if (response.ok) {
        setPaymentStatus({
          status: 'success',
          invoice: data.invoice,
          amount: data.amount,
        });
        if (data.status === 'succeeded') {
          setShowConfetti(true);
          setTimeout(() => setShowConfetti(false), 5000);
        }
      } else {
        setPaymentStatus({ status: 'failed', errorMessage: data.error || 'Payment verification failed' });
      }
    } catch (error) {
      setPaymentStatus({ status: 'failed', errorMessage: 'Unable to verify payment' });
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 size={48} className="animate-spin text-emerald-600 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900">Verifying Payment...</h2>
          <p className="text-gray-500 mt-2">Please wait while we confirm your payment.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-emerald-50 flex items-center justify-center p-4">
      {showConfetti && <Confetti />}
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 text-center"
      >
        {paymentStatus?.status === 'success' ? (
          <>
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', damping: 10, stiffness: 100 }}
              className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6"
            >
              <CheckCircle2 size={48} className="text-emerald-600" />
            </motion.div>
            
            <h1 className="text-2xl font-black text-gray-900 mb-2">Payment Successful!</h1>
            <p className="text-gray-500 mb-6">Your payment has been processed successfully.</p>
            
            {paymentStatus.invoice && (
              <div className="bg-emerald-50 rounded-xl p-4 mb-6 text-left">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-emerald-600 font-semibold">Invoice</span>
                  <span className="text-xs text-emerald-500">{paymentStatus.invoice.invoice_number}</span>
                </div>
                {paymentStatus.amount && (
                  <p className="text-2xl font-black text-emerald-700">{formatCurrency(paymentStatus.amount)}</p>
                )}
                {paymentStatus.invoice.client_name && (
                  <p className="text-sm text-gray-600 mt-1">Paid by {paymentStatus.invoice.client_name}</p>
                )}
              </div>
            )}

            <p className="text-sm text-gray-400 mb-6">
              A confirmation email has been sent to your registered email address.
            </p>

            <div className="flex flex-col gap-3">
              <button
                onClick={() => router.push(`/invoices/${paymentStatus.invoice?.id}`)}
                className="w-full py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2"
                style={{ backgroundColor: '#10b981' }}
              >
                <FileText size={18} /> View Invoice
              </button>
              <button
                onClick={() => router.push('/')}
                className="w-full py-3 rounded-xl font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
              >
                <Home size={18} /> Return to Dashboard
              </button>
            </div>
          </>
        ) : (
          <>
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-20 h-20 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-6"
            >
              {paymentStatus?.status === 'expired' ? (
                <AlertTriangle size={48} className="text-amber-600" />
              ) : (
                <XCircle size={48} className="text-rose-600" />
              )}
            </motion.div>
            
            <h1 className="text-2xl font-black text-gray-900 mb-2">
              {paymentStatus?.status === 'expired' ? 'Session Expired' : 'Payment Not Completed'}
            </h1>
            <p className="text-gray-500 mb-6">
              {paymentStatus?.errorMessage || 'Your payment could not be processed.'}
            </p>

            <div className="bg-gray-50 rounded-xl p-4 mb-6">
              <div className="flex items-start gap-3 text-left">
                <AlertTriangle size={20} className="text-gray-400 mt-0.5" />
                <div className="text-sm text-gray-600">
                  <p className="font-semibold mb-1">No charges were made</p>
                  <p>Your payment method has not been charged. You can safely close this page.</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                onClick={() => router.push('/invoices')}
                className="w-full py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2"
                style={{ backgroundColor: '#10b981' }}
              >
                <RefreshCw size={18} /> Try Again
              </button>
              <button
                onClick={() => router.push('/')}
                className="w-full py-3 rounded-xl font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
              >
                <Home size={18} /> Return to Dashboard
              </button>
              <button
                onClick={() => window.open('mailto:isaac@isaac-trinidad.com', '_blank')}
                className="w-full py-3 rounded-xl font-semibold text-gray-500 hover:text-gray-700 transition-colors flex items-center justify-center gap-2"
              >
                <Mail size={18} /> Contact Support
              </button>
            </div>
          </>
        )}

        <p className="text-xs text-gray-400 mt-8">
          This page will automatically redirect in <span id="countdown">5</span> seconds...
        </p>
      </motion.div>

      <script dangerouslySetInnerHTML={{
        __html: `
          let seconds = 5;
          const countdown = setInterval(() => {
            seconds--;
            const el = document.getElementById('countdown');
            if (el) el.textContent = seconds;
            if (seconds <= 0) {
              clearInterval(countdown);
              window.location.href = '/';
            }
          }, 1000);
        `
      }} />
    </div>
  );
}

function Confetti() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      {[...Array(50)].map((_, i) => (
        <motion.div
          key={i}
          initial={{ 
            opacity: 1,
            y: -20,
            x: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 1000),
            rotate: 0,
          }}
          animate={{ 
            opacity: 0,
            y: typeof window !== 'undefined' ? window.innerHeight + 100 : 1000,
            rotate: Math.random() * 720 - 360,
          }}
          transition={{ 
            duration: 3 + Math.random() * 2,
            delay: Math.random() * 0.5,
          }}
          className="absolute w-3 h-3 rounded-full"
          style={{
            backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'][Math.floor(Math.random() * 5)],
          }}
        />
      ))}
    </div>
  );
}
