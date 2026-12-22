CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  full_name TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS store_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,
  concentration TEXT,
  description TEXT NOT NULL,
  short_description TEXT,
  notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  size_ml INTEGER NOT NULL CHECK (size_ml > 0),
  price_kobo BIGINT NOT NULL CHECK (price_kobo >= 0),
  currency TEXT NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  image_url TEXT NOT NULL,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  active BOOLEAN NOT NULL DEFAULT FALSE,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  checkout_token TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES app_users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  delivery_zone TEXT NOT NULL,
  delivery_fee_kobo BIGINT NOT NULL DEFAULT 0 CHECK (delivery_fee_kobo >= 0),
  subtotal_kobo BIGINT NOT NULL CHECK (subtotal_kobo >= 0),
  total_kobo BIGINT NOT NULL CHECK (total_kobo >= 0),
  notes TEXT,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('paystack', 'bank_transfer')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'awaiting_verification', 'paid', 'failed', 'refunded')),
  order_status TEXT NOT NULL DEFAULT 'pending' CHECK (order_status IN ('pending', 'processing', 'fulfilled', 'cancelled', 'refunded')),
  paystack_reference TEXT UNIQUE,
  paid_at TIMESTAMPTZ,
  fulfilled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  brand TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_kobo BIGINT NOT NULL CHECK (unit_price_kobo >= 0),
  line_total_kobo BIGINT NOT NULL CHECK (line_total_kobo >= 0)
);

CREATE TABLE IF NOT EXISTS order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bank_transfer_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  content_base64 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_public_idx ON products(active, featured, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_email_idx ON orders(customer_email, created_at DESC);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items(order_id);
CREATE INDEX IF NOT EXISTS order_events_order_idx ON order_events(order_id, created_at DESC);

INSERT INTO store_settings (key, value, is_public) VALUES
  ('brand', '{"name":"Ramat Essence Luxe","tagline":"Smell Like Luxury. Feel Like Royalty.","slogan":"Smell Like Luxury. Feel Like Royalty."}'::jsonb, TRUE),
  ('contact', '{"email":"ramatluxeessence44@gmail.com","secondaryEmail":"","whatsapp":"2349066197997"}'::jsonb, TRUE),
  ('social', '{"instagram":"https://www.instagram.com/ramat_essence","facebook":"https://www.facebook.com/profile.php?id=61597999071946","tiktok":"https://www.tiktok.com/@ramatesseceluxe"}'::jsonb, TRUE),
  ('payments', '{"currency":"NGN","paystackPublicKey":"","bankName":"","accountName":"","accountNumber":""}'::jsonb, TRUE),
  ('delivery', '{"zones":[]}'::jsonb, TRUE),
  ('seo', '{"title":"Ramat Essence Luxe | Luxury fragrance store","description":"Original branded perfumes delivered across supported locations in Nigeria.","keywords":"original perfumes Nigeria, luxury fragrance store, perfume delivery Nigeria"}'::jsonb, TRUE),
  ('analytics', '{}'::jsonb, TRUE),
  ('returnPolicy', '""'::jsonb, TRUE)
ON CONFLICT (key) DO NOTHING;
