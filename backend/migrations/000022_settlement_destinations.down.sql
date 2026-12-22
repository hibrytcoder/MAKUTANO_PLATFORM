ALTER TABLE supplier_profiles
    DROP CONSTRAINT IF EXISTS supplier_settlement_method_check;

ALTER TABLE transporter_profiles
    DROP CONSTRAINT IF EXISTS transporter_settlement_method_check;

ALTER TABLE supplier_profiles
    DROP COLUMN IF EXISTS settlement_method,
    DROP COLUMN IF EXISTS settlement_provider,
    DROP COLUMN IF EXISTS settlement_phone;

ALTER TABLE transporter_profiles
    DROP COLUMN IF EXISTS settlement_account,
    DROP COLUMN IF EXISTS settlement_method,
    DROP COLUMN IF EXISTS settlement_provider,
    DROP COLUMN IF EXISTS settlement_phone;
