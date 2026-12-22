UPDATE orders
SET admin_review_status = 'pending'
WHERE admin_review_status = 'not_required';

ALTER TABLE orders
    ALTER COLUMN admin_review_status SET DEFAULT 'pending';

ALTER TABLE orders
    DROP CONSTRAINT chk_orders_admin_review_status;

ALTER TABLE orders
    ADD CONSTRAINT chk_orders_admin_review_status
    CHECK (admin_review_status IN (
        'pending',
        'verified',
        'forwarded',
        'rejected'
    ));
