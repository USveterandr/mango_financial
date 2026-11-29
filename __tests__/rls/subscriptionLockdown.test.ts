import fs from 'fs';
import path from 'path';

const sql = fs.readFileSync(
  path.join(__dirname, '../../supabase/migrations/0002_subscription_tiers_and_profile_lockdown.sql'),
  'utf8'
);

describe('0002 migration: users cannot grant themselves a plan', () => {
  test('table-level write rights on profiles are revoked', () => {
    expect(sql).toMatch(/REVOKE INSERT, UPDATE ON public\.profiles FROM anon, authenticated/i);
  });

  test('only safe columns are granted back to authenticated', () => {
    const grants = [...sql.matchAll(/GRANT (?:INSERT|UPDATE) \(([^)]*)\) ON public\.profiles TO authenticated/gi)]
      .map((m) => m[1])
      .join(',');
    for (const col of ['subscription_tier', 'subscription_expires_at', 'subscription_is_trial', 'monthly_scan_count', 'scan_quota_reset_at', 'rc_app_user_id']) {
      expect(grants).not.toContain(col);
    }
  });

  test('quota functions are service_role only', () => {
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.consume_scan_quota\(UUID, INT\) FROM PUBLIC, anon, authenticated/i);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.consume_scan_quota\(UUID, INT\) TO service_role/i);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.refund_scan_quota\(UUID\) TO service_role/i);
  });
});
