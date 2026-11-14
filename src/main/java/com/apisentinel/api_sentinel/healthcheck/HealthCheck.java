package com.apisentinel.api_sentinel.healthcheck;

import com.apisentinel.api_sentinel.monitor.Monitor;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "health_checks")
public class HealthCheck {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "monitor_id", nullable = false)
    private Monitor monitor;

    @Column(nullable = false)
    private String status;

    private Integer httpStatusCode;

    @Column(nullable = false)
    private long responseTimeMs;

    // True when the check failed or exceeded the monitor's latency budget.
    // The column default lets ddl-auto=update add this column to a table that
    // already has rows (Flyway's V3 migration does the same for managed
    // environments).
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean alerted = false;

    @Column(nullable = false)
    private LocalDateTime checkedAt;

    protected HealthCheck() {
    }

    public HealthCheck(
            Monitor monitor,
            String status,
            Integer httpStatusCode,
            long responseTimeMs,
            LocalDateTime checkedAt) {
        this.monitor = monitor;
        this.status = status;
        this.httpStatusCode = httpStatusCode;
        this.responseTimeMs = responseTimeMs;
        this.checkedAt = checkedAt;
    }

    public Long getId() {
        return id;
    }

    public Monitor getMonitor() {
        return monitor;
    }

    public String getStatus() {
        return status;
    }

    public Integer getHttpStatusCode() {
        return httpStatusCode;
    }

    public long getResponseTimeMs() {
        return responseTimeMs;
    }

    public boolean isAlerted() {
        return alerted;
    }

    public void setAlerted(boolean alerted) {
        this.alerted = alerted;
    }

    public LocalDateTime getCheckedAt() {
        return checkedAt;
    }
}
