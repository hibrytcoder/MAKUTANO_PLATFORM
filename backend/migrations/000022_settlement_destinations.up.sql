ALTER TABLE supplier_profiles
    ADD COLUMN settlement_method TEXT,
    ADD COLUMN settlement_provider TEXT,
    ADD COLUMN settlement_phone TEXT;

ALTER TABLE transporter_profiles
    ADD COLUMN settlement_account TEXT,
    ADD COLUMN settlement_method TEXT,
    ADD COLUMN settlement_provider TEXT,
    ADD COLUMN settlement_phone TEXT;

ALTER TABLE supplier_profiles
    ADD CONSTRAINT supplier_settlement_method_check
    CHECK (
        settlement_method IS NULL
        OR (
            settlement_method = 'bank'
            AND NULLIF(BTRIM(settlement_bank), '') IS NOT NULL
            AND NULLIF(BTRIM(settlement_account), '') IS NOT NULL
            AND settlement_provider IS NULL
            AND settlement_phone IS NULL
        )
        OR (
            settlement_method = 'mobile_money'
            AND NULLIF(BTRIM(settlement_provider), '') IS NOT NULL
            AND NULLIF(BTRIM(settlement_phone), '') IS NOT NULL
            AND settlement_bank IS NULL
            AND settlement_account IS NULL
        )
    );

ALTER TABLE transporter_profiles
    ADD CONSTRAINT transporter_settlement_method_check
    CHECK (
        settlement_method IS NULL
        OR (
            settlement_method = 'bank'
            AND NULLIF(BTRIM(settlement_bank), '') IS NOT NULL
            AND NULLIF(BTRIM(settlement_account), '') IS NOT NULL
            AND settlement_provider IS NULL
            AND settlement_phone IS NULL
        )
        OR (
            settlement_method = 'mobile_money'
            AND NULLIF(BTRIM(settlement_provider), '') IS NOT NULL
            AND NULLIF(BTRIM(settlement_phone), '') IS NOT NULL
            AND settlement_bank IS NULL
            AND settlement_account IS NULL
        )
    );
