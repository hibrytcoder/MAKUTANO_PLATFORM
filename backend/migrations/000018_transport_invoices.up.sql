CREATE TABLE transport_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number VARCHAR(80) NOT NULL UNIQUE,
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id),
    transporter_id UUID NOT NULL REFERENCES transporter_profiles(id),
    buyer_id UUID NOT NULL REFERENCES users(id),
    transport_service_id UUID NOT NULL REFERENCES transport_services(id),

    service_title TEXT NOT NULL,
    corridor_label TEXT NOT NULL,

    transport_charge_tzs BIGINT NOT NULL CHECK (transport_charge_tzs > 0),
    platform_fee_basis_points INTEGER NOT NULL
        CHECK (platform_fee_basis_points >= 0 AND platform_fee_basis_points <= 10000),
    platform_fee_tzs BIGINT NOT NULL CHECK (platform_fee_tzs >= 0),
    transporter_net_earnings_tzs BIGINT NOT NULL
        CHECK (transporter_net_earnings_tzs >= 0),
    total_payable_tzs BIGINT NOT NULL CHECK (total_payable_tzs > 0),
    CONSTRAINT chk_transport_invoice_fee_split CHECK (platform_fee_tzs + transporter_net_earnings_tzs = transport_charge_tzs),
    CONSTRAINT chk_transport_invoice_customer_total CHECK (total_payable_tzs = transport_charge_tzs),

    status VARCHAR(20) NOT NULL DEFAULT 'issued'
        CHECK (status IN ('issued', 'cancelled')),

    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ
);

CREATE INDEX idx_transport_invoices_transporter
    ON transport_invoices(transporter_id, issued_at DESC);

CREATE INDEX idx_transport_invoices_buyer
    ON transport_invoices(buyer_id, issued_at DESC);
