CREATE TABLE IF NOT EXISTS public.mobilograf_crm_orders (
    id TEXT PRIMARY KEY,
    owner_email TEXT NULL,
    order_data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS mobilograf_crm_orders_owner_email_idx
    ON public.mobilograf_crm_orders (LOWER(owner_email));
CREATE TABLE IF NOT EXISTS public.mobilograf_crm_state (
    singleton SMALLINT PRIMARY KEY DEFAULT 1 CHECK (singleton = 1),
    meta JSONB NOT NULL DEFAULT '{}'::JSONB,
    revision BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO public.mobilograf_crm_state (singleton, meta, revision)
VALUES (1, '{}'::JSONB, 0)
ON CONFLICT (singleton) DO NOTHING;