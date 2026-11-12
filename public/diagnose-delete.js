// Paste this in the browser console (F12 -> Console) while the app is running
// It will test the Supabase delete directly

(async () => {
  // Get the Supabase client from the app
  const { supabase } = await import('/src/supabase.ts');
  
  if (!supabase) {
    console.error('❌ Supabase client is NULL - check your environment variables');
    return;
  }
  
  console.log('✅ Supabase client exists');
  console.log('🔗 Supabase URL:', supabase.supabaseUrl);
  
  // Check session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  console.log('👤 Session:', session ? 'Active' : 'NONE');
  console.log('👤 User ID:', session?.user?.id);
  console.log('🔑 Token:', session?.access_token ? 'Present (first 20 chars: ' + session.access_token.substring(0, 20) + '...)' : 'MISSING');
  if (sessionError) console.error('❌ Session error:', sessionError);
  
  if (!session) {
    console.error('❌ No active session - please sign in first');
    return;
  }
  
  // Fetch current transactions
  const { data: txs, error: fetchError } = await supabase
    .from('transactions')
    .select('id, description, amount, user_id')
    .eq('user_id', session.user.id)
    .limit(5);
  
  console.log('📋 Transactions found:', txs?.length || 0);
  if (txs && txs.length > 0) {
    console.log('📋 First transaction:', txs[0]);
    console.log('📋 Transaction user_id:', txs[0].user_id);
    console.log('📋 Auth user_id:', session.user.id);
    console.log('📋 user_id match:', txs[0].user_id === session.user.id);
  }
  if (fetchError) console.error('❌ Fetch error:', fetchError);
  
  if (!txs || txs.length === 0) {
    console.log('⚠️ No transactions to test delete with');
    return;
  }
  
  // Try to delete the first transaction
  const testId = txs[0].id;
  console.log('🗑️ Attempting to delete transaction:', testId);
  
  const { data: deleteData, error: deleteError, status, statusText } = await supabase
    .from('transactions')
    .delete()
    .eq('id', testId)
    .select();
  
  console.log('📊 Delete response status:', status, statusText);
  console.log('📊 Delete response data:', deleteData);
  console.log('📊 Delete response error:', deleteError);
  
  if (deleteError) {
    console.error('❌ DELETE FAILED:', deleteError.message);
    console.error('❌ Error code:', deleteError.code);
    console.error('❌ Error details:', deleteError.details);
    console.error('❌ Error hint:', deleteError.hint);
  } else if (!deleteData || deleteData.length === 0) {
    console.error('❌ DELETE RETURNED 0 ROWS');
    console.error('❌ This means RLS is blocking the delete, or the row does not belong to this user');
    console.error('❌ Check that user_id in the transaction matches auth.uid()');
  } else {
    console.log('✅ DELETE SUCCEEDED:', deleteData);
  }
  
  // Check RLS policies
  console.log('');
  console.log('📝 If delete failed, run this SQL in Supabase SQL Editor:');
  console.log(`
-- Check existing policies
SELECT * FROM pg_policies WHERE tablename = 'transactions';

-- Fix: Drop and recreate delete policy with explicit type casting
DROP POLICY IF EXISTS "Users can delete their own transactions" ON transactions;
CREATE POLICY "Users can delete their own transactions" 
ON transactions FOR DELETE 
USING (auth.uid() = user_id);
  `);
})();
