package com.example.collabtasks.work;
import java.time.Instant;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
public interface TaskRepository extends JpaRepository<WorkTask,UUID>, JpaSpecificationExecutor<WorkTask> {
    Optional<WorkTask> findByIdAndProjectId(UUID id, UUID projectId);
    void deleteByProjectId(UUID projectId);
    @Query("select t.deploymentState, count(t) from WorkTask t where t.projectId in (select p.id from Project p where p.workspaceId = :workspaceId) group by t.deploymentState")
    List<Object[]> deploymentCounts(@Param("workspaceId") UUID workspaceId);
    @Query("""
            select new com.example.collabtasks.work.DeploymentWindow(
                t.id, p.id, p.name, t.title, t.deploymentStartAt, t.deploymentEndAt)
            from WorkTask t join Project p on p.id = t.projectId
            where p.workspaceId = :workspaceId and t.deploymentState = :state
                and t.deploymentStartAt < :to and t.deploymentEndAt > :from
            order by t.deploymentStartAt, t.id
            """)
    List<DeploymentWindow> deploymentWindows(@Param("workspaceId") UUID workspaceId,
            @Param("state") WorkTask.DeploymentState state, @Param("from") Instant from, @Param("to") Instant to);
    @Query("select t from WorkTask t where t.projectId in (select p.id from Project p where p.workspaceId = :workspaceId) and t.priority = :priority and t.status <> :done and t.warRoomId is not null order by t.warRoomOpenedAt desc, t.id")
    List<WorkTask> findActiveWarRooms(@Param("workspaceId") UUID workspaceId,
            @Param("priority") WorkTask.Priority priority, @Param("done") WorkTask.Status done);
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update WorkTask t set t.assigneeId = null, t.updatedAt = :now where t.assigneeId = :userId and t.projectId in (select p.id from Project p where p.workspaceId = :workspaceId)")
    void unassignMember(@Param("workspaceId") UUID workspaceId, @Param("userId") UUID userId, @Param("now") java.time.Instant now);
}
