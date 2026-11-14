package com.apisentinel.api_sentinel.healthcheck;

import com.apisentinel.api_sentinel.monitor.MonitorService;

import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/monitors")
public class HealthCheckHistoryController {

    private static final int DEFAULT_LIMIT = 50;
    private static final int MAX_LIMIT = 200;

    private final MonitorService monitorService;
    private final HealthCheckRepository healthCheckRepository;

    public HealthCheckHistoryController(
            MonitorService monitorService,
            HealthCheckRepository healthCheckRepository) {
        this.monitorService = monitorService;
        this.healthCheckRepository = healthCheckRepository;
    }

    @GetMapping("/{id}/health-checks")
    public List<HealthCheckResponse> getHistory(
            @PathVariable Long id,
            @RequestParam(defaultValue = "" + DEFAULT_LIMIT) int limit,
            @AuthenticationPrincipal String email) {

        // Throws 404 when the monitor does not belong to the caller.
        monitorService.getById(id, email);

        int safeLimit = Math.min(Math.max(limit, 1), MAX_LIMIT);

        return healthCheckRepository
                .findByMonitor_IdOrderByCheckedAtDesc(
                        id, PageRequest.of(0, safeLimit))
                .stream()
                .map(HealthCheckResponse::from)
                .toList();
    }
}
