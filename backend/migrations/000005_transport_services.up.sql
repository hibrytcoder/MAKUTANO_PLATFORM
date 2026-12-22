CREATE TABLE transport_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    operator_id UUID NOT NULL REFERENCES transporter_profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    vehicle_type TEXT NOT NULL,
    capacity_tons INTEGER NOT NULL CHECK (capacity_tons > 0),
    origin_region TEXT NOT NULL,
    destination_region TEXT NOT NULL,
    corridor_label TEXT NOT NULL,
    estimated_transit TEXT NOT NULL,
    rate_tzs BIGINT NOT NULL CHECK (rate_tzs > 0),
    image_url TEXT,
    is_available BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_transport_available_regions
ON transport_services(is_available, origin_region, destination_region);