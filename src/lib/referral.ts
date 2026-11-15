// Referral codes: every user gets one, derived from their Supabase user id so
// no extra column is needed. "MANGO-" + base64url of the 16 UUID bytes (22
// chars). The Worker decodes it with the mirror functions in worker/index.ts
// to find the referrer when a referred subscriber pays their first bill.
export function referralCodeFor(userId: string): string | null {
  const hex = userId.replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(hex)) return null;
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return `MANGO-${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

export function referralLinkFor(userId: string): string | null {
  const code = referralCodeFor(userId);
  if (!code) return null;
  return `${window.location.origin}/?ref=${code}`;
}

// What GET /api/referrals returns: the referrer's clock — how many people they
// referred, how much $6 credit they earned and have coming, and when each
// pending credit lands.
export interface ReferralStats {
  referralCode: string | null;
  totalReferred: number;
  creditsEarnedDollars: number;
  creditsPendingDollars: number;
  nextCreditDate: string | null;
  referrals: {
    status: string;
    monthsPaid: number;
    creditGranted: boolean;
    creditDate: string | null;
    state: 'earned' | 'pending' | 'ended';
  }[];
}
