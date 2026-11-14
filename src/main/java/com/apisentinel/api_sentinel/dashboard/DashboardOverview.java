package com.apisentinel.api_sentinel.dashboard;

import com.apisentinel.api_sentinel.incident.IncidentResponse;

import java.util.List;

public record DashboardOverview(
        DashboardSummary summary,
        List<MonitorStatus> monitors,
        List<IncidentResponse> recentIncidents
) {}
