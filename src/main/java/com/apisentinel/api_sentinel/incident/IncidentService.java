package com.apisentinel.api_sentinel.incident;

import com.apisentinel.api_sentinel.monitor.Monitor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class IncidentService {

    private final IncidentRepository incidentRepository;

    public IncidentService(IncidentRepository incidentRepository) {
        this.incidentRepository = incidentRepository;
    }

    @Transactional(readOnly = true)
    public List<IncidentResponse> getAll(String email) {
        return incidentRepository
                .findAllByMonitor_Owner_EmailOrderByStartedAtDesc(email)
                .stream()
                .map(IncidentResponse::from)
                .toList();
    }

    @Transactional
    public void processCheckResult(Monitor monitor, String status) {
        var openIncident = incidentRepository
                .findFirstByMonitor_IdAndStatusOrderByStartedAtDesc(
                        monitor.getId(),
                        Incident.STATUS_OPEN
                );

        if ("DOWN".equalsIgnoreCase(status)) {
            if (openIncident.isEmpty()) {
                incidentRepository.save(new Incident(monitor));
            }
        } else {
            openIncident.ifPresent(Incident::resolve);
        }
    }
}
