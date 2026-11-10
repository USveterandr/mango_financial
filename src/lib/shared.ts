import { translations, type Language } from '../translations';

export const THEMES: Record<string, { primary: string, hover: string, shadow: string, border: string, bg: string, text: string, hex: string, icon: any }> = {
  creative: { primary: 'bg-violet-600', hover: 'hover:bg-violet-700', shadow: 'shadow-violet-600/20', border: 'border-violet-200', bg: 'bg-violet-50', text: 'text-violet-600', hex: '#7C3AED', icon: Palette },
  corporate: { primary: 'bg-blue-600', hover: 'hover:bg-blue-700', shadow: 'shadow-blue-600/20', border: 'border-blue-200', bg: 'bg-blue-50', text: 'text-blue-600', hex: '#2563EB', icon: Briefcase },
  eco: { primary: 'bg-emerald-600', hover: 'hover:bg-emerald-700', shadow: 'shadow-emerald-600/20', border: 'border-emerald-200', bg: 'bg-emerald-50', text: 'text-emerald-600', hex: '#059669', icon: Leaf },
  tech: { primary: 'bg-cyan-600', hover: 'hover:bg-cyan-700', shadow: 'shadow-cyan-600/20', border: 'border-cyan-200', bg: 'bg-cyan-50', text: 'text-cyan-600', hex: '#0891B2', icon: Cpu },
  medical: { primary: 'bg-rose-600', hover: 'hover:bg-rose-700', shadow: 'shadow-rose-600/20', border: 'border-rose-200', bg: 'bg-rose-50', text: 'text-rose-600', hex: '#E11D48', icon: Stethoscope },
};

// Import icons needed for THEMES
import { Palette, Briefcase, Leaf, Cpu, Stethoscope } from 'lucide-react';

// AI Helper functions (for client-side use with VITE_ prefix)
export async function aiGenerate(prompt: string, systemPrompt?: string): Promise<string> {
  try {
    const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
    const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
    
    const contents = [{ role: 'user', parts: [{ text: prompt }] }];
    if (systemPrompt) {
      contents.unshift({ role: 'model', parts: [{ text: systemPrompt }] });
    }

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents, generationConfig: { temperature: 0.7, maxOutputTokens: 2048 } }),
    });

    if (!response.ok) throw new Error('Gemini API error');
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } catch {
    // Fallback to API route
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, systemPrompt }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    return data.text || '';
  }
}

export async function aiOpenRouter(prompt: string, systemPrompt?: string): Promise<string> {
  const res = await fetch('/api/ai/openrouter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, systemPrompt }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.text || '';
}

// Type exports for use across the app
export interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
  user_id?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  budget: number;
}

export interface UserProfile {
  profession: string;
  subscription: string;
  isEarlyBird: boolean;
  currency: string;
  uid: string;
  tutorialCompleted?: boolean;
  autoInvest?: boolean;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  completed: boolean;
}

// Re-export translations helper
export { translations };
export type { Language };
