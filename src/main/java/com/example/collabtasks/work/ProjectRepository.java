package com.example.collabtasks.work;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ProjectRepository extends JpaRepository<Project,UUID> {
    Optional<Project> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
    Page<Project> findByWorkspaceId(UUID workspaceId, Pageable pageable);
}
