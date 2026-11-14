package com.apisentinel.api_sentinel.healthcheck;

import com.apisentinel.api_sentinel.incident.IncidentService;
import com.apisentinel.api_sentinel.monitor.Monitor;
import com.apisentinel.api_sentinel.monitor.MonitorRepository;
import com.apisentinel.api_sentinel.monitor.TargetValidator;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;

@Service
public class HealthCheckService {

    private static final Logger logger =
            LoggerFactory.getLogger(HealthCheckService.class);

    private static final String STATUS_UP = "UP";
    private static final String STATUS_DOWN = "DOWN";

    private final IncidentService incidentService;
    private final MonitorRepository monitorRepository;
    private final HealthCheckRepository healthCheckRepository;
    private final TargetValidator targetValidator;
    private final Duration requestTimeout;
    private final HttpClient httpClient;

    public HealthCheckService(
            IncidentService incidentService,
            MonitorRepository monitorRepository,
            HealthCheckRepository healthCheckRepository,
            TargetValidator targetValidator,
            @Value("${monitoring.request-timeout-ms:5000}") long requestTimeoutMs) {

        this.incidentService = incidentService;
        this.monitorRepository = monitorRepository;
        this.healthCheckRepository = healthCheckRepository;
        this.targetValidator = targetValidator;
        this.requestTimeout = Duration.ofMillis(requestTimeoutMs);
        this.httpClient = HttpClient.newBuilder()
                // Health checks are simple GETs. HTTP/1.1 avoids HTTP/2
                // upgrade stalls against lightweight local dev servers.
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(this.requestTimeout)
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
    }

    public void checkMonitor(Long monitorId) {

        Monitor monitor = monitorRepository.findById(monitorId)
                .orElse(null);

        if (monitor == null || !Boolean.TRUE.equals(monitor.getActive())) {
            return;
        }

        String status = STATUS_DOWN;
        Integer httpStatusCode = null;
        String failureMessage = null;
        long start = System.nanoTime();

        try {
            URI uri = targetValidator.validate(monitor.getUrl());

            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(requestTimeout)
                    .header("User-Agent", "API-Sentinel/1.0")
                    .header("Accept", "*/*")
                    .GET()
                    .build();

            HttpResponse<Void> response = httpClient.send(
                    request,
                    HttpResponse.BodyHandlers.discarding()
            );

            httpStatusCode = response.statusCode();

            // Redirects are not followed (to avoid SSRF through redirects),
            // but a deliberate redirect is still a healthy response.
            if (httpStatusCode >= 200 && httpStatusCode < 400) {
                status = STATUS_UP;
            }

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            failureMessage = "Health check was interrupted";
        } catch (Exception ex) {
            failureMessage = ex.getMessage() == null
                    ? ex.getClass().getSimpleName()
                    : ex.getMessage();
        }

        long responseTimeMs = (System.nanoTime() - start) / 1_000_000;

        HealthCheck result = new HealthCheck(
                monitor,
                status,
                httpStatusCode,
                responseTimeMs,
                LocalDateTime.now()
        );

        Integer alertThreshold = monitor.getAlertResponseTimeMs();
        boolean alerted = !STATUS_UP.equals(status)
                || (alertThreshold != null && responseTimeMs > alertThreshold);
        result.setAlerted(alerted);

        healthCheckRepository.save(result);
        incidentService.processCheckResult(monitor, status);

        if (failureMessage != null) {
            logger.warn(
                    "Health check failed for monitor {} ({}): {}",
                    monitorId,
                    monitor.getUrl(),
                    failureMessage
            );
        }
    }
}
