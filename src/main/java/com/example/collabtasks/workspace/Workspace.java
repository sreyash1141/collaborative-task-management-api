package com.example.collabtasks.workspace;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workspace")
public class Workspace {
    @Id UUID id;
    @Column(nullable = false, length = 120) String name;
    @Column(name = "owner_id", nullable = false) UUID ownerId;
    @Column(name = "created_at", nullable = false, updatable = false) Instant createdAt;

    protected Workspace() {}
    Workspace(String name, UUID ownerId) {
        this.id = UUID.randomUUID();
        this.name = name;
        this.ownerId = ownerId;
        this.createdAt = Instant.now();
    }
}
