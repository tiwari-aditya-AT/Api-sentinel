package com.apisentinel.api_sentinel.monitor.dto;

import com.apisentinel.api_sentinel.monitor.Monitor;

import java.time.LocalDateTime;

public record MonitorResponse(
        Long id,
        String name,
        String url,
        Integer checkIntervalSeconds,
        Integer alertResponseTimeMs,
        Boolean active,
        LocalDateTime createdAt
) {
    public static MonitorResponse from(Monitor monitor) {
        return new MonitorResponse(
                monitor.getId(),
                monitor.getName(),
                monitor.getUrl(),
                monitor.getCheckIntervalSeconds(),
                monitor.getAlertResponseTimeMs(),
                monitor.getActive(),
                monitor.getCreatedAt()
        );
    }
}