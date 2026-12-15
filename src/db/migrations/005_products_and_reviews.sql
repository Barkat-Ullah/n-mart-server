CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  slug VARCHAR(220) NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  old_price NUMERIC(12, 2) NULL CHECK (old_price IS NULL OR old_price >= 0),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  product_type VARCHAR(100) NOT NULL DEFAULT 'General',
  brand VARCHAR(100) NOT NULL,
  availability VARCHAR(20) NOT NULL DEFAULT 'In Stock'
    CHECK (availability IN ('In Stock', 'Pre-Order', 'Upcoming')),
  color VARCHAR(60) NOT NULL DEFAULT 'Default',
  colors TEXT[] NOT NULL DEFAULT ARRAY['Default']::TEXT[],
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sku VARCHAR(80) NOT NULL,
  specs JSONB NOT NULL DEFAULT '[]'::JSONB,
  image TEXT NOT NULL,
  images TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  image_alt VARCHAR(255) NOT NULL DEFAULT '',
  blend_white BOOLEAN NOT NULL DEFAULT FALSE,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 0.00 CHECK (rating >= 0 AND rating <= 5),
  review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_flash_deal BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_slug_active
  ON products (slug)
  WHERE is_deleted = FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku_active
  ON products (LOWER(sku))
  WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_products_category_id
  ON products (category_id)
  WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_products_created_by
  ON products (created_by)
  WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_products_price
  ON products (price)
  WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_products_rating
  ON products (rating DESC)
  WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_products_brand
  ON products (LOWER(brand))
  WHERE is_deleted = FALSE;

DROP TRIGGER IF EXISTS trg_products_set_updated_at ON products;
CREATE TRIGGER trg_products_set_updated_at
BEFORE UPDATE ON products
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_reviews_product_user
  ON product_reviews (product_id, user_id);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product_id
  ON product_reviews (product_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_product_reviews_set_updated_at ON product_reviews;
CREATE TRIGGER trg_product_reviews_set_updated_at
BEFORE UPDATE ON product_reviews
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
