
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    email TEXT UNIQUE,
    phone TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role user_role NOT NULL,
    account_type account_scope NOT NULL DEFAULT 'b2c',
    kyc_status kyc_status_enum NOT NULL DEFAULT 'pending',
    preferred_lang TEXT NOT NULL DEFAULT 'English',
    preferred_currency TEXT NOT NULL DEFAULT 'TZS',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE supplier_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    tin_number TEXT NOT NULL UNIQUE,
    brela_number TEXT NOT NULL UNIQUE,
    depot_location TEXT NOT NULL,
    region TEXT NOT NULL,
    settlement_bank TEXT,
    settlement_account TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT false,
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMPTZ
);

CREATE TABLE transporter_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    tin_number TEXT NOT NULL,
    fleet_type TEXT NOT NULL,
    capacity_tons INTEGER NOT NULL CHECK (capacity_tons > 0),
    primary_corridors TEXT[] NOT NULL,
    vehicle_plate TEXT,
    settlement_bank TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT false,
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMPTZ
);
