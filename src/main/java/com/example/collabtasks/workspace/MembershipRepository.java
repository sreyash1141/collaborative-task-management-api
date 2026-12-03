package com.example.collabtasks.workspace;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MembershipRepository extends JpaRepository<Membership, UUID> {
    Optional<Membership> findByWorkspaceIdAndUserId(UUID workspaceId, UUID userId);
    List<Membership> findByWorkspaceIdOrderByUserId(UUID workspaceId);
}
