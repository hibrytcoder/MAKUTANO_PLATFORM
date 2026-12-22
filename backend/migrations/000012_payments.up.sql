CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES orders(id) ON DELETE RESTRICT,

    payment_rail payment_rail_enum NOT NULL,

    provider_code TEXT NOT NULL
        CHECK (length(trim(provider_code)) BETWEEN 2 AND 50),

    merchant_reference TEXT NOT NULL UNIQUE,

    provider_reference TEXT,

    provider_event_id TEXT,

    idempotency_key TEXT NOT NULL UNIQUE,

    amount_tzs BIGINT NOT NULL
        CHECK (amount_tzs > 0),

    currency CHAR(3) NOT NULL DEFAULT 'TZS',

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'processing',
                'succeeded',
                'failed',
                'cancelled',
                'expired'
            )
        ),

    failure_code TEXT,

    failure_message TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    paid_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_payments_provider_reference
ON payments(provider_code, provider_reference)
WHERE provider_reference IS NOT NULL;

CREATE UNIQUE INDEX idx_payments_provider_event
ON payments(provider_code, provider_event_id)
WHERE provider_event_id IS NOT NULL;

CREATE UNIQUE INDEX idx_payments_one_success_per_order
ON payments(order_id)
WHERE status = 'succeeded';
CREATE UNIQUE INDEX idx_payments_one_active_per_order
ON payments(order_id)
WHERE status IN ('pending', 'processing');

CREATE INDEX idx_payments_order_id
ON payments(order_id);

CREATE INDEX idx_payments_status
ON payments(status);




