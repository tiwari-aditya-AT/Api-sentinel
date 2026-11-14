package com.apisentinel.api_sentinel.healthcheck;

import java.time.LocalDateTime;

public record HealthCheckResponse(
        Long id,
        String status,
        Integer httpStatusCode,
        long responseTimeMs,
        boolean alerted,
        LocalDateTime checkedAt
) {
    public static HealthCheckResponse from(HealthCheck check) {
        return new HealthCheckResponse(
                check.getId(),
                check.getStatus(),
                check.getHttpStatusCode(),
                check.getResponseTimeMs(),
                check.isAlerted(),
                check.getCheckedAt()
        );
    }
}
