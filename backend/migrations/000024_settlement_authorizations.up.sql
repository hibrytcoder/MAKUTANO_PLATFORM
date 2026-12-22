CREATE TABLE order_settlement_authorizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    authorized_by UUID NOT NULL REFERENCES users(id),
    total_amount_tzs BIGINT NOT NULL CHECK (total_amount_tzs > 0),
    status TEXT NOT NULL DEFAULT 'authorized_pending_transfer'
        CHECK (status IN (
            'authorized_pending_transfer',
            'partially_paid',
            'completed',
            'cancelled'
        )),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_settlement_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    authorization_id UUID NOT NULL REFERENCES order_settlement_authorizations(id) ON DELETE RESTRICT,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    beneficiary_type TEXT NOT NULL
        CHECK (beneficiary_type IN ('supplier', 'transporter')),
    beneficiary_profile_id UUID NOT NULL,
    amount_tzs BIGINT NOT NULL CHECK (amount_tzs > 0),
    destination_method TEXT NOT NULL
        CHECK (destination_method IN ('bank', 'mobile_money')),
    destination_bank TEXT,
    destination_provider TEXT,
    destination_last4 VARCHAR(4),
    status TEXT NOT NULL DEFAULT 'pending_provider'
        CHECK (status IN (
            'pending_provider',
            'processing',
            'succeeded',
            'failed',
            'cancelled'
        )),
    provider_reference TEXT,
    authorized_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (authorization_id, beneficiary_type),
    CHECK (
        (destination_method = 'bank'
            AND destination_bank IS NOT NULL
            AND destination_provider IS NULL)
        OR
        (destination_method = 'mobile_money'
            AND destination_provider IS NOT NULL
            AND destination_bank IS NULL)
    )
);

CREATE INDEX idx_settlement_transfers_order
    ON order_settlement_transfers(order_id);

CREATE INDEX idx_settlement_transfers_status
    ON order_settlement_transfers(status);