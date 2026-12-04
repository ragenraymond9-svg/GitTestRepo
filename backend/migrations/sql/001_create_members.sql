CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(320) NOT NULL,
  username varchar(64) NOT NULL,
  password_hash varchar(255) NOT NULL,
  role varchar(32) NOT NULL DEFAULT 'member',
  status varchar(32) NOT NULL DEFAULT 'active',
  display_name varchar(120),
  bio text,
  avatar_url text,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT members_role_check CHECK (role IN ('member', 'editor', 'administrator')),
  CONSTRAINT members_status_check CHECK (status IN ('active', 'pending', 'suspended', 'deactivated'))
);

CREATE UNIQUE INDEX members_email_lower_idx ON members (lower(email));
CREATE UNIQUE INDEX members_username_lower_idx ON members (lower(username));

CREATE TRIGGER members_set_updated_at
BEFORE UPDATE ON members
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
