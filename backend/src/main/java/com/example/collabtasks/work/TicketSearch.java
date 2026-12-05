package com.example.collabtasks.work;

import jakarta.persistence.criteria.*;
import java.util.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class TicketSearch {
    private TicketSearch() {}
    static Specification<WorkTask> inWorkspace(UUID workspace, String q, WorkTask.TicketType type,
            WorkTask.DeploymentState deployment, UUID project, WorkTask.Status status) {
        if(q!=null && q.length()>200) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Search must be at most 200 characters");
        return (root,query,cb)->{
            var scope=query.subquery(UUID.class);
            var p=scope.from(Project.class);
            scope.select(p.get("id")).where(cb.equal(p.get("workspaceId"),workspace));
            List<Predicate> filters=new ArrayList<>();
            filters.add(root.get("projectId").in(scope));
            if(project!=null)filters.add(cb.equal(root.get("projectId"),project));
            if(type!=null)filters.add(cb.equal(root.get("ticketType"),type));
            if(deployment!=null)filters.add(cb.equal(root.get("deploymentState"),deployment));
            if(status!=null)filters.add(cb.equal(root.get("status"),status));
            if(q!=null&&!q.isBlank()) for(String token:q.strip().toLowerCase(Locale.ROOT).split("\\s+")){
                String term="%"+token.replace("!","!!").replace("%","!%").replace("_","!_")+"%";
                Predicate text=cb.or(
                    cb.like(cb.lower(root.get("title")),term,'!'),
                    cb.like(cb.lower(cb.coalesce(root.get("description"),"")),term,'!'),
                    cb.like(cb.lower(root.get("ticketType").as(String.class)),term,'!')
                );
                try { text=cb.or(text,cb.equal(root.get("id"),UUID.fromString(token))); }
                catch(IllegalArgumentException ignored) { /* Ordinary keywords are not UUIDs. */ }
                filters.add(text);
            }
            return cb.and(filters.toArray(Predicate[]::new));
        };
    }
}
