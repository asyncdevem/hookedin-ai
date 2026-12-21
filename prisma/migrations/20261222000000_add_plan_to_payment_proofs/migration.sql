-- Store the plan and billing period a customer paid for, so approval can
-- activate the right subscription instead of always granting Pro for a month.
ALTER TABLE payment_proofs ADD COLUMN IF NOT EXISTS plan_tier TEXT;
ALTER TABLE payment_proofs ADD COLUMN IF NOT EXISTS billing_period TEXT;
