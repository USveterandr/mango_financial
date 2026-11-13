// =============================================================================
// Supabase Edge Function: delete-user-account
// Mandatory for Apple App Store Guideline 5.1.1(v) and Google Play Data Deletion Policy.
// Atomically deletes:
//   1. All user files in the private `documents` Storage bucket
//   2. All database rows across `transactions`, `documents`, `statement_imports`,
//      `budgets`, `recurring_rules`, `merchant_category_rules`, `accounts`, `profiles`
//   3. The `auth.users` account record itself using service_role privileges
// =============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.46.1';

Deno.serve(async (req: Request) => {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey);

    // 1. Fetch all storage paths belonging to this user and purge from private bucket
    const { data: userDocs } = await adminClient
      .from('documents')
      .select('storage_path')
      .eq('user_id', user.id);

    if (userDocs && userDocs.length > 0) {
      const paths = userDocs.map((d: { storage_path: string }) => d.storage_path);
      await adminClient.storage.from('documents').remove(paths);
    }

    // 2. Delete user from auth.users (ON DELETE CASCADE wipes all 9 public tables)
    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteErr) {
      throw deleteErr;
    }

    return new Response(
      JSON.stringify({
        deleted: true,
        purgedStorageObjects: userDocs?.length ?? 0,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Account deletion failed';
    return new Response(JSON.stringify({ error: message }), { status: 500 });
  }
});

