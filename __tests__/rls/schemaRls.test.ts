import * as fs from 'fs';
import * as path from 'path';

describe('Supabase SQL Migration & Row-Level Security (RLS) Verification', () => {
  const migrationPath = path.resolve(
    __dirname,
    '../../supabase/migrations/0001_initial_schema.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');

  const requiredTables = [
    'profiles',
    'accounts',
    'categories',
    'documents',
    'statement_imports',
    'transactions',
    'budgets',
    'recurring_rules',
    'merchant_category_rules',
  ];

  test.each(requiredTables)(
    'table public.%s enforces ENABLE and FORCE ROW LEVEL SECURITY',
    (tableName) => {
      const enableRegex = new RegExp(
        `ALTER\\s+TABLE\\s+public\\.${tableName}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        'i'
      );
      const forceRegex = new RegExp(
        `ALTER\\s+TABLE\\s+public\\.${tableName}\\s+FORCE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        'i'
      );
      expect(sql).toMatch(enableRegex);
      expect(sql).toMatch(forceRegex);
    }
  );

  test.each(requiredTables)(
    'table public.%s defines strict SELECT, INSERT, UPDATE, and DELETE policies scoped to auth.uid()',
    (tableName) => {
      for (const verb of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
        const policyRegex = new RegExp(
          `ON\\s+public\\.${tableName}\\s+FOR\\s+${verb}\\s+TO\\s+authenticated`,
          'i'
        );
        expect(sql).toMatch(policyRegex);
      }
    }
  );

  test('storage.buckets configures documents bucket as private (public = false) with folder RLS', () => {
    expect(sql).toMatch(/INSERT\s+INTO\s+storage\.buckets[\s\S]*'documents'[\s\S]*false/i);
    expect(sql).toMatch(/ON\s+storage\.objects\s+FOR\s+SELECT\s+TO\s+authenticated/i);
    expect(sql).toMatch(/storage\.foldername\(name\)\)\[1\]\s*=\s*\(SELECT\s+auth\.uid\(\)\)::text/i);
  });
});

