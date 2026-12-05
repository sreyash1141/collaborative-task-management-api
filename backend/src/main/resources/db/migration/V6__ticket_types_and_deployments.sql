ALTER TABLE task ADD COLUMN ticket_type VARCHAR(30) NOT NULL DEFAULT 'TASK';
ALTER TABLE task ADD COLUMN deployment_state VARCHAR(30) NOT NULL DEFAULT 'NOT_PLANNED';
ALTER TABLE task ADD COLUMN deployed_at TIMESTAMPTZ;
ALTER TABLE task ADD CONSTRAINT chk_ticket_type CHECK (ticket_type IN
('TASK','STORY','JIRA','INCIDENT','SERVICE_REQUEST','CATALOGUE_TASK','CHANGE_REQUEST','BUG'));
ALTER TABLE task ADD CONSTRAINT chk_deployment_state CHECK (deployment_state IN
('NOT_PLANNED','READY_FOR_PRODUCTION','DEPLOYED'));
ALTER TABLE task ADD CONSTRAINT chk_deployment_metadata CHECK
((deployment_state = 'DEPLOYED' AND deployed_at IS NOT NULL) OR
 (deployment_state <> 'DEPLOYED' AND deployed_at IS NULL));
ALTER TABLE task ADD CONSTRAINT chk_completed_deployment CHECK
(deployment_state = 'NOT_PLANNED' OR status = 'DONE');
CREATE INDEX idx_task_type ON task(project_id, ticket_type);
CREATE INDEX idx_task_deployment ON task(deployment_state, project_id);
