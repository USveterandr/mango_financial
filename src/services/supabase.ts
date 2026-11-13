import { createClient } from '@supabase/supabase-js';

const isTestEnv =
  typeof process !== 'undefined' && Boolean(process.env.JEST_WORKER_ID);

function getPlatformOS(): string {
  if (isTestEnv) return 'node';
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Platform } = require('react-native');
    return Platform?.OS ?? 'node';
  } catch {
    return 'node';
  }
}

const CHUNK_SIZE = 1800; // Safely below iOS/Android 2048-byte SecureStore limit

/**
 * Chunked Expo SecureStore adapter so large OAuth PKCE JWT sessions
 * are encrypted in the hardware keychain/keystore without hitting the 2KB limit.
 */
const ChunkedSecureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    const os = getPlatformOS();
    if (os === 'web' || os === 'node') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const SecureStore = require('expo-secure-store');
    const countStr = await SecureStore.getItemAsync(`${key}__chunks`);
    if (!countStr) {
      return SecureStore.getItemAsync(key);
    }
    const count = parseInt(countStr, 10);
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${key}__chunk_${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    const os = getPlatformOS();
    if (os === 'web' || os === 'node') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const SecureStore = require('expo-secure-store');
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      await SecureStore.deleteItemAsync(`${key}__chunks`);
      return;
    }
    const chunks = Math.ceil(value.length / CHUNK_SIZE);
    await SecureStore.setItemAsync(`${key}__chunks`, String(chunks));
    for (let i = 0; i < chunks; i++) {
      const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(`${key}__chunk_${i}`, slice);
    }
  },

  async removeItem(key: string): Promise<void> {
    const os = getPlatformOS();
    if (os === 'web' || os === 'node') {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const SecureStore = require('expo-secure-store');
    const countStr = await SecureStore.getItemAsync(`${key}__chunks`);
    if (countStr) {
      const count = parseInt(countStr, 10);
      for (let i = 0; i < count; i++) {
        await SecureStore.deleteItemAsync(`${key}__chunk_${i}`);
      }
      await SecureStore.deleteItemAsync(`${key}__chunks`);
    }
    await SecureStore.deleteItemAsync(key);
  },
};

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.local-dev-anon-key';

export const isSupabaseConfigured = Boolean(
  process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
);

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ChunkedSecureStoreAdapter,
    autoRefreshToken: !isTestEnv,
    persistSession: !isTestEnv,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

/**
 * Generates a short-lived (60-second) signed URL for viewing private financial documents.
 */
export async function getShortLivedDocumentUrl(
  storagePath: string
): Promise<string | null> {
  if (storagePath.startsWith('file://') || storagePath.startsWith('http')) {
    return storagePath;
  }
  const { data, error } = await supabase.storage
    .from('documents')
    .createSignedUrl(storagePath, 60);
  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

