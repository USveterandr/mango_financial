-- Add payment_method column to transactions (cash, credit, or loan)
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS payment_method text
  CHECK (payment_method IN ('cash', 'credit', 'loan'));
