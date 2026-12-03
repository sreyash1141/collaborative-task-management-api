package com.example.collabtasks.workspace;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/workspaces")
public class WorkspaceController {
    private final WorkspaceService service;
    public WorkspaceController(WorkspaceService service) { this.service = service; }

    public record NameRequest(@NotBlank @Size(max = 120) String name) {}
    public record AddMemberRequest(@NotNull UUID userId, @NotNull Membership.Role role) {}
    public record RoleRequest(@NotNull Membership.Role role) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WorkspaceService.WorkspaceView create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NameRequest request) {
        return service.create(jwt, request.name());
    }

    @GetMapping
    public List<WorkspaceService.WorkspaceView> list(@AuthenticationPrincipal Jwt jwt) { return service.list(jwt); }

    @GetMapping("/{id}")
    public WorkspaceService.WorkspaceView get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.get(jwt, id);
    }

    @PatchMapping("/{id}")
    public WorkspaceService.WorkspaceView rename(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @Valid @RequestBody NameRequest request) { return service.rename(jwt, id, request.name()); }

    @GetMapping("/{id}/members")
    public List<WorkspaceService.MemberView> members(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.listMembers(jwt, id);
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkspaceService.MemberView add(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @Valid @RequestBody AddMemberRequest request) {
        return service.addMember(jwt, id, request.userId(), request.role());
    }

    @PatchMapping("/{id}/members/{userId}")
    public WorkspaceService.MemberView role(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @PathVariable UUID userId, @Valid @RequestBody RoleRequest request) {
        return service.changeRole(jwt, id, userId, request.role());
    }

    @DeleteMapping("/{id}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID userId) {
        service.removeMember(jwt, id, userId);
    }
}
