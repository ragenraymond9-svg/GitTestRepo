CREATE TABLE media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES members(id) ON DELETE SET NULL,
  storage_provider varchar(64) NOT NULL,
  storage_key text NOT NULL,
  url text,
  media_type varchar(32) NOT NULL,
  mime_type varchar(120) NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  duration numeric,
  thumbnail_ref text,
  processing_status varchar(32) NOT NULL DEFAULT 'pending',
  article_id uuid REFERENCES articles(id) ON DELETE SET NULL,
  blog_id uuid REFERENCES blogs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_assets_media_type_check CHECK (media_type IN ('video', 'audio', 'image', 'thumbnail')),
  CONSTRAINT media_assets_processing_status_check CHECK (processing_status IN ('pending', 'processing', 'ready', 'failed'))
);

ALTER TABLE articles
  ADD CONSTRAINT articles_featured_image_fk
  FOREIGN KEY (featured_image_id) REFERENCES media_assets(id) ON DELETE SET NULL;

ALTER TABLE blogs
  ADD CONSTRAINT blogs_featured_thumbnail_fk
  FOREIGN KEY (featured_thumbnail_id) REFERENCES media_assets(id) ON DELETE SET NULL;

CREATE INDEX media_assets_owner_id_idx ON media_assets (owner_id);
CREATE INDEX media_assets_status_idx ON media_assets (processing_status);
CREATE INDEX media_assets_blog_id_idx ON media_assets (blog_id);
CREATE INDEX media_assets_article_id_idx ON media_assets (article_id);

CREATE TRIGGER media_assets_set_updated_at
BEFORE UPDATE ON media_assets
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
