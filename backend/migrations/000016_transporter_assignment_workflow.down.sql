DROP INDEX IF EXISTS idx_orders_transporter_pending;

ALTER TABLE orders
    DROP CONSTRAINT IF EXISTS chk_orders_transport_status,
    DROP COLUMN IF EXISTS transport_rejection_reason,
    DROP COLUMN IF EXISTS transport_decision_at,
    DROP COLUMN IF EXISTS transport_status;
