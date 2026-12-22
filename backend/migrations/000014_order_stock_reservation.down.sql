DROP INDEX IF EXISTS idx_orders_transport_service_id;

ALTER TABLE order_items
DROP CONSTRAINT IF EXISTS chk_order_item_line_total_positive,
DROP CONSTRAINT IF EXISTS chk_order_item_unit_price_positive,
DROP COLUMN IF EXISTS line_total_tzs,
DROP COLUMN IF EXISTS unit_price_tzs;

ALTER TABLE orders
DROP COLUMN IF EXISTS transport_service_id,
DROP COLUMN IF EXISTS delivery_site;

ALTER TABLE products
DROP COLUMN IF EXISTS reserved_stock;