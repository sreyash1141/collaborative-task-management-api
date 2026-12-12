package com.example.collabtasks.work;

import com.example.collabtasks.workspace.*;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static com.example.collabtasks.work.WorkController.*;

@Service
@Transactional
public class WorkService {
    private final WorkspaceService access;
    private final MembershipRepository members;
    private final ProjectRepository projects;
    private final TaskRepository tasks;
    public WorkService(WorkspaceService access, MembershipRepository members, ProjectRepository projects, TaskRepository tasks) {
        this.access=access; this.members=members; this.projects=projects; this.tasks=tasks;
    }
    public record ProjectView(UUID id, UUID workspaceId, String name, String description, Instant createdAt) {
        static ProjectView of(Project p) { return new ProjectView(p.id,p.workspaceId,p.name,p.description,p.createdAt); }
    }
    public record TaskView(UUID id, UUID projectId, String title, String description, WorkTask.Status status,
            WorkTask.Priority priority, UUID assigneeId, Instant dueAt, Instant createdAt, Instant updatedAt, WarRoomView warRoom,
            WorkTask.TicketType ticketType, WorkTask.DeploymentState deploymentState, Instant deployedAt,
            Instant deploymentStartAt, Instant deploymentEndAt) {
        static TaskView of(WorkTask t) { return new TaskView(t.id,t.projectId,t.title,t.description,t.status,t.priority,t.assigneeId,t.dueAt,t.createdAt,t.updatedAt,WarRoomView.of(t),t.ticketType,t.deploymentState,t.deployedAt,t.deploymentStartAt,t.deploymentEndAt); }
    }
    public record WarRoomView(UUID id, String state, String joinUrl, Instant openedAt) {
        static WarRoomView of(WorkTask task) {
            if (task.warRoomId == null) return null;
            String state = task.status == WorkTask.Status.DONE ? "RESOLVED"
                    : task.priority == WorkTask.Priority.HIGH ? "ACTIVE" : "INACTIVE";
            return new WarRoomView(task.warRoomId, state,
                    state.equals("ACTIVE") ? "https://meet.jit.si/OrbitWarRoom-" + task.warRoomId : null,
                    task.warRoomOpenedAt);
        }
    }
    public List<TaskView> warRooms(Jwt jwt, UUID workspace) {
        access.requireAccess(jwt, workspace, false, false);
        return tasks.findActiveWarRooms(workspace, WorkTask.Priority.HIGH, WorkTask.Status.DONE).stream().map(TaskView::of).toList();
    }
    public Results<TaskView> search(Jwt jwt, UUID workspace, String q, WorkTask.TicketType type,
            WorkTask.DeploymentState deployment, UUID projectId, WorkTask.Status status, int page, int size) {
        access.requireAccess(jwt,workspace,false,false);
        if(projectId!=null)project(workspace,projectId);
        return Results.of(tasks.findAll(TicketSearch.inWorkspace(workspace,q,type,deployment,projectId,status),
                paging(page,size)).map(TaskView::of));
    }
    public record DeploymentSummary(long totalTickets,long notPlanned,long readyForProduction,long deployed) {}
    @Transactional(readOnly = true)
    public List<DeploymentWindow> deploymentCalendar(Jwt jwt, UUID workspace, Instant from, Instant to) {
        access.requireAccess(jwt, workspace, false, false);
        if (!from.isBefore(to) || Duration.between(from, to).compareTo(Duration.ofDays(45)) > 0)
            throw bad("Calendar range must be positive and at most 45 days");
        return tasks.deploymentWindows(workspace, WorkTask.DeploymentState.READY_FOR_PRODUCTION, from, to);
    }

