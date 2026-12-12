ALTER TABLE task ADD COLUMN deployment_start_at TIMESTAMPTZ;
ALTER TABLE task ADD COLUMN deployment_end_at TIMESTAMPTZ;

ALTER TABLE task ADD CONSTRAINT chk_deployment_window CHECK (
    (deployment_start_at IS NULL AND deployment_end_at IS NULL)
    OR (deployment_state = 'READY_FOR_PRODUCTION'
        AND deployment_start_at IS NOT NULL AND deployment_end_at IS NOT NULL
        AND deployment_start_at < deployment_end_at)
);

CREATE INDEX idx_task_deployment_window
    ON task (project_id, deployment_start_at, deployment_end_at)
    WHERE deployment_start_at IS NOT NULL;
