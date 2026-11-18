import { supabase } from './supabase-auth';

// An error from Mango's own server, with its HTTP status, so callers can tell
// "the server isn't set up" or "too large" apart from "the AI couldn't read it".
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const DEFAULT_NATIVE_API_BASE = 'https://mango.isaac-trinidad.work';

// Resolve relative /api/... paths to the live production origin when running
// inside a Capacitor native shell (where window.location.origin is https://localhost).
export function resolveApiUrl(path: string): string {
  if (!path.startsWith('/')) return path;
  const isNative =
    typeof window !== 'undefined' &&
    (Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
      window.location.protocol === 'capacitor:');
  if (!isNative) return path;
  const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_NATIVE_API_BASE).replace(/\/+$/, '');
  return `${base}${path}`;
}

// Calls Mango's own server (/api/...) with the signed-in user's Supabase token,
// so the server knows who is asking. AI and Stripe keys never reach the browser.
export async function apiPost<T = any>(path: string, body: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  let res: Response;
  try {
    res = await fetch(resolveApiUrl(path), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Mango could not reach its server. Check your connection and try again.', 0);
  }
  let json: any = {};
  try {
    json = await res.json();
  } catch {
    // A long AI scan streams its answer; if the connection drops part way the
    // body is cut off. That is a lost connection, not a bad answer.
    if (res.ok) {
      throw new ApiError('Mango lost the connection while reading. Try again.', 0);
    }
    json = {};
  }
  if (!res.ok || json?.error) {
    // Scans answer 200 at once and put the real status in the body.
    const status = res.ok && typeof json?.status === 'number' ? json.status : res.status;
    throw new ApiError(json?.error || `Request failed (${status})`, status);
  }
  return json as T;
}

export async function apiGet<T = any>(path: string): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  let res: Response;
  try {
    res = await fetch(resolveApiUrl(path), {
      method: 'GET',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new ApiError('Mango could not reach its server. Check your connection and try again.', 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.error) {
    throw new ApiError(json?.error || `Request failed (${res.status})`, res.status);
  }
  return json as T;
}

const CUT_OFF_NOTE = '\n\n*The answer was cut off because it was long. Tap Run again for a fresh plan.*';

export async function aiGenerate(prompt: string, systemPrompt?: string): Promise<string> {
  const data = await apiPost<{ text: string; truncated?: boolean }>('/api/ai/generate', { prompt, systemPrompt });
  return data.text ? data.text + (data.truncated ? CUT_OFF_NOTE : '') : '';
}

// Reads a text document (a CSV statement) into JSON. Asks the server for the
// larger output budget used for scans, and returns the raw text with no note
// appended, so the JSON stays parseable.
export async function aiScanText(prompt: string): Promise<string> {
  const data = await apiPost<{ text: string }>('/api/ai/generate', { prompt, scan: true });
  return data.text || '';
}

export async function aiGenerateMultimodal(prompt: string, base64Data: string, mimeType: string): Promise<string> {
  const data = await apiPost<{ text: string }>('/api/ai/generate', {
    prompt,
    multimodal: { data: base64Data, mimeType },
  });
  return data.text || '';
}

export async function aiOpenRouter(prompt: string, systemPrompt?: string): Promise<string> {
  const data = await apiPost<{ text: string; truncated?: boolean }>('/api/ai/openrouter', { prompt, systemPrompt });
  return data.text ? data.text + (data.truncated ? CUT_OFF_NOTE : '') : '';
}
