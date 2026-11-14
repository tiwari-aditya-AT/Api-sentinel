package com.apisentinel.api_sentinel.healthcheck;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface HealthCheckRepository
        extends JpaRepository<HealthCheck, Long> {

    @Modifying
    @Query("DELETE FROM HealthCheck h WHERE h.monitor.id = :monitorId")
    int deleteAllByMonitorId(@Param("monitorId") Long monitorId);

    List<HealthCheck> findByMonitor_IdOrderByCheckedAtDesc(
            Long monitorId, Pageable pageable);

    Optional<HealthCheck> findTopByMonitor_IdOrderByCheckedAtDesc(
            Long monitorId);
}
