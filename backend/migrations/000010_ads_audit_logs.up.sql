
CREATE TABLE ad_banners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by UUID NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    short_copy TEXT NOT NULL,
    media_type ad_media_type NOT NULL,
    media_url TEXT NOT NULL,
    target_screen ad_target_screen NOT NULL,
    cta_label TEXT,
    internal_route TEXT NOT NULL DEFAULT '/orders',
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status ad_status_enum NOT NULL DEFAULT 'active',
    impressions BIGINT NOT NULL DEFAULT 0,
    clicks BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ad_banners_placement_window
ON ad_banners(target_screen, status, starts_at, ends_at);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID NOT NULL REFERENCES users(id),
    actor_label TEXT NOT NULL,
    action TEXT NOT NULL,
    target_entity TEXT NOT NULL,
    target_id TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_created_at
ON audit_logs(created_at DESC);
