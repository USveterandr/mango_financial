-- Store per-transaction currency code (e.g. USD, DOP) so multi-currency expenses stay separated
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS currency text;
