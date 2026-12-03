package com.example.collabtasks.workspace;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "workspace_member", uniqueConstraints = @UniqueConstraint(columnNames = {"workspace_id", "user_id"}))
public class Membership {
    public enum Role { OWNER, ADMIN, MEMBER }
    @Id UUID id;
    @Column(name = "workspace_id", nullable = false) UUID workspaceId;
    @Column(name = "user_id", nullable = false) UUID userId;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20) Role role;

    protected Membership() {}
    Membership(UUID workspaceId, UUID userId, Role role) {
        this.id = UUID.randomUUID();
        this.workspaceId = workspaceId;
        this.userId = userId;
        this.role = role;
    }
}
