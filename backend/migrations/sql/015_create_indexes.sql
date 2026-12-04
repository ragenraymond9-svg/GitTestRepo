CREATE INDEX articles_search_vector_idx ON articles USING GIN (search_vector);
CREATE INDEX blogs_search_vector_idx ON blogs USING GIN (search_vector);

CREATE INDEX articles_author_status_idx ON articles (author_id, status);
CREATE INDEX blogs_author_status_idx ON blogs (author_id, status);
CREATE INDEX articles_category_status_idx ON articles (category_id, status);
CREATE INDEX blogs_category_status_idx ON blogs (category_id, status);

CREATE INDEX comments_created_at_idx ON comments (created_at DESC);
CREATE INDEX reactions_member_id_idx ON reactions (member_id);
CREATE INDEX links_created_at_idx ON links (created_at DESC);
CREATE INDEX media_assets_created_at_idx ON media_assets (created_at DESC);
