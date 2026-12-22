DROP TABLE IF EXISTS order_items;

-- These constraints can only be restored if every order has
-- an invoice and a payment rail.
ALTER TABLE orders
    ALTER COLUMN proforma_id SET NOT NULL;

ALTER TABLE orders
    ALTER COLUMN payment_rail SET NOT NULL;

DROP INDEX IF EXISTS idx_orders_status;

ALTER TABLE orders
    DROP COLUMN IF EXISTS status;

DROP TYPE IF EXISTS order_status_enum;