    public TaskView scheduleDeployment(Jwt jwt, UUID workspace, UUID projectId, UUID taskId,
            Instant start, Instant end) {
        access.requireAccess(jwt, workspace, true, true);
        project(workspace, projectId);
        WorkTask task = task(projectId, taskId);
        if (task.deploymentState != WorkTask.DeploymentState.READY_FOR_PRODUCTION)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Move the ticket to Ready for production before scheduling");
        start = start.truncatedTo(ChronoUnit.MICROS);
        end = end.truncatedTo(ChronoUnit.MICROS);
        if (!start.isBefore(end)) throw bad("Deployment window must end after it starts");
        task.deploymentStartAt = start;
        task.deploymentEndAt = end;
        task.updatedAt = Instant.now();
        return TaskView.of(task);
    }

    public void clearDeploymentWindow(Jwt jwt, UUID workspace, UUID projectId, UUID taskId) {
        access.requireAccess(jwt, workspace, true, true);
        project(workspace, projectId);
        WorkTask task = task(projectId, taskId);
        if (task.deploymentStartAt != null) {
            task.deploymentStartAt = null;
            task.deploymentEndAt = null;
            task.updatedAt = Instant.now();
        }
    }
    public DeploymentSummary deploymentSummary(Jwt jwt, UUID workspace) {
        access.requireAccess(jwt,workspace,false,false);
        long notPlanned=0,ready=0,deployed=0;
        for(Object[] row:tasks.deploymentCounts(workspace)) {
            long count=((Number)row[1]).longValue();
            switch((WorkTask.DeploymentState)row[0]) {
                case NOT_PLANNED -> notPlanned=count;
                case READY_FOR_PRODUCTION -> ready=count;
                case DEPLOYED -> deployed=count;
            }
        }
        return new DeploymentSummary(notPlanned+ready+deployed,notPlanned,ready,deployed);
    }
    public record Results<T>(List<T> content, int page, int size, long totalElements, int totalPages) {
        static <T> Results<T> of(Page<T> page) {
            return new Results<>(page.getContent(),page.getNumber(),page.getSize(),page.getTotalElements(),page.getTotalPages());
        }
    }
    public ProjectView createProject(Jwt jwt, UUID workspace, ProjectRequest request) {
        access.requireAccess(jwt,workspace,true,true);
        return ProjectView.of(projects.save(new Project(workspace,request.name(),request.description())));
    }
    public Results<ProjectView> projects(Jwt jwt, UUID workspace, int page, int size) {
        access.requireAccess(jwt,workspace,false,false);
        return Results.of(projects.findByWorkspaceId(workspace,paging(page,size)).map(ProjectView::of));
    }
    public ProjectView project(Jwt jwt, UUID workspace, UUID project) {
        access.requireAccess(jwt,workspace,false,false);
        return ProjectView.of(project(workspace,project));
    }
    public ProjectView updateProject(Jwt jwt, UUID workspace, UUID project, ProjectRequest request) {
        access.requireAccess(jwt,workspace,true,true);
        Project p=project(workspace,project); p.name=request.name().strip(); p.description=request.description();
        return ProjectView.of(p);
    }
    public void deleteProject(Jwt jwt, UUID workspace, UUID project) {
        access.requireAccess(jwt,workspace,true,true);
        Project p=project(workspace,project);
        tasks.deleteByProjectId(project);
        tasks.flush();
        projects.delete(p);
    }
    public TaskView createTask(Jwt jwt, UUID workspace, UUID project, TaskRequest request) {
        access.requireAccess(jwt,workspace,true,false); project(workspace,project);
        WorkTask task=new WorkTask(project); apply(task,workspace,request,jwt);
        return TaskView.of(tasks.save(task));
    }
    public TaskView task(Jwt jwt, UUID workspace, UUID project, UUID task) {
        access.requireAccess(jwt,workspace,false,false); project(workspace,project);
        return TaskView.of(task(project,task));
    }
    public TaskView updateTask(Jwt jwt, UUID workspace, UUID project, UUID task, TaskRequest request) {
        access.requireAccess(jwt,workspace,true,false); project(workspace,project);
        WorkTask t=task(project,task); apply(t,workspace,request,jwt); return TaskView.of(t);
    }
    public void deleteTask(Jwt jwt, UUID workspace, UUID project, UUID task) {
        access.requireAccess(jwt,workspace,true,false); project(workspace,project);
        tasks.delete(task(project,task));
    }
    public Results<TaskView> tasks(Jwt jwt, UUID workspace, UUID project, WorkTask.Status status,
            WorkTask.Priority priority, UUID assignee, String q, int page, int size) {
        access.requireAccess(jwt,workspace,false,false); project(workspace,project);
        Page<WorkTask> result=tasks.findAll(TicketSearch.inWorkspace(workspace,q,null,null,project,status).and((root,query,cb)->{
            List<Predicate> filters=new ArrayList<>();
            if(priority!=null) filters.add(cb.equal(root.get("priority"),priority));
            if(assignee!=null) filters.add(cb.equal(root.get("assigneeId"),assignee));
            return cb.and(filters.toArray(Predicate[]::new));
        }),paging(page,size));
        return Results.of(result.map(TaskView::of));
    }
    private void apply(WorkTask t, UUID workspace, TaskRequest r, Jwt jwt) {
        if(r.assigneeId()!=null && members.findByWorkspaceIdAndUserId(workspace,r.assigneeId()).isEmpty())
            throw bad("Assignee must belong to this workspace");
        t.title=r.title().strip(); t.description=r.description(); t.status=r.status(); t.priority=r.priority();
        t.assigneeId=r.assigneeId(); t.dueAt=r.dueAt(); t.updatedAt=Instant.now();
        if (r.ticketType()!=null) t.ticketType=r.ticketType();
        applyDeployment(t,workspace,jwt,r.deploymentState()==null?t.deploymentState:r.deploymentState());
        if (t.priority == WorkTask.Priority.HIGH && t.status != WorkTask.Status.DONE && t.warRoomId == null) {
            t.warRoomId = UUID.randomUUID();
            t.warRoomOpenedAt = Instant.now();
        }
    }
    private void applyDeployment(WorkTask task, UUID workspace, Jwt jwt, WorkTask.DeploymentState next) {
        if (task.deploymentState != next) {
            access.requireAccess(jwt,workspace,true,true);
            if (task.deploymentState == WorkTask.DeploymentState.DEPLOYED)
                throw new ResponseStatusException(HttpStatus.CONFLICT,"Deployed tickets cannot be moved back");
            if (next == WorkTask.DeploymentState.DEPLOYED && task.deploymentState != WorkTask.DeploymentState.READY_FOR_PRODUCTION)
                throw new ResponseStatusException(HttpStatus.CONFLICT,"Move the ticket to Ready for production first");
        }
        if (next != WorkTask.DeploymentState.NOT_PLANNED && task.status != WorkTask.Status.DONE)
            throw bad("Complete the ticket before planning or recording production deployment");
        if (next == WorkTask.DeploymentState.DEPLOYED && task.deployedAt == null) task.deployedAt=Instant.now();
        if (next != WorkTask.DeploymentState.READY_FOR_PRODUCTION) {
            task.deploymentStartAt = null;
            task.deploymentEndAt = null;
        }
        task.deploymentState=next;
    }
    public TaskView deployment(Jwt jwt, UUID workspace, UUID projectId, UUID taskId, WorkTask.DeploymentState state) {
        access.requireAccess(jwt,workspace,true,true); project(workspace,projectId);
        WorkTask task=task(projectId,taskId); applyDeployment(task,workspace,jwt,state);
        task.updatedAt=Instant.now(); return TaskView.of(task);
    }
    private Project project(UUID workspace, UUID id) {
        return projects.findByIdAndWorkspaceId(id,workspace).orElseThrow(WorkService::missing);
    }
    private WorkTask task(UUID project, UUID id) {
        return tasks.findByIdAndProjectId(id,project).orElseThrow(WorkService::missing);
    }
    private Pageable paging(int page,int size) {
        if(page<0 || size<1 || size>100) throw bad("Page must be nonnegative and size must be between 1 and 100");
        return PageRequest.of(page,size,Sort.by("createdAt").ascending().and(Sort.by("id").ascending()));
    }
    private static ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND,"Project or task not found"); }
    private static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST,message); }
}
