import { supabase } from './supabase-auth';

// Calls Mango's own server (/api/...) with the signed-in user's Supabase token,
// so the server knows who is asking. AI and Stripe keys never reach the browser.
export async function apiPost<T = any>(path: string, body: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.error) {
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json as T;
}

export async function aiGenerate(prompt: string, systemPrompt?: string): Promise<string> {
  const data = await apiPost<{ text: string }>('/api/ai/generate', { prompt, systemPrompt });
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
  const data = await apiPost<{ text: string }>('/api/ai/openrouter', { prompt, systemPrompt });
  return data.text || '';
}
