package com.example.collabtasks.work;

import com.example.collabtasks.workspace.*;
import java.time.Instant;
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
            WorkTask.Priority priority, UUID assigneeId, Instant dueAt, Instant createdAt, Instant updatedAt) {
        static TaskView of(WorkTask t) { return new TaskView(t.id,t.projectId,t.title,t.description,t.status,t.priority,t.assigneeId,t.dueAt,t.createdAt,t.updatedAt); }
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
        WorkTask task=new WorkTask(project); apply(task,workspace,request);
        return TaskView.of(tasks.save(task));
    }
    public TaskView task(Jwt jwt, UUID workspace, UUID project, UUID task) {
        access.requireAccess(jwt,workspace,false,false); project(workspace,project);
        return TaskView.of(task(project,task));
    }
    public TaskView updateTask(Jwt jwt, UUID workspace, UUID project, UUID task, TaskRequest request) {
        access.requireAccess(jwt,workspace,true,false); project(workspace,project);
        WorkTask t=task(project,task); apply(t,workspace,request); return TaskView.of(t);
    }
    public void deleteTask(Jwt jwt, UUID workspace, UUID project, UUID task) {
        access.requireAccess(jwt,workspace,true,false); project(workspace,project);
        tasks.delete(task(project,task));
    }
    public Results<TaskView> tasks(Jwt jwt, UUID workspace, UUID project, WorkTask.Status status,
            WorkTask.Priority priority, UUID assignee, String q, int page, int size) {
        access.requireAccess(jwt,workspace,false,false); project(workspace,project);
        if (q!=null && q.length()>200) throw bad("Search must be at most 200 characters");
        Page<WorkTask> result=tasks.findAll((root,query,cb)->{
            List<Predicate> filters=new ArrayList<>();
            filters.add(cb.equal(root.get("projectId"),project));
            if(status!=null) filters.add(cb.equal(root.get("status"),status));
            if(priority!=null) filters.add(cb.equal(root.get("priority"),priority));
            if(assignee!=null) filters.add(cb.equal(root.get("assigneeId"),assignee));
            if(q!=null && !q.isBlank()) {
                String term=q.strip().toLowerCase(Locale.ROOT).replace("!","!!").replace("%","!%").replace("_","!_");
                filters.add(cb.like(cb.lower(root.get("title")),"%"+term+"%",'!'));
            }
            return cb.and(filters.toArray(Predicate[]::new));
        },paging(page,size));
        return Results.of(result.map(TaskView::of));
    }
    private void apply(WorkTask t, UUID workspace, TaskRequest r) {
        if(r.assigneeId()!=null && members.findByWorkspaceIdAndUserId(workspace,r.assigneeId()).isEmpty())
            throw bad("Assignee must belong to this workspace");
        t.title=r.title().strip(); t.description=r.description(); t.status=r.status(); t.priority=r.priority();
        t.assigneeId=r.assigneeId(); t.dueAt=r.dueAt(); t.updatedAt=Instant.now();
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
