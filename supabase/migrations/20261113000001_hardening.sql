-- Production hardening from the Supabase security and performance advisors.
-- Changes rules and limits only; no rows are added, changed or removed.

-- 1. Only signed-in users (for their own invoices) and the server may number
--    invoices. Signed-out visitors could call this and create rows for any id.
revoke execute on function public.get_next_invoice_number(text) from public, anon;
grant execute on function public.get_next_invoice_number(text) to authenticated, service_role;

-- 2. Pin the search path of the updated_at trigger function.
alter function public.update_updated_at_column() set search_path = public, pg_temp;

-- 3. Uploads: avatars and business logos are pictures, 5 MB at most.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']
where id in ('avatars', 'business-assets');

-- 4. Row rules: same meaning, but auth.uid() is worked out once per query
--    instead of once per row, which keeps lists fast as data grows.
do $$
declare
  t text;
begin
  foreach t in array array[
    'categories', 'transactions', 'goals', 'clients', 'invoices', 'payments',
    'recurring_invoices', 'invoice_sequences', 'documents', 'company_info', 'employees'
  ] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid())::text)
         with check (user_id = (select auth.uid())::text)', t);
  end loop;

  foreach t in array array['device_tokens', 'scheduled_notifications'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using ((user_id)::text = (select auth.uid())::text)
         with check ((user_id)::text = (select auth.uid())::text)', t);
  end loop;
end $$;

drop policy if exists "own profile" on public.user_profiles;
create policy "own profile" on public.user_profiles for all to authenticated
  using (id = (select auth.uid())::text)
  with check (id = (select auth.uid())::text);

drop policy if exists "own invoice items" on public.invoice_items;
create policy "own invoice items" on public.invoice_items for all to authenticated
  using (exists (select 1 from public.invoices i
                 where i.id = invoice_items.invoice_id and i.user_id = (select auth.uid())::text))
  with check (exists (select 1 from public.invoices i
                      where i.id = invoice_items.invoice_id and i.user_id = (select auth.uid())::text));

drop policy if exists "own invoice reminders" on public.invoice_reminders;
create policy "own invoice reminders" on public.invoice_reminders for all to authenticated
  using (exists (select 1 from public.invoices i
                 where i.id = invoice_reminders.invoice_id and i.user_id = (select auth.uid())::text))
  with check (exists (select 1 from public.invoices i
                      where i.id = invoice_reminders.invoice_id and i.user_id = (select auth.uid())::text));

-- 5. Index the one foreign key without one.
create index if not exists idx_recurring_invoices_client_id on public.recurring_invoices (client_id);
