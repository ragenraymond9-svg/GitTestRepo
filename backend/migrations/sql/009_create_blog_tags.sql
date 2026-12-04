CREATE TABLE blog_tags (
  blog_id uuid NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blog_id, tag_id)
);

CREATE INDEX blog_tags_tag_id_idx ON blog_tags (tag_id);
