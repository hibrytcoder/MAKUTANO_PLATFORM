CREATE TYPE user_role AS ENUM (
    'buyer',
    'supplier',
    'transporter',
    'admin'
);

CREATE TYPE account_scope AS ENUM ('b2c', 'b2b');

CREATE TYPE kyc_status_enum AS ENUM (
    'pending',
    'under_review',
    'approved',
    'rejected'
);

CREATE TYPE product_category AS ENUM (
    'construction_materials',
    'building_materials'
);

CREATE TYPE proforma_status AS ENUM (
    'draft',
    'awaiting_payment',
    'paid',
    'cancelled',
    'expired'
);

CREATE TYPE payment_rail_enum AS ENUM (
    'mobile_money',
    'bank_transfer'
);

CREATE TYPE escrow_status_enum AS ENUM (
    'awaiting_proforma',
    'held_in_escrow',
    'pod_pending',
    'released',
    'disputed',
    'refunded'
);

CREATE TYPE ad_media_type AS ENUM (
    'banner_image',
    'video_ad'
);

CREATE TYPE ad_target_screen AS ENUM (
    'marketplace_home_hero',
    'orders_proforma_screen',
    'seller_dashboard'
);

CREATE TYPE ad_status_enum AS ENUM (
    'active',
    'scheduled',
    'paused',
    'expired'
);