package com.example.collabtasks.work;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/projects")
public class WorkController {
    private final WorkService service;
    public WorkController(WorkService service) { this.service=service; }
    public record ProjectRequest(@NotBlank @Size(max=120) String name, @Size(max=10000) String description) {}
    public record TaskRequest(@NotBlank @Size(max=200) String title, @Size(max=10000) String description,
            @NotNull WorkTask.Status status, @NotNull WorkTask.Priority priority, UUID assigneeId, Instant dueAt,
            WorkTask.TicketType ticketType, WorkTask.DeploymentState deploymentState) {}

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public WorkService.ProjectView createProject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @Valid @RequestBody ProjectRequest request) { return service.createProject(jwt,workspaceId,request); }
    @GetMapping
    public WorkService.Results<WorkService.ProjectView> projects(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return service.projects(jwt,workspaceId,page,size);
    }
    @GetMapping("/{projectId}")
    public WorkService.ProjectView project(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId, @PathVariable UUID projectId) {
        return service.project(jwt,workspaceId,projectId);
    }
    @PutMapping("/{projectId}")
    public WorkService.ProjectView updateProject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId, @Valid @RequestBody ProjectRequest request) {
        return service.updateProject(jwt,workspaceId,projectId,request);
    }
    @DeleteMapping("/{projectId}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId, @PathVariable UUID projectId) {
        service.deleteProject(jwt,workspaceId,projectId);
    }
    @PostMapping("/{projectId}/tasks") @ResponseStatus(HttpStatus.CREATED)
    public WorkService.TaskView createTask(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId, @Valid @RequestBody TaskRequest request) {
        return service.createTask(jwt,workspaceId,projectId,request);
    }
    @GetMapping("/{projectId}/tasks")
    public WorkService.Results<WorkService.TaskView> tasks(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId, @RequestParam(required=false) WorkTask.Status status,
            @RequestParam(required=false) WorkTask.Priority priority, @RequestParam(required=false) UUID assigneeId,
            @RequestParam(required=false) String q, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        return service.tasks(jwt,workspaceId,projectId,status,priority,assigneeId,q,page,size);
    }
    @GetMapping("/{projectId}/tasks/{taskId}")
    public WorkService.TaskView task(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId, @PathVariable UUID taskId) { return service.task(jwt,workspaceId,projectId,taskId); }
    @PutMapping("/{projectId}/tasks/{taskId}")
    public WorkService.TaskView updateTask(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId, @PathVariable UUID taskId, @Valid @RequestBody TaskRequest request) {
        return service.updateTask(jwt,workspaceId,projectId,taskId,request);
    }
    @DeleteMapping("/{projectId}/tasks/{taskId}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTask(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId, @PathVariable UUID taskId) { service.deleteTask(jwt,workspaceId,projectId,taskId); }
}
