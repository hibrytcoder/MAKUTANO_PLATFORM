ALTER TABLE orders
    DROP CONSTRAINT chk_orders_admin_review_status;

ALTER TABLE orders
    ADD CONSTRAINT chk_orders_admin_review_status
    CHECK (admin_review_status IN (
        'pending',
        'verified',
        'forwarded',
        'rejected',
        'not_required'
    ));

ALTER TABLE orders
    ALTER COLUMN admin_review_status SET DEFAULT 'not_required';

-- Release existing unreviewed supplier orders into the direct workflow.
UPDATE orders
SET admin_review_status = 'not_required'
WHERE admin_review_status = 'pending'
  AND status = 'pending_supplier_review';
