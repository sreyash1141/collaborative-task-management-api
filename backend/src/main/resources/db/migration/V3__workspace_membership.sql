CREATE TABLE workspace_member (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app_user(id),
    role VARCHAR(20) NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER')),
    CONSTRAINT uq_workspace_member UNIQUE (workspace_id, user_id)
);

CREATE INDEX idx_workspace_member_user ON workspace_member(user_id);
CREATE UNIQUE INDEX uq_workspace_single_owner ON workspace_member(workspace_id) WHERE role = 'OWNER';

INSERT INTO workspace_member (id, workspace_id, user_id, role)
SELECT id, id, owner_id, 'OWNER' FROM workspace;
