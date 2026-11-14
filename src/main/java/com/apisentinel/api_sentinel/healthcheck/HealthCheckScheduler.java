package com.apisentinel.api_sentinel.healthcheck;

import com.apisentinel.api_sentinel.monitor.Monitor;
import com.apisentinel.api_sentinel.monitor.MonitorRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
@ConditionalOnProperty(
        name = "monitoring.scheduler.enabled",
        havingValue = "true",
        matchIfMissing = true
)
public class HealthCheckScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(HealthCheckScheduler.class);

    private final MonitorRepository monitorRepository;
    private final HealthCheckService healthCheckService;
    private final HealthCheckRepository healthCheckRepository;

    public HealthCheckScheduler(
            MonitorRepository monitorRepository,
            HealthCheckService healthCheckService,
            HealthCheckRepository healthCheckRepository) {
        this.monitorRepository = monitorRepository;
        this.healthCheckService = healthCheckService;
        this.healthCheckRepository = healthCheckRepository;
    }

    @Scheduled(
            fixedDelayString = "${monitoring.fixed-delay-ms:10000}",
            initialDelayString = "${monitoring.initial-delay-ms:5000}"
    )
    public void runChecks() {
        for (Monitor monitor : monitorRepository.findByActiveTrue()) {
            try {
                boolean due = healthCheckRepository
                        .findTopByMonitor_IdOrderByCheckedAtDesc(monitor.getId())
                        .map(lastCheck -> !lastCheck.getCheckedAt()
                                .plusSeconds(monitor.getCheckIntervalSeconds())
                                .isAfter(LocalDateTime.now()))
                        .orElse(true);

                if (due) {
                    healthCheckService.checkMonitor(monitor.getId());
                }
            } catch (RuntimeException ex) {
                // One failing monitor must not stop the rest of the sweep.
                logger.error(
                        "Could not run health check for monitor {}",
                        monitor.getId(),
                        ex
                );
            }
        }
    }
}
