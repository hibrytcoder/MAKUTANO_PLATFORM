ALTER TABLE orders
    ADD COLUMN transport_status VARCHAR(20) NOT NULL DEFAULT 'not_required',
    ADD COLUMN transport_decision_at TIMESTAMPTZ,
    ADD COLUMN transport_rejection_reason TEXT;

ALTER TABLE orders
    ADD CONSTRAINT chk_orders_transport_status
    CHECK (transport_status IN (
        'not_required',
        'pending',
        'accepted',
        'rejected'
    ));

-- Existing accepted orders with an assigned transporter
-- become pending transport assignments.
UPDATE orders
SET transport_status = 'pending'
WHERE transporter_id IS NOT NULL
  AND status IN ('accepted', 'awaiting_payment', 'processing');

CREATE INDEX idx_orders_transporter_pending
    ON orders(transporter_id, transport_status)
    WHERE transporter_id IS NOT NULL;
