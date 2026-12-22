
CREATE TABLE proforma_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number TEXT NOT NULL UNIQUE,
    buyer_id UUID NOT NULL REFERENCES users(id),
    seller_id UUID NOT NULL REFERENCES supplier_profiles(id),
    transporter_id UUID REFERENCES transporter_profiles(id),
    delivery_site TEXT NOT NULL,
    material_subtotal_tzs BIGINT NOT NULL CHECK (material_subtotal_tzs >= 0),
    transport_fee_tzs BIGINT NOT NULL DEFAULT 0 CHECK (transport_fee_tzs >= 0),
    platform_fee_tzs BIGINT NOT NULL DEFAULT 0 CHECK (platform_fee_tzs >= 0),
    total_payable_tzs BIGINT NOT NULL CHECK (total_payable_tzs > 0),
    status proforma_status NOT NULL DEFAULT 'draft',
    issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ
);

CREATE TABLE proforma_line_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    proforma_id UUID NOT NULL REFERENCES proforma_invoices(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    description TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price_tzs BIGINT NOT NULL CHECK (unit_price_tzs > 0),
    line_total_tzs BIGINT NOT NULL CHECK (line_total_tzs > 0)
);
