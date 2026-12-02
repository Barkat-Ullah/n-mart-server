CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(120) NOT NULL,
  slug VARCHAR(140) NOT NULL,
  image TEXT NOT NULL,
  description TEXT NULL,
  parent_id UUID NULL REFERENCES categories(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_title_active
  ON categories (LOWER(title))
  WHERE is_deleted = FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_slug_active
  ON categories (slug)
  WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_categories_parent_id
  ON categories (parent_id)
  WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_categories_sort_order
  ON categories (sort_order ASC, created_at DESC)
  WHERE is_deleted = FALSE;

DROP TRIGGER IF EXISTS trg_categories_set_updated_at ON categories;
CREATE TRIGGER trg_categories_set_updated_at
BEFORE UPDATE ON categories
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

