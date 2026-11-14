package com.apisentinel.api_sentinel.dashboard;

public record DashboardSummary(
        long totalMonitors,
        long activeMonitors,
        long healthyMonitors,
        long downMonitors,
        long openIncidents,
        long alertingMonitors
) {}
