-- Migration: Add Payment Settings Table
-- This migration creates a table for admin to store bank account and payment details

CREATE TABLE IF NOT EXISTS payment_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_name VARCHAR(255) NOT NULL,
  account_holder_name VARCHAR(255) NOT NULL,
  iban VARCHAR(34),
  swift_bic VARCHAR(11),
  account_number VARCHAR(50),
  routing_number VARCHAR(20),
  country VARCHAR(100) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  paypal_email VARCHAR(255),
  upi_id VARCHAR(100),
  additional_info TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index for active settings lookup
CREATE INDEX IF NOT EXISTS idx_payment_settings_active ON payment_settings(is_active);

-- Add comment
COMMENT ON TABLE payment_settings IS 'Stores admin bank account and payment details for manual payment processing';
