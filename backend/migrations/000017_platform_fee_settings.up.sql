CREATE TABLE platform_fee_settings (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    fee_basis_points INTEGER NOT NULL DEFAULT 500
        CHECK (fee_basis_points >= 0 AND fee_basis_points <= 10000),
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO platform_fee_settings (id, fee_basis_points)
VALUES (1, 500);
