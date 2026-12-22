DROP INDEX IF EXISTS idx_proformas_admin_review_queue;
ALTER TABLE proforma_invoices
    DROP CONSTRAINT IF EXISTS chk_proformas_admin_review_status,
    DROP COLUMN IF EXISTS admin_forwarded_at,
    DROP COLUMN IF EXISTS admin_reviewed_at,
    DROP COLUMN IF EXISTS admin_reviewed_by,
    DROP COLUMN IF EXISTS admin_submitted_at,
    DROP COLUMN IF EXISTS admin_review_status;

DROP INDEX IF EXISTS idx_orders_admin_review_queue;
ALTER TABLE orders
    DROP CONSTRAINT IF EXISTS chk_orders_admin_review_status,
    DROP COLUMN IF EXISTS admin_forwarded_at,
    DROP COLUMN IF EXISTS admin_forwarded_by,
    DROP COLUMN IF EXISTS admin_verified_at,
    DROP COLUMN IF EXISTS admin_verified_by,
    DROP COLUMN IF EXISTS admin_review_status;