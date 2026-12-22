
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code TEXT NOT NULL UNIQUE,
    proforma_id UUID NOT NULL UNIQUE REFERENCES proforma_invoices(id),
    buyer_id UUID NOT NULL REFERENCES users(id),
    seller_id UUID NOT NULL REFERENCES supplier_profiles(id),
    transporter_id UUID REFERENCES transporter_profiles(id),
    payment_rail payment_rail_enum NOT NULL,
    payment_reference TEXT,
    escrow_status escrow_status_enum NOT NULL DEFAULT 'awaiting_proforma',
    gross_amount_tzs BIGINT NOT NULL,
    owner_fee_tzs BIGINT NOT NULL,
    seller_payout_tzs BIGINT NOT NULL,
    fleet_payout_tzs BIGINT NOT NULL DEFAULT 0,
    dispute_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    released_at TIMESTAMPTZ
);

CREATE INDEX idx_orders_buyer_id
ON orders(buyer_id);

CREATE INDEX idx_orders_seller_id
ON orders(seller_id);

CREATE INDEX idx_orders_escrow_status
ON orders(escrow_status);

CREATE TABLE order_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    stage TEXT NOT NULL,
    label TEXT NOT NULL,
    location_note TEXT,
    completed BOOLEAN NOT NULL DEFAULT false,
    completed_at TIMESTAMPTZ
);
