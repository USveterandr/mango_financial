import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, X, Check, Loader2, Image, Trash2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { supabase } from '../../lib/supabase-auth';
import * as db from '../../lib/db';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface BusinessLogoUploadProps {
  userId: string;
  onLogoUploaded?: (logoUrl: string) => void;
  theme?: any;
}

export function BusinessLogoUpload({ userId, onLogoUploaded, theme }: BusinessLogoUploadProps) {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    loadBusinessProfile();
  }, [userId]);

  const loadBusinessProfile = async () => {
    setIsLoading(true);
    try {
      const profile = await db.getUserProfile(userId);
      if (profile?.business_logo) {
        setLogoUrl(profile.business_logo);
      }
    } catch (error) {
      console.error('Failed to load business profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('File size must be less than 2MB');
      return;
    }

    setIsUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${userId}/business_logo_${Date.now()}.${fileExt}`;

      const { data, error: uploadError } = await supabase.storage
        .from('business-assets')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: true,
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data: urlData } = supabase.storage
        .from('business-assets')
        .getPublicUrl(fileName);

      const newLogoUrl = urlData.publicUrl;
      setLogoUrl(newLogoUrl);
      await db.updateUserProfile(userId, { business_logo: newLogoUrl });
      onLogoUploaded?.(newLogoUrl);
    } catch (error) {
      console.error('Failed to upload logo:', error);
      alert('Failed to upload logo. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleRemoveLogo = async () => {
    if (!confirm('Are you sure you want to remove the logo?')) return;
    
    try {
      await db.updateUserProfile(userId, { business_logo: null });
      setLogoUrl(null);
      onLogoUploaded?.('');
    } catch (error) {
      console.error('Failed to remove logo:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="w-full h-32 bg-gray-100 rounded-xl animate-pulse flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
        Business Logo
      </label>
      
      {logoUrl ? (
        <div className="relative w-full bg-gray-50 rounded-xl p-4 border border-gray-200">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-lg overflow-hidden bg-white border border-gray-200 flex items-center justify-center">
              <img src={logoUrl} alt="Business Logo" className="max-w-full max-h-full object-contain" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-700">Logo uploaded</p>
              <p className="text-xs text-gray-500">Click to replace or remove</p>
            </div>
            <div className="flex gap-2">
              <label className="cursor-pointer px-3 py-2 bg-emerald-50 text-emerald-700 rounded-lg text-sm font-semibold hover:bg-emerald-100 transition-colors flex items-center gap-1">
                <Upload size={16} />
                Change
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleFileUpload(file); }} />
              </label>
              <button onClick={handleRemoveLogo} className="px-3 py-2 bg-rose-50 text-rose-700 rounded-lg text-sm font-semibold hover:bg-rose-100 transition-colors flex items-center gap-1">
                <Trash2 size={16} />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer",
            dragActive ? "border-emerald-400 bg-emerald-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
          )}
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => document.getElementById('logo-upload-input')?.click()}
        >
          <input id="logo-upload-input" type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleFileUpload(file); }} />
          
          {isUploading ? (
            <div className="flex flex-col items-center">
              <Loader2 size={32} className="animate-spin text-emerald-600 mb-3" />
              <p className="text-sm font-medium text-gray-700">Uploading...</p>
            </div>
          ) : (
            <>
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Image size={24} className="text-gray-400" />
              </div>
              <p className="font-medium text-gray-700 mb-1">Upload your business logo</p>
              <p className="text-sm text-gray-500">Drag and drop or click to browse</p>
              <p className="text-xs text-gray-400 mt-2">PNG, JPG up to 2MB (recommended: 200x200px)</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

interface BusinessInfoFormProps {
  userId: string;
  theme?: any;
}

export function BusinessInfoForm({ userId, theme }: BusinessInfoFormProps) {
  const [formData, setFormData] = useState({
    business_name: '',
    business_email: '',
    business_phone: '',
    business_address: '',
    business_city: '',
    business_state: '',
    business_zip: '',
    business_country: '',
    business_tax_id: '',
    business_logo: '',
    default_payment_terms: 'Net 30',
    default_currency: 'USD',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    loadProfile();
  }, [userId]);

  const loadProfile = async () => {
    const profile = await db.getUserProfile(userId);
    if (profile) {
      setFormData({
        business_name: profile.business_name || '',
        business_email: profile.business_email || '',
        business_phone: profile.business_phone || '',
        business_address: profile.business_address || '',
        business_city: profile.business_city || '',
        business_state: profile.business_state || '',
        business_zip: profile.business_zip || '',
        business_country: profile.business_country || '',
        business_tax_id: profile.business_tax_id || '',
        business_logo: profile.business_logo || '',
        default_payment_terms: profile.default_payment_terms || 'Net 30',
        default_currency: profile.default_currency || 'USD',
      });
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await db.updateUserProfile(userId, formData);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error('Failed to save business info:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const updateField = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6">
      <BusinessLogoUpload userId={userId} theme={theme} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Business Name</label>
          <input
            type="text"
            value={formData.business_name}
            onChange={(e) => updateField('business_name', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
            placeholder="Your Business Name"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Business Email</label>
          <input
            type="email"
            value={formData.business_email}
            onChange={(e) => updateField('business_email', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
            placeholder="billing@yourbusiness.com"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Phone</label>
          <input
            type="tel"
            value={formData.business_phone}
            onChange={(e) => updateField('business_phone', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
            placeholder="+1 555-0123"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Tax ID / VAT Number</label>
          <input
            type="text"
            value={formData.business_tax_id}
            onChange={(e) => updateField('business_tax_id', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
            placeholder="XX-XXXXXXX"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Address</label>
        <input
          type="text"
          value={formData.business_address}
          onChange={(e) => updateField('business_address', e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
          placeholder="123 Business Street"
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="space-y-1 col-span-2">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">City</label>
          <input
            type="text"
            value={formData.business_city}
            onChange={(e) => updateField('business_city', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
            placeholder="San Francisco"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">State</label>
          <input
            type="text"
            value={formData.business_state}
            onChange={(e) => updateField('business_state', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
            placeholder="CA"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">ZIP</label>
          <input
            type="text"
            value={formData.business_zip}
            onChange={(e) => updateField('business_zip', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
            placeholder="94102"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Default Payment Terms</label>
          <select
            value={formData.default_payment_terms}
            onChange={(e) => updateField('default_payment_terms', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
          >
            <option value="Due on Receipt">Due on Receipt</option>
            <option value="Net 15">Net 15</option>
            <option value="Net 30">Net 30</option>
            <option value="Net 45">Net 45</option>
            <option value="Net 60">Net 60</option>
            <option value="Net 90">Net 90</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Default Currency</label>
          <select
            value={formData.default_currency}
            onChange={(e) => updateField('default_currency', e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
          >
            <option value="USD">USD - US Dollar</option>
            <option value="EUR">EUR - Euro</option>
            <option value="GBP">GBP - British Pound</option>
            <option value="CAD">CAD - Canadian Dollar</option>
            <option value="AUD">AUD - Australian Dollar</option>
            <option value="JPY">JPY - Japanese Yen</option>
          </select>
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={isSaving}
        className="w-full py-3 rounded-xl font-bold text-white shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
        style={{ backgroundColor: '#10b981' }}
      >
        {isSaving ? (
          <Loader2 size={18} className="animate-spin" />
        ) : showSuccess ? (
          <>
            <Check size={18} /> Saved!
          </>
        ) : (
          'Save Business Information'
        )}
      </button>
    </div>
  );
}
