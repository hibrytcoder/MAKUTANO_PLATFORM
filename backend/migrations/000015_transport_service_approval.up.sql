ALTER TABLE transport_services
    ADD COLUMN status TEXT,
    ADD COLUMN description TEXT,
    ADD COLUMN rejection_reason TEXT,
    ADD COLUMN submitted_at TIMESTAMPTZ,
    ADD COLUMN reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN reviewed_at TIMESTAMPTZ,
    ADD COLUMN published_at TIMESTAMPTZ,
    ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Preserve existing publicly available services.
UPDATE transport_services
SET status = CASE
    WHEN is_available = TRUE THEN 'published'
    ELSE 'draft'
END;

ALTER TABLE transport_services
    ALTER COLUMN status SET DEFAULT 'draft',
    ALTER COLUMN status SET NOT NULL,
    ADD CONSTRAINT chk_transport_service_status
    CHECK (status IN (
        'draft',
        'pending_approval',
        'approved',
        'rejected',
        'published'
    ));

CREATE INDEX idx_transport_services_public
ON transport_services(status, is_available, origin_region, destination_region);

CREATE INDEX idx_transport_services_operator_status
ON transport_services(operator_id, status, created_at DESC);