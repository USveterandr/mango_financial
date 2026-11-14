import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Upload, X, Check, Loader2, User, Trash2, Image } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { supabase } from '../../lib/supabase-auth';
import * as db from '../../lib/db';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Pictures the avatars bucket accepts (see the hardening migration).
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const EXTENSIONS: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
};

// The storage path of a photo this user uploaded, or null for anything else
// (a Google picture, or no photo), so only their own uploads get deleted.
function ownStoragePath(url: string | null, userId: string): string | null {
  if (!url || !userId) return null;
  const marker = '/storage/v1/object/public/avatars/';
  const at = url.indexOf(marker);
  if (at === -1) return null;
  const path = decodeURIComponent(url.slice(at + marker.length).split('?')[0]);
  return path.startsWith(`${userId}/`) ? path : null;
}

interface ProfileAvatarUploadProps {
  userId: string;
  userEmail?: string;
  currentAvatarUrl?: string | null;
  onAvatarUpdated?: (avatarUrl: string | null) => void;
  // Open straight to the choices (used when the photo itself was tapped).
  startWithOptions?: boolean;
}

export function ProfileAvatarUpload({ 
  userId, 
  userEmail,
  currentAvatarUrl,
  onAvatarUpdated,
  startWithOptions = false
}: ProfileAvatarUploadProps) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(currentAvatarUrl || null);
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showOptions, setShowOptions] = useState(startWithOptions);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // The picture from the user's Google account, if they signed in with Google.
  const [googlePhoto, setGooglePhoto] = useState<string | null>(null);

  useEffect(() => {
    if (userId) loadUserProfile();
    supabase.auth.getUser()
      .then(({ data: { user } }) => setGooglePhoto(user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null))
      .catch(() => setGooglePhoto(null));
  }, [userId]);

  // Offer "switch back" only when it would change something, and "remove"
  // only for a photo the user uploaded (a Google photo comes back anyway).
  const canUseGooglePhoto = Boolean(googlePhoto) && avatarUrl !== googlePhoto;
  const hasUploadedPhoto = Boolean(ownStoragePath(avatarUrl, userId));

  const loadUserProfile = async () => {
    try {
      const profile = await db.getUserProfile(userId);
      if (profile?.avatar_url) {
        setAvatarUrl(profile.avatar_url);
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };

  const getGoogleAvatar = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const googleAvatar = user.user_metadata?.avatar_url || user.user_metadata?.picture;
        if (googleAvatar) {
          const saved = await db.updateUserProfile(userId, { avatar_url: googleAvatar });
          if (!saved) throw new Error('Profile not saved');
          setAvatarUrl(googleAvatar);
          onAvatarUpdated?.(googleAvatar);
          setShowOptions(false);
        } else {
          setError('No Google profile picture found. Please upload a photo instead.');
        }
      }
    } catch (error) {
      console.error('Failed to get Google avatar:', error);
      setError('Could not save your photo. Please try again.');
    }
  };

  const handleFileUpload = async (file: File) => {
    setError(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please choose a JPG, PNG, WEBP or GIF picture.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('The picture must be smaller than 5 MB.');
      return;
    }

    setIsUploading(true);
    setShowOptions(false);

    try {
      const fileExt = EXTENSIONS[file.type] || 'jpg';
      const fileName = `${userId}/avatar_${Date.now()}.${fileExt}`;

      const oldPath = ownStoragePath(avatarUrl, userId);

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type,
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      const newAvatarUrl = urlData.publicUrl;
      const saved = await db.updateUserProfile(userId, { avatar_url: newAvatarUrl });
      if (!saved) throw new Error('Profile not saved');
      setAvatarUrl(newAvatarUrl);
      onAvatarUpdated?.(newAvatarUrl);

      // Clear out the previous upload only once the new one is saved.
      if (oldPath) {
        await supabase.storage.from('avatars').remove([oldPath]);
      }
    } catch (error) {
      console.error('Failed to upload avatar:', error);
      setError('Could not upload your photo. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const removeAvatar = async () => {
    try {
      const path = ownStoragePath(avatarUrl, userId);
      const saved = await db.updateUserProfile(userId, { avatar_url: null });
      if (!saved) throw new Error('Profile not saved');
      if (path) {
        await supabase.storage.from('avatars').remove([path]);
      }
      setAvatarUrl(null);
      onAvatarUpdated?.(null);
      setShowOptions(false);
    } catch (error) {
      console.error('Failed to remove avatar:', error);
      setError('Could not remove your photo. Please try again.');
    }
  };

  const getInitials = () => {
    if (userEmail) {
      return userEmail.charAt(0).toUpperCase();
    }
    return 'U';
  };

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
        Profile Photo
      </p>
      
      <div className="flex items-center gap-4">
        {/* Avatar Preview */}
        <div className="relative">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-gray-200">
            {avatarUrl ? (
              <img 
                src={avatarUrl} 
                alt="Profile" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white text-2xl font-bold bg-emerald-500">
                {getInitials()}
              </div>
            )}
          </div>
          
          {isUploading && (
            <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center">
              <Loader2 size={24} className="text-white animate-spin" />
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex-1 space-y-2">
          {!showOptions ? (
            <button
              type="button"
              onClick={() => { setError(null); setShowOptions(true); }}
              className={cn(
                "px-4 py-2 rounded-xl font-semibold text-sm transition-all",
                "bg-gray-100 hover:bg-gray-200 text-gray-700"
              )}
            >
              Change Photo
            </button>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-2"
            >
              {/* Switch back to the Google photo */}
              {canUseGooglePhoto && (
              <button
                type="button"
                onClick={getGoogleAvatar}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 transition-all text-left"
              >
                <div className="w-6 h-6 rounded-full bg-white border border-gray-300 flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-4 h-4">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                </div>
                <span className="text-sm font-medium text-gray-700">Use my Google photo</span>
              </button>
              )}

              {/* Upload Custom Photo */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border-2 border-dashed cursor-pointer transition-all",
                  dragActive 
                    ? "border-emerald-400 bg-emerald-50" 
                    : "border-gray-300 hover:border-emerald-400 hover:bg-gray-50"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                  }}
                />
                <Upload size={18} className="text-gray-500" />
                <span className="text-sm text-gray-600">Upload Photo</span>
              </div>

              {/* Remove Photo */}
              {hasUploadedPhoto && (
                <button
                  type="button"
                  onClick={removeAvatar}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 transition-all text-rose-600"
                >
                  <Trash2 size={18} />
                  <span className="text-sm font-medium">{googlePhoto ? "Remove and use my Google photo" : "Remove Photo"}</span>
                </button>
              )}

              {/* Cancel */}
              <button
                type="button"
                onClick={() => setShowOptions(false)}
                className="w-full text-center text-sm text-gray-500 hover:text-gray-700 py-1"
              >
                Cancel
              </button>
            </motion.div>
          )}
        </div>
      </div>

      {error && (
        <p className="text-sm text-rose-600" role="alert">{error}</p>
      )}
    </div>
  );
}

export default ProfileAvatarUpload;