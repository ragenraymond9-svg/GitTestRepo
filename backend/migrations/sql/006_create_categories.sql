CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(160) NOT NULL,
  slug varchar(180) NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX categories_name_lower_idx ON categories (lower(name));
CREATE UNIQUE INDEX categories_slug_lower_idx ON categories (lower(slug));

ALTER TABLE articles ADD COLUMN category_id uuid REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE blogs ADD COLUMN category_id uuid REFERENCES categories(id) ON DELETE SET NULL;

CREATE INDEX articles_category_id_idx ON articles (category_id);
CREATE INDEX blogs_category_id_idx ON blogs (category_id);

CREATE TRIGGER categories_set_updated_at
BEFORE UPDATE ON categories
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
