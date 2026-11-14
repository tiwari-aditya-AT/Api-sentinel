package com.apisentinel.api_sentinel.dashboard;

import com.apisentinel.api_sentinel.healthcheck.HealthCheck;
import com.apisentinel.api_sentinel.monitor.Monitor;

import java.time.LocalDateTime;

/**
 * Snapshot of one monitor as shown on the dashboard.
 */
public record MonitorStatus(
        Long id,
        String name,
        String url,
        boolean active,
        Integer checkIntervalSeconds,
        Integer alertResponseTimeMs,
        String status,
        Integer httpStatusCode,
        Long responseTimeMs,
        boolean alerted,
        LocalDateTime checkedAt
) {

    public static MonitorStatus from(Monitor monitor, HealthCheck latest) {

        String status;
        if (!Boolean.TRUE.equals(monitor.getActive())) {
            status = "PAUSED";
        } else if (latest == null) {
            status = "UNKNOWN";
        } else {
            status = latest.getStatus();
        }

        return new MonitorStatus(
                monitor.getId(),
                monitor.getName(),
                monitor.getUrl(),
                Boolean.TRUE.equals(monitor.getActive()),
                monitor.getCheckIntervalSeconds(),
                monitor.getAlertResponseTimeMs(),
                status,
                latest == null ? null : latest.getHttpStatusCode(),
                latest == null ? null : latest.getResponseTimeMs(),
                latest != null && latest.isAlerted(),
                latest == null ? null : latest.getCheckedAt()
        );
    }
}
