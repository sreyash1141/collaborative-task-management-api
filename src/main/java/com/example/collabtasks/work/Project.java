package com.example.collabtasks.work;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
@Entity
@Table(name="project")
public class Project {
    @Id UUID id;
    @Column(name="workspace_id", nullable=false) UUID workspaceId;
    @Column(nullable=false, length=120) String name;
    @Column(columnDefinition="text") String description;
    @Column(name="created_at", nullable=false) Instant createdAt;
    protected Project() {}
    Project(UUID workspaceId, String name, String description) {
        id=UUID.randomUUID(); this.workspaceId=workspaceId; this.name=name.strip();
        this.description=description; createdAt=Instant.now();
    }
}
