CREATE TABLE order_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    submitted_by UUID NOT NULL REFERENCES users(id),
    delivery_method VARCHAR(40) NOT NULL,
    driver_name VARCHAR(150),
    driver_phone VARCHAR(30),
    vehicle_plate VARCHAR(40),
    tracking_reference VARCHAR(120),
    estimated_arrival TIMESTAMPTZ,
    delivery_notes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'prepared',
    dispatched_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT order_deliveries_status_check
        CHECK (status IN ('prepared', 'dispatched')),

    CONSTRAINT order_deliveries_method_check
        CHECK (length(trim(delivery_method)) > 0)
);

CREATE INDEX idx_order_deliveries_status
    ON order_deliveries(status);
