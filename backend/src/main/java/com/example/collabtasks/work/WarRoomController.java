package com.example.collabtasks.work;

import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/war-rooms")
public class WarRoomController {
    private final WorkService service;
    public WarRoomController(WorkService service) { this.service = service; }

    @GetMapping
    public List<WorkService.TaskView> list(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID workspaceId) {
        return service.warRooms(jwt, workspaceId);
    }
}
