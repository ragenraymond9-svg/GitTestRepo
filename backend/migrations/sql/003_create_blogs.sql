CREATE TABLE blogs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid REFERENCES members(id) ON DELETE SET NULL,
  title varchar(300) NOT NULL,
  slug varchar(340) NOT NULL,
  description text,
  content text,
  status varchar(32) NOT NULL DEFAULT 'draft',
  featured_thumbnail_id uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'C')
  ) STORED,
  CONSTRAINT blogs_status_check CHECK (status IN ('draft', 'published', 'archived'))
);

CREATE UNIQUE INDEX blogs_slug_lower_idx ON blogs (lower(slug));
CREATE INDEX blogs_author_id_idx ON blogs (author_id);
CREATE INDEX blogs_status_idx ON blogs (status) WHERE status = 'published';
CREATE INDEX blogs_published_at_idx ON blogs (published_at DESC);

CREATE TRIGGER blogs_set_updated_at
BEFORE UPDATE ON blogs
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
