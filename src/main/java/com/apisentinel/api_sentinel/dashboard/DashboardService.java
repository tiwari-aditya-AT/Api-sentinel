package com.apisentinel.api_sentinel.dashboard;

import com.apisentinel.api_sentinel.healthcheck.HealthCheck;
import com.apisentinel.api_sentinel.healthcheck.HealthCheckRepository;
import com.apisentinel.api_sentinel.incident.Incident;
import com.apisentinel.api_sentinel.incident.IncidentRepository;
import com.apisentinel.api_sentinel.incident.IncidentResponse;
import com.apisentinel.api_sentinel.monitor.Monitor;
import com.apisentinel.api_sentinel.monitor.MonitorRepository;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class DashboardService {

    private static final int RECENT_INCIDENTS = 6;

    private final MonitorRepository monitorRepository;
    private final HealthCheckRepository healthCheckRepository;
    private final IncidentRepository incidentRepository;

    public DashboardService(
            MonitorRepository monitorRepository,
            HealthCheckRepository healthCheckRepository,
            IncidentRepository incidentRepository) {
        this.monitorRepository = monitorRepository;
        this.healthCheckRepository = healthCheckRepository;
        this.incidentRepository = incidentRepository;
    }

    @Transactional(readOnly = true)
    public DashboardSummary getSummary(String email) {
        return buildOverview(email).summary();
    }

    @Transactional(readOnly = true)
    public DashboardOverview getOverview(String email) {
        return buildOverview(email);
    }

    private DashboardOverview buildOverview(String email) {

        List<Monitor> monitors =
                monitorRepository.findAllByOwner_EmailOrderByIdDesc(email);

        List<MonitorStatus> statuses = monitors.stream()
                .map(monitor -> MonitorStatus.from(
                        monitor,
                        latestCheck(monitor)
                ))
                .toList();

        long activeMonitors = statuses.stream()
                .filter(MonitorStatus::active)
                .count();

        // Paused monitors do not run checks, so their stale result must not
        // influence the live health counters.
        long healthyMonitors = statuses.stream()
                .filter(status -> status.active()
                        && "UP".equalsIgnoreCase(status.status()))
                .count();

        long downMonitors = statuses.stream()
                .filter(status -> status.active()
                        && "DOWN".equalsIgnoreCase(status.status()))
                .count();

        long alertingMonitors = statuses.stream()
                .filter(status -> status.active() && status.alerted())
                .count();

        long openIncidents =
                incidentRepository.countByMonitor_Owner_EmailAndStatus(
                        email,
                        Incident.STATUS_OPEN
                );

        DashboardSummary summary = new DashboardSummary(
                statuses.size(),
                activeMonitors,
                healthyMonitors,
                downMonitors,
                openIncidents,
                alertingMonitors
        );

        List<IncidentResponse> recentIncidents = incidentRepository
                .findAllByMonitor_Owner_EmailOrderByStartedAtDesc(
                        email,
                        PageRequest.of(0, RECENT_INCIDENTS))
                .stream()
                .map(IncidentResponse::from)
                .toList();

        return new DashboardOverview(summary, statuses, recentIncidents);
    }

    private HealthCheck latestCheck(Monitor monitor) {
        return healthCheckRepository
                .findTopByMonitor_IdOrderByCheckedAtDesc(monitor.getId())
                .orElse(null);
    }
}
