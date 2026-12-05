package com.example.collabtasks.workspace;

import com.example.collabtasks.auth.UserRepository;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static com.example.collabtasks.workspace.Membership.Role.*;

@Service
@Transactional
public class WorkspaceService {
    private final WorkspaceRepository workspaces;
    private final MembershipRepository members;
    private final UserRepository users;
    private final com.example.collabtasks.work.TaskRepository tasks;

    public WorkspaceService(WorkspaceRepository workspaces, MembershipRepository members, UserRepository users, com.example.collabtasks.work.TaskRepository tasks) {
        this.workspaces = workspaces;
        this.members = members;
        this.users = users;
        this.tasks = tasks;
    }

    public record WorkspaceView(UUID id, String name, UUID ownerId) {
        static WorkspaceView of(Workspace workspace) {
            return new WorkspaceView(workspace.id, workspace.name, workspace.ownerId);
        }
    }
    public record MemberView(UUID userId, Membership.Role role) {
        static MemberView of(Membership member) { return new MemberView(member.userId, member.role); }
    }

    private UUID caller(Jwt jwt) {
        UUID id;
        try { id = UUID.fromString(jwt.getSubject()); }
        catch (IllegalArgumentException ex) { throw error(HttpStatus.UNAUTHORIZED, "Invalid user"); }
        if (!users.existsById(id)) throw error(HttpStatus.UNAUTHORIZED, "Invalid user");
        return id;
    }

    public WorkspaceView create(Jwt jwt, String name) {
        UUID userId = caller(jwt);
        Workspace workspace = workspaces.save(new Workspace(name.strip(), userId));
        members.save(new Membership(workspace.id, userId, OWNER));
        return WorkspaceView.of(workspace);
    }

    @Transactional(readOnly = true)
    public List<WorkspaceView> list(Jwt jwt) {
        return workspaces.findVisible(caller(jwt)).stream().map(WorkspaceView::of).toList();
    }

    @Transactional(readOnly = true)
    public WorkspaceView get(Jwt jwt, UUID id) {
        requireMember(id, caller(jwt));
        return WorkspaceView.of(workspaces.findById(id).orElseThrow(WorkspaceService::notFound));
    }

    public WorkspaceView rename(Jwt jwt, UUID id, String name) {
        Workspace workspace = locked(id);
        Membership actor = requireMember(id, caller(jwt));
        if (actor.role == MEMBER) throw forbidden();
        workspace.name = name.strip();
        return WorkspaceView.of(workspace);
    }

    @Transactional(readOnly = true)
    public List<MemberView> listMembers(Jwt jwt, UUID id) {
        requireMember(id, caller(jwt));
        return members.findByWorkspaceIdOrderByUserId(id).stream().map(MemberView::of).toList();
    }

    public MemberView addMember(Jwt jwt, UUID id, UUID userId, Membership.Role role) {
        locked(id);
        Membership actor = requireMember(id, caller(jwt));
        authorizeChange(actor, role);
        if (!users.existsById(userId)) throw error(HttpStatus.NOT_FOUND, "User not found");
        if (members.findByWorkspaceIdAndUserId(id, userId).isPresent())
            throw error(HttpStatus.CONFLICT, "User is already a workspace member");
        return MemberView.of(members.save(new Membership(id, userId, role)));
    }

    public MemberView changeRole(Jwt jwt, UUID id, UUID userId, Membership.Role role) {
        locked(id);
        Membership actor = requireMember(id, caller(jwt));
        Membership target = members.findByWorkspaceIdAndUserId(id, userId)
                .orElseThrow(WorkspaceService::notFound);
        if (target.role == OWNER) throw forbidden();
        // Role management belongs to the owner; admins cannot promote themselves.
        if (actor.role != OWNER) throw forbidden();
        authorizeChange(actor, role);
        target.role = role;
        return MemberView.of(target);
    }

    public void removeMember(Jwt jwt, UUID id, UUID userId) {
        locked(id);
        Membership actor = requireMember(id, caller(jwt));
        Membership target = members.findByWorkspaceIdAndUserId(id, userId)
                .orElseThrow(WorkspaceService::notFound);
        if (target.role == OWNER) throw forbidden();
        if (!actor.userId.equals(userId) && actor.role != OWNER
                && !(actor.role == ADMIN && target.role == MEMBER)) throw forbidden();
        tasks.unassignMember(id, userId, java.time.Instant.now());
        members.delete(target);
    }

    public void requireAccess(Jwt jwt, UUID id, boolean write, boolean management) {
        if (write) locked(id);
        Membership actor = requireMember(id, caller(jwt));
        if (management && actor.role == MEMBER) throw forbidden();
    }

    private void authorizeChange(Membership actor, Membership.Role role) {
        if (role == OWNER || actor.role == MEMBER || (actor.role == ADMIN && role != MEMBER))
            throw forbidden();
    }

    private Workspace locked(UUID id) {
        return workspaces.lockById(id).orElseThrow(WorkspaceService::notFound);
    }

    private Membership requireMember(UUID workspaceId, UUID userId) {
        // Hide workspace existence from non-members.
        return members.findByWorkspaceIdAndUserId(workspaceId, userId)
                .orElseThrow(WorkspaceService::notFound);
    }

    private static ResponseStatusException forbidden() { return error(HttpStatus.FORBIDDEN, "Insufficient workspace permissions"); }
    private static ResponseStatusException notFound() { return error(HttpStatus.NOT_FOUND, "Workspace or member not found"); }
    private static ResponseStatusException error(HttpStatus status, String message) {
        return new ResponseStatusException(status, message);
    }
}
