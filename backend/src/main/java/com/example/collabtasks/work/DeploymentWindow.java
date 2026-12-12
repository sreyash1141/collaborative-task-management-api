package com.example.collabtasks.work;

import java.time.Instant;
import java.util.UUID;

public record DeploymentWindow(UUID id, UUID projectId, String projectName, String title,
        Instant deploymentStartAt, Instant deploymentEndAt) {}
