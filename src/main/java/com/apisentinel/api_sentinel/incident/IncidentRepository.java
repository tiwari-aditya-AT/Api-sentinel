package com.apisentinel.api_sentinel.incident;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface IncidentRepository
        extends JpaRepository<Incident, Long> {

    @Modifying
    @Query("DELETE FROM Incident i WHERE i.monitor.id = :monitorId")
    int deleteAllByMonitorId(@Param("monitorId") Long monitorId);

    Optional<Incident> findFirstByMonitor_IdAndStatusOrderByStartedAtDesc(
            Long monitorId, String status);

    long countByMonitor_Owner_EmailAndStatus(String email, String status);

    List<Incident> findAllByMonitor_Owner_EmailOrderByStartedAtDesc(
            String email);

    List<Incident> findAllByMonitor_Owner_EmailOrderByStartedAtDesc(
            String email, Pageable pageable);
}
