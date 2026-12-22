
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id UUID NOT NULL REFERENCES supplier_profiles(id) ON DELETE CASCADE,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    category product_category NOT NULL,
    subcategory TEXT NOT NULL,
    unit TEXT NOT NULL,
    retail_price_tzs BIGINT NOT NULL CHECK (retail_price_tzs > 0),
    b2b_price_tzs BIGINT NOT NULL CHECK (b2b_price_tzs > 0),
    b2b_moq INTEGER NOT NULL DEFAULT 1 CHECK (b2b_moq >= 1),
    stock_count INTEGER NOT NULL DEFAULT 0 CHECK (stock_count >= 0),
    depot_location TEXT NOT NULL,
    rating NUMERIC(3,2) NOT NULL DEFAULT 0.00,
    review_count INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_category_active
ON products(category, is_active);

CREATE INDEX idx_products_supplier_id
ON products(supplier_id);

CREATE TABLE product_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT false,
    sort_order INTEGER NOT NULL DEFAULT 0
);
