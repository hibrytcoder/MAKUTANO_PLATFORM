DROP INDEX IF EXISTS idx_transport_services_operator_status;
DROP INDEX IF EXISTS idx_transport_services_public;

ALTER TABLE transport_services
    DROP CONSTRAINT IF EXISTS chk_transport_service_status,
    DROP COLUMN IF EXISTS updated_at,
    DROP COLUMN IF EXISTS published_at,
    DROP COLUMN IF EXISTS reviewed_at,
    DROP COLUMN IF EXISTS reviewed_by,
    DROP COLUMN IF EXISTS submitted_at,
    DROP COLUMN IF EXISTS rejection_reason,
    DROP COLUMN IF EXISTS description,
    DROP COLUMN IF EXISTS status;