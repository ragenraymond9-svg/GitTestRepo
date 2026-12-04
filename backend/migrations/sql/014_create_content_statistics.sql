CREATE TABLE content_statistics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type varchar(16) NOT NULL,
  target_id uuid NOT NULL,
  total_views bigint NOT NULL DEFAULT 0,
  unique_views bigint NOT NULL DEFAULT 0,
  last_viewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_statistics_target_type_check CHECK (target_type IN ('article', 'blog')),
  CONSTRAINT content_statistics_unique_target UNIQUE (target_type, target_id)
);

CREATE INDEX content_statistics_target_idx ON content_statistics (target_type, target_id);

CREATE TRIGGER content_statistics_set_updated_at
BEFORE UPDATE ON content_statistics
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
