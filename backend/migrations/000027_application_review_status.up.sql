ALTER TABLE supplier_profiles ADD COLUMN application_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE supplier_profiles ADD COLUMN rejection_reason TEXT;
UPDATE supplier_profiles SET application_status = 'approved' WHERE is_verified = true;
ALTER TABLE supplier_profiles ADD CONSTRAINT supplier_application_status_check CHECK (application_status IN ('pending', 'approved', 'rejected'));
ALTER TABLE transporter_profiles ADD COLUMN application_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE transporter_profiles ADD COLUMN rejection_reason TEXT;
UPDATE transporter_profiles SET application_status = 'approved' WHERE is_verified = true;
ALTER TABLE transporter_profiles ADD CONSTRAINT transporter_application_status_check CHECK (application_status IN ('pending', 'approved', 'rejected'));
