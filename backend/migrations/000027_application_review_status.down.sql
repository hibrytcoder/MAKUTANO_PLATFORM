ALTER TABLE transporter_profiles DROP CONSTRAINT IF EXISTS transporter_application_status_check;
ALTER TABLE transporter_profiles DROP COLUMN IF EXISTS rejection_reason, DROP COLUMN IF EXISTS application_status;
ALTER TABLE supplier_profiles DROP CONSTRAINT IF EXISTS supplier_application_status_check;
ALTER TABLE supplier_profiles DROP COLUMN IF EXISTS rejection_reason, DROP COLUMN IF EXISTS application_status;
