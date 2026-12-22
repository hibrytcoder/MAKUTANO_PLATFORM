
CREATE TABLE proof_of_delivery (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    confirmed_by UUID NOT NULL REFERENCES users(id),
    signature_url TEXT,
    photo_url TEXT,
    notes TEXT,
    confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
