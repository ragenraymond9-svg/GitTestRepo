CREATE TABLE links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_url text NOT NULL,
  display_title varchar(255),
  description text,
  owner_id uuid REFERENCES members(id) ON DELETE SET NULL,
  article_id uuid REFERENCES articles(id) ON DELETE CASCADE,
  blog_id uuid REFERENCES blogs(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX links_owner_id_idx ON links (owner_id);
CREATE INDEX links_article_id_idx ON links (article_id);
CREATE INDEX links_blog_id_idx ON links (blog_id);

CREATE TRIGGER links_set_updated_at
BEFORE UPDATE ON links
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
