CREATE TABLE view_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type varchar(16) NOT NULL,
  target_id uuid NOT NULL,
  member_id uuid REFERENCES members(id) ON DELETE SET NULL,
  visitor_ref varchar(128) NOT NULL,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT view_events_target_type_check CHECK (target_type IN ('article', 'blog'))
);

CREATE INDEX view_events_target_idx ON view_events (target_type, target_id, viewed_at DESC);
CREATE INDEX view_events_visitor_idx ON view_events (target_type, target_id, visitor_ref, viewed_at DESC);
CREATE INDEX view_events_member_id_idx ON view_events (member_id);
