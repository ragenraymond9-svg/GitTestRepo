CREATE TABLE articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid REFERENCES members(id) ON DELETE SET NULL,
  title varchar(300) NOT NULL,
  slug varchar(340) NOT NULL,
  short_description text,
  content text NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'draft',
  featured_image_id uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(short_description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'C')
  ) STORED,
  CONSTRAINT articles_status_check CHECK (status IN ('draft', 'published', 'archived'))
);

CREATE UNIQUE INDEX articles_slug_lower_idx ON articles (lower(slug));
CREATE INDEX articles_author_id_idx ON articles (author_id);
CREATE INDEX articles_status_idx ON articles (status) WHERE status = 'published';
CREATE INDEX articles_published_at_idx ON articles (published_at DESC);

CREATE TRIGGER articles_set_updated_at
BEFORE UPDATE ON articles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
