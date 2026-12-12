package com.example.collabtasks.work;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
@Entity
@Table(name="task")
public class WorkTask {
    public enum Status { TODO, IN_PROGRESS, DONE }
    public enum Priority { LOW, MEDIUM, HIGH }
    public enum TicketType { TASK, STORY, JIRA, INCIDENT, SERVICE_REQUEST, CATALOGUE_TASK, CHANGE_REQUEST, BUG }
    public enum DeploymentState { NOT_PLANNED, READY_FOR_PRODUCTION, DEPLOYED }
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
    @Column(name="war_room_id", unique=true) UUID warRoomId;
    @Column(name="war_room_opened_at") Instant warRoomOpenedAt;
    @Enumerated(EnumType.STRING) @Column(name="ticket_type", nullable=false, length=30)
    TicketType ticketType = TicketType.TASK;
    @Enumerated(EnumType.STRING) @Column(name="deployment_state", nullable=false, length=30)
    DeploymentState deploymentState = DeploymentState.NOT_PLANNED;
    @Column(name="deployed_at") Instant deployedAt;
    @Column(name="deployment_start_at") Instant deploymentStartAt;
    @Column(name="deployment_end_at") Instant deploymentEndAt;
    protected WorkTask() {}
    WorkTask(UUID projectId) {
        id=UUID.randomUUID(); this.projectId=projectId; createdAt=Instant.now();
    }
}
