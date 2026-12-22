CREATE TYPE order_status_enum AS ENUM (
    'pending_supplier_review',
    'accepted',
    'rejected',
    'awaiting_payment',
    'processing',
    'completed',
    'cancelled'
);

ALTER TABLE orders
    ALTER COLUMN proforma_id DROP NOT NULL;

ALTER TABLE orders
    ALTER COLUMN payment_rail DROP NOT NULL;

ALTER TABLE orders
    ADD COLUMN status order_status_enum
    NOT NULL DEFAULT 'pending_supplier_review';

-- Preserve the progress of orders that already existed.
UPDATE orders
SET status = CASE escrow_status::text
    WHEN 'awaiting_proforma' THEN 'awaiting_payment'::order_status_enum
    WHEN 'held_in_escrow' THEN 'processing'::order_status_enum
    WHEN 'pod_pending' THEN 'processing'::order_status_enum
    WHEN 'released' THEN 'completed'::order_status_enum
    WHEN 'disputed' THEN 'processing'::order_status_enum
    WHEN 'refunded' THEN 'cancelled'::order_status_enum
    ELSE 'pending_supplier_review'::order_status_enum
END;

CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES orders(id) ON DELETE CASCADE,

    product_id UUID NOT NULL
        REFERENCES products(id) ON DELETE RESTRICT,

    product_name TEXT NOT NULL,
    sku TEXT NOT NULL,
    unit TEXT NOT NULL,

    quantity INTEGER NOT NULL CHECK (quantity > 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (order_id, product_id)
);

CREATE INDEX idx_order_items_order_id
    ON order_items(order_id);

CREATE INDEX idx_order_items_product_id
    ON order_items(product_id);

CREATE INDEX idx_orders_status
    ON orders(status);
