-- Deleting an account, or a workspace, makes PostgreSQL look for every row that still points at
-- it. Without these indexes each lookup reads the whole table, so one person's deletion gets
-- slower with everyone else's data. Indexes only: no data, policy or grant changes.

CREATE INDEX IF NOT EXISTS idx_items_created_by ON app.items (created_by);
CREATE INDEX IF NOT EXISTS idx_items_updated_by ON app.items (updated_by);
CREATE INDEX IF NOT EXISTS idx_workspaces_owner ON app.workspaces (owner_id);
CREATE INDEX IF NOT EXISTS idx_outbox_intents_workspace ON app.outbox_intents (workspace_id);
CREATE INDEX IF NOT EXISTS idx_file_items_created_by ON app.file_items (created_by);
CREATE INDEX IF NOT EXISTS idx_file_versions_workspace ON app.file_versions (workspace_id);
CREATE INDEX IF NOT EXISTS idx_file_versions_created_by ON app.file_versions (created_by);
CREATE INDEX IF NOT EXISTS idx_upload_reservations_created_by ON app.upload_reservations (created_by);
CREATE INDEX IF NOT EXISTS idx_audit_events_actor ON app.audit_events (actor_id);
