-- Track stock reserved by orders awaiting fulfilment.
ALTER TABLE products
ADD COLUMN reserved_stock INTEGER NOT NULL DEFAULT 0
CHECK (reserved_stock >= 0);

-- Preserve delivery details on the order itself.
-- Nullable to support historical orders.
ALTER TABLE orders
ADD COLUMN delivery_site TEXT,
ADD COLUMN transport_service_id UUID
REFERENCES transport_services(id) ON DELETE SET NULL;

-- Store agreed prices on order items.
ALTER TABLE order_items
ADD COLUMN unit_price_tzs BIGINT,
ADD COLUMN line_total_tzs BIGINT;

-- Recover historical unit prices from their proforma invoices.
-- Fall back to the product retail price when no matching invoice line exists.
WITH item_prices AS (
    SELECT
        oi.id AS order_item_id,
        COALESCE(
            (
                SELECT pli.unit_price_tzs
                FROM orders o
                JOIN proforma_line_items pli
                    ON pli.proforma_id = o.proforma_id
                WHERE o.id = oi.order_id
                  AND pli.product_id = oi.product_id
                ORDER BY pli.id
                LIMIT 1
            ),
            p.retail_price_tzs
        ) AS unit_price
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
)
UPDATE order_items oi
SET
    unit_price_tzs = ip.unit_price,
    line_total_tzs = ip.unit_price * oi.quantity::BIGINT
FROM item_prices ip
WHERE oi.id = ip.order_item_id;

ALTER TABLE order_items
ALTER COLUMN unit_price_tzs SET NOT NULL,
ALTER COLUMN line_total_tzs SET NOT NULL;

ALTER TABLE order_items
ADD CONSTRAINT chk_order_item_unit_price_positive
CHECK (unit_price_tzs > 0),
ADD CONSTRAINT chk_order_item_line_total_positive
CHECK (line_total_tzs > 0);

CREATE INDEX idx_orders_transport_service_id
ON orders(transport_service_id);