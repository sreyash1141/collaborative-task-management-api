ALTER TABLE task ADD CONSTRAINT chk_task_status CHECK (status IN ('TODO', 'IN_PROGRESS', 'DONE'));
ALTER TABLE task ADD CONSTRAINT chk_task_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH'));
CREATE INDEX idx_task_assignee ON task(assignee_id);
CREATE INDEX idx_task_project_created ON task(project_id, created_at, id);
