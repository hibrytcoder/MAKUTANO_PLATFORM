ALTER TABLE orders
    ADD COLUMN admin_review_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    ADD COLUMN admin_verified_by UUID REFERENCES users(id),
    ADD COLUMN admin_verified_at TIMESTAMPTZ,
    ADD COLUMN admin_forwarded_by UUID REFERENCES users(id),
    ADD COLUMN admin_forwarded_at TIMESTAMPTZ;

ALTER TABLE orders
    ADD CONSTRAINT chk_orders_admin_review_status
    CHECK (admin_review_status IN ('pending', 'verified', 'forwarded', 'rejected'));

-- Preserve access and progress for orders created before this workflow.
UPDATE orders
SET admin_review_status = 'forwarded';

CREATE INDEX idx_orders_admin_review_queue
    ON orders(admin_review_status, created_at DESC);

ALTER TABLE proforma_invoices
    ADD COLUMN admin_review_status VARCHAR(20) NOT NULL DEFAULT 'not_submitted',
    ADD COLUMN admin_submitted_at TIMESTAMPTZ,
    ADD COLUMN admin_reviewed_by UUID REFERENCES users(id),
    ADD COLUMN admin_reviewed_at TIMESTAMPTZ,
    ADD COLUMN admin_forwarded_at TIMESTAMPTZ;

ALTER TABLE proforma_invoices
    ADD CONSTRAINT chk_proformas_admin_review_status
    CHECK (admin_review_status IN ('not_submitted', 'submitted', 'forwarded'));

-- Preserve invoices already sent to buyers or paid.
UPDATE proforma_invoices
SET admin_review_status = 'forwarded'
WHERE status IN ('awaiting_payment', 'paid', 'cancelled', 'expired');

CREATE INDEX idx_proformas_admin_review_queue
    ON proforma_invoices(admin_review_status, issued_at DESC);