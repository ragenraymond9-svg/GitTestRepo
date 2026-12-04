CREATE TABLE comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type varchar(16) NOT NULL,
  target_id uuid NOT NULL,
  author_id uuid REFERENCES members(id) ON DELETE CASCADE,
  content text NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'visible',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comments_target_type_check CHECK (target_type IN ('article', 'blog')),
  CONSTRAINT comments_status_check CHECK (status IN ('visible', 'hidden', 'deleted'))
);

CREATE INDEX comments_target_idx ON comments (target_type, target_id, created_at);
CREATE INDEX comments_author_id_idx ON comments (author_id);

CREATE TRIGGER comments_set_updated_at
BEFORE UPDATE ON comments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
