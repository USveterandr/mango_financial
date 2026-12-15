// Saves net worth items (assets and debts) to the Supabase net_worth_items
// table. Until that table exists (migration 20261213000001), or when offline,
// items are kept on this device so nothing typed in is lost.
import { supabase } from '../../lib/supabase-auth';
import type { NetWorthItem } from './wealthMath';

const localKey = (userId: string) => `mango.netWorth.${userId}`;

function readLocal(userId: string): NetWorthItem[] {
  try {
    const raw = window.localStorage.getItem(localKey(userId));
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeLocal(userId: string, items: NetWorthItem[]) {
  try {
    window.localStorage.setItem(localKey(userId), JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
}

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = String(error.message || '');
  return error.code === '42P01' || error.code === 'PGRST205' || (/net_worth_items/i.test(msg) && /does not exist|schema cache/i.test(msg));
}

function fromRow(r: any): NetWorthItem {
  return {
    id: String(r.id),
    kind: r.kind === 'liability' ? 'liability' : 'asset',
    type: r.type,
    name: String(r.name || ''),
    value: Number(r.value) || 0,
    currency: String(r.currency || 'USD'),
    symbol: r.symbol || undefined,
    quantity: r.quantity != null ? Number(r.quantity) : undefined,
    rate: r.rate != null ? Number(r.rate) : undefined,
    updatedAt: r.updated_at || undefined,
  };
}

const toRow = (userId: string, it: NetWorthItem) => ({
  id: it.id,
  user_id: userId,
  kind: it.kind,
  type: it.type,
  name: it.name,
  value: it.value,
  currency: it.currency,
  symbol: it.symbol ?? null,
  quantity: it.quantity ?? null,
  rate: it.rate ?? null,
  updated_at: new Date().toISOString(),
});

/** Loads items, uploading any that were saved only on this device. */
export async function loadNetWorthItems(userId: string): Promise<NetWorthItem[]> {
  const local = readLocal(userId);
  if (!supabase) return local;
  const { data, error } = await supabase.from('net_worth_items').select('*').eq('user_id', userId).order('created_at', { ascending: true });
  if (error) {
    if (!isMissingTable(error)) console.error('Error loading net worth items:', error);
    return local;
  }
  const remote = (data || []).map(fromRow);
  const remoteIds = new Set(remote.map(r => r.id));
  const unsaved = local.filter(l => !remoteIds.has(l.id));
  if (unsaved.length) {
    const { error: upErr } = await supabase.from('net_worth_items').upsert(unsaved.map(u => toRow(userId, u)));
    if (upErr) console.error('Error uploading device-only net worth items:', upErr);
  }
  const merged = [...remote, ...unsaved];
  writeLocal(userId, merged);
  return merged;
}

export async function saveNetWorthItem(userId: string, item: NetWorthItem, all: NetWorthItem[]): Promise<void> {
  const next = all.some(i => i.id === item.id) ? all.map(i => (i.id === item.id ? item : i)) : [...all, item];
  writeLocal(userId, next);
  if (!supabase) return;
  const { error } = await supabase.from('net_worth_items').upsert(toRow(userId, item));
  if (error && !isMissingTable(error)) throw error;
}

export async function deleteNetWorthItem(userId: string, id: string, all: NetWorthItem[]): Promise<void> {
  writeLocal(userId, all.filter(i => i.id !== id));
  if (!supabase) return;
  const { error } = await supabase.from('net_worth_items').delete().eq('id', id).eq('user_id', userId);
  if (error && !isMissingTable(error)) throw error;
}

/** Removes everything this module keeps on the device (used by the full reset). */
export function clearLocalNetWorth(userId: string) {
  try {
    window.localStorage.removeItem(localKey(userId));
  } catch {
    /* storage unavailable */
  }
}
