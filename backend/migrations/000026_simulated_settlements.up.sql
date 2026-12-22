ALTER TABLE order_settlement_authorizations
    DROP CONSTRAINT IF EXISTS order_settlement_authorizations_status_check;

ALTER TABLE order_settlement_authorizations
    ADD CONSTRAINT order_settlement_authorizations_status_check
    CHECK (status IN (
        'authorized_pending_transfer',
        'partially_paid',
        'completed',
        'cancelled',
        'simulation_completed'
    ));

ALTER TABLE order_settlement_authorizations
    ALTER COLUMN status SET DEFAULT 'simulation_completed';

ALTER TABLE order_settlement_transfers
    DROP CONSTRAINT IF EXISTS order_settlement_transfers_status_check;

ALTER TABLE order_settlement_transfers
    ADD CONSTRAINT order_settlement_transfers_status_check
    CHECK (status IN (
        'pending_provider',
        'processing',
        'succeeded',
        'failed',
        'cancelled',
        'simulated'
    ));

ALTER TABLE order_settlement_transfers
    ALTER COLUMN status SET DEFAULT 'simulated';

ALTER TABLE order_settlement_transfers
    DROP CONSTRAINT IF EXISTS order_settlement_transfers_check;

ALTER TABLE order_settlement_transfers
    DROP CONSTRAINT IF EXISTS order_settlement_transfers_destination_method_check;

ALTER TABLE order_settlement_transfers
    ADD CONSTRAINT order_settlement_transfers_destination_method_check
    CHECK (
        (
            destination_method = 'bank'
            AND destination_bank IS NOT NULL
            AND destination_provider IS NULL
        )
        OR
        (
            destination_method = 'mobile_money'
            AND destination_provider IS NOT NULL
            AND destination_bank IS NULL
        )
        OR
        (
            destination_method = 'simulation'
            AND destination_bank IS NULL
            AND destination_provider IS NULL
            AND destination_last4 IS NULL
        )
    );
