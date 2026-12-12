package com.example.collabtasks.work;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/workspaces/{workspaceId}")
public class TicketController {
    private final WorkService service;
    public TicketController(WorkService service) { this.service=service; }

    @GetMapping("/tickets")
    public WorkService.Results<WorkService.TaskView> search(@AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID workspaceId, @RequestParam(required=false) String q,
            @RequestParam(required=false) WorkTask.TicketType ticketType,
            @RequestParam(required=false) WorkTask.DeploymentState deploymentState,
            @RequestParam(required=false) UUID projectId, @RequestParam(required=false) WorkTask.Status status,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return service.search(jwt,workspaceId,q,ticketType,deploymentState,projectId,status,page,size);
    }

    @GetMapping("/deployments/summary")
    public WorkService.DeploymentSummary summary(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId) {
        return service.deploymentSummary(jwt,workspaceId);
    }

    @GetMapping("/deployments/calendar")
    public List<DeploymentWindow> calendar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @RequestParam Instant from, @RequestParam Instant to) {
        return service.deploymentCalendar(jwt, workspaceId, from, to);
    }

    public record DeploymentWindowRequest(@NotNull Instant startAt, @NotNull Instant endAt) {}

    @PutMapping("/projects/{projectId}/tasks/{taskId}/deployment/window")
    public WorkService.TaskView schedule(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId, @PathVariable UUID taskId, @Valid @RequestBody DeploymentWindowRequest request) {
        return service.scheduleDeployment(jwt, workspaceId, projectId, taskId, request.startAt(), request.endAt());
    }

    @DeleteMapping("/projects/{projectId}/tasks/{taskId}/deployment/window")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void clearSchedule(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId, @PathVariable UUID taskId) {
        service.clearDeploymentWindow(jwt, workspaceId, projectId, taskId);
    }

    public record DeploymentRequest(@NotNull WorkTask.DeploymentState deploymentState) {}
    @PatchMapping("/projects/{projectId}/tasks/{taskId}/deployment")
    public WorkService.TaskView deployment(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId,
            @PathVariable UUID projectId,@PathVariable UUID taskId,@Valid @RequestBody DeploymentRequest request) {
        return service.deployment(jwt,workspaceId,projectId,taskId,request.deploymentState());
    }
}
