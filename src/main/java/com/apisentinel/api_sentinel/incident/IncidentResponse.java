package com.apisentinel.api_sentinel.incident;

import java.time.LocalDateTime;

public record IncidentResponse(
        Long id,
        Long monitorId,
        String monitorName,
        String status,
        LocalDateTime startedAt,
        LocalDateTime resolvedAt
) {
    public static IncidentResponse from(Incident incident) {
        return new IncidentResponse(
                incident.getId(),
                incident.getMonitor().getId(),
                incident.getMonitor().getName(),
                incident.getStatus(),
                incident.getStartedAt(),
                incident.getResolvedAt()
        );
    }
}
