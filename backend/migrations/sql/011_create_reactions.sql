CREATE TABLE reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  target_type varchar(16) NOT NULL,
  target_id uuid NOT NULL,
  reaction_type varchar(16) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reactions_target_type_check CHECK (target_type IN ('article', 'blog')),
  CONSTRAINT reactions_type_check CHECK (reaction_type IN ('like', 'love', 'helpful')),
  CONSTRAINT reactions_unique_per_member_target UNIQUE (member_id, target_type, target_id)
);

CREATE INDEX reactions_target_idx ON reactions (target_type, target_id);
