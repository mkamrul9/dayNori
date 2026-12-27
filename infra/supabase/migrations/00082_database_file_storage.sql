-- 00082_database_file_storage.sql
-- Optional file storage inside PostgreSQL, for a deployment without a storage service key
-- (ADR 0134). It plays the part of a private bucket: no login has direct access to the table,
-- and the API calls the functions below only after checking the person and the workspace.

CREATE TABLE IF NOT EXISTS app.file_blobs (
  object_path text PRIMARY KEY CHECK (length(object_path) <= 1024),
  workspace_id uuid NOT NULL REFERENCES app.workspaces(id) ON DELETE CASCADE,
  content_type text NOT NULL CHECK (length(content_type) <= 255),
  byte_size integer NOT NULL CHECK (byte_size BETWEEN 1 AND 20971520),
  content bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (octet_length(content) = byte_size)
);
CREATE INDEX IF NOT EXISTS idx_file_blobs_workspace ON app.file_blobs (workspace_id);
-- Photos and PDFs are already compressed.
ALTER TABLE app.file_blobs ALTER COLUMN content SET STORAGE EXTERNAL;
ALTER TABLE app.file_blobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE app.file_blobs FROM PUBLIC, daynori_runtime;

-- Returns 'stored', 'exists' (never overwrites) or 'full'. Everything shares one ceiling,
-- because a hosted free database refuses all writes, not only files, once it is full.
CREATE OR REPLACE FUNCTION app.store_file_blob(
  p_object_path text, p_content bytea, p_content_type text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp SET lock_timeout = '10s' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('daynori_file_blobs'));
  -- Unfinished uploads and expired export archives have no file record to remove them.
  DELETE FROM app.file_blobs b
  WHERE b.created_at < now() - interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM app.file_items f WHERE f.object_path = b.object_path)
    AND NOT EXISTS (SELECT 1 FROM app.file_versions v WHERE v.object_path = b.object_path);
  IF (SELECT COALESCE(sum(byte_size), 0) FROM app.file_blobs) + octet_length(p_content)
     > 209715200 THEN
    RETURN 'full';
  END IF;

  -- Paths are '<workspace>/…', 'exports/<workspace>/…' or 'imports/<workspace>/…'.
  INSERT INTO app.file_blobs (object_path, workspace_id, content_type, byte_size, content)
  VALUES (
    p_object_path,
    split_part(regexp_replace(p_object_path, '^(exports|imports)/', ''), '/', 1)::uuid,
    p_content_type, octet_length(p_content), p_content
  )
  ON CONFLICT (object_path) DO NOTHING;
  RETURN CASE WHEN FOUND THEN 'stored' ELSE 'exists' END;
END $$;

CREATE OR REPLACE FUNCTION app.describe_file_blob(p_object_path text)
RETURNS TABLE (byte_size integer, content_type text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT b.byte_size, b.content_type FROM app.file_blobs b WHERE b.object_path = p_object_path
$$;

CREATE OR REPLACE FUNCTION app.read_file_blob(p_object_path text) RETURNS bytea
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT b.content FROM app.file_blobs b WHERE b.object_path = p_object_path
$$;

CREATE OR REPLACE FUNCTION app.delete_file_blob(p_object_path text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  DELETE FROM app.file_blobs WHERE object_path = p_object_path
$$;

-- Erasing a file record erases its bytes in the same transaction, without a worker.
CREATE OR REPLACE FUNCTION app.erase_file_blob() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  DELETE FROM app.file_blobs WHERE object_path = OLD.object_path;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS trg_erase_file_blob ON app.file_items;
CREATE TRIGGER trg_erase_file_blob AFTER DELETE ON app.file_items
  FOR EACH ROW EXECUTE FUNCTION app.erase_file_blob();

REVOKE ALL ON FUNCTION app.store_file_blob(text, bytea, text), app.describe_file_blob(text),
  app.read_file_blob(text), app.delete_file_blob(text), app.erase_file_blob() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.store_file_blob(text, bytea, text), app.describe_file_blob(text),
  app.read_file_blob(text), app.delete_file_blob(text) TO daynori_runtime;
