package com.example.collabtasks.workspace;

import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface WorkspaceRepository extends JpaRepository<Workspace, UUID> {
    @Query("select w from Workspace w where w.id in (select m.workspaceId from Membership m where m.userId = :userId) order by w.createdAt, w.id")
    List<Workspace> findVisible(@Param("userId") UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from Workspace w where w.id = :id")
    Optional<Workspace> lockById(@Param("id") UUID id);
}
