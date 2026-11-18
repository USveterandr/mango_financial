-- Keep each transaction's currency (USD, DOP, ...) so peso amounts stay pesos
-- after a reload. Rows saved before this stay empty and show as before.
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS currency TEXT;
