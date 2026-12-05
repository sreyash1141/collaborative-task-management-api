package com.example.collabtasks.work;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
public interface TaskRepository extends JpaRepository<WorkTask,UUID>, JpaSpecificationExecutor<WorkTask> {
    Optional<WorkTask> findByIdAndProjectId(UUID id, UUID projectId);
    void deleteByProjectId(UUID projectId);
    @Query("select t.deploymentState, count(t) from WorkTask t where t.projectId in (select p.id from Project p where p.workspaceId = :workspaceId) group by t.deploymentState")
    List<Object[]> deploymentCounts(@Param("workspaceId") UUID workspaceId);
    @Query("select t from WorkTask t where t.projectId in (select p.id from Project p where p.workspaceId = :workspaceId) and t.priority = :priority and t.status <> :done and t.warRoomId is not null order by t.warRoomOpenedAt desc, t.id")
    List<WorkTask> findActiveWarRooms(@Param("workspaceId") UUID workspaceId,
            @Param("priority") WorkTask.Priority priority, @Param("done") WorkTask.Status done);
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update WorkTask t set t.assigneeId = null, t.updatedAt = :now where t.assigneeId = :userId and t.projectId in (select p.id from Project p where p.workspaceId = :workspaceId)")
    void unassignMember(@Param("workspaceId") UUID workspaceId, @Param("userId") UUID userId, @Param("now") java.time.Instant now);
}
