CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  slug varchar(140) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX tags_name_lower_idx ON tags (lower(name));
CREATE UNIQUE INDEX tags_slug_lower_idx ON tags (lower(slug));
