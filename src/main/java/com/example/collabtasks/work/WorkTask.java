package com.example.collabtasks.work;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
@Entity
@Table(name="task")
public class WorkTask {
    public enum Status { TODO, IN_PROGRESS, DONE }
    public enum Priority { LOW, MEDIUM, HIGH }
    @Id UUID id;
    @Column(name="project_id", nullable=false) UUID projectId;
    @Column(nullable=false, length=200) String title;
    @Column(columnDefinition="text") String description;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=30) Status status;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=30) Priority priority;
    @Column(name="assignee_id") UUID assigneeId;
    @Column(name="due_at") Instant dueAt;
    @Column(name="created_at", nullable=false) Instant createdAt;
    @Column(name="updated_at", nullable=false) Instant updatedAt;
    protected WorkTask() {}
    WorkTask(UUID projectId) {
        id=UUID.randomUUID(); this.projectId=projectId; createdAt=Instant.now();
    }
}
