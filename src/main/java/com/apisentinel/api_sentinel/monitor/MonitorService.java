package com.apisentinel.api_sentinel.monitor;

import com.apisentinel.api_sentinel.healthcheck.HealthCheckRepository;
import com.apisentinel.api_sentinel.incident.Incident;
import com.apisentinel.api_sentinel.incident.IncidentRepository;
import com.apisentinel.api_sentinel.monitor.dto.MonitorResponse;
import com.apisentinel.api_sentinel.user.AppUser;
import com.apisentinel.api_sentinel.user.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.List;

@Service
public class MonitorService {

    private final MonitorRepository monitorRepository;
    private final UserRepository userRepository;
    private final HealthCheckRepository healthCheckRepository;
    private final IncidentRepository incidentRepository;
    private final TargetValidator targetValidator;

    public MonitorService(
            MonitorRepository monitorRepository,
            UserRepository userRepository,
            HealthCheckRepository healthCheckRepository,
            IncidentRepository incidentRepository,
            TargetValidator targetValidator) {

        this.monitorRepository = monitorRepository;
        this.userRepository = userRepository;
        this.healthCheckRepository = healthCheckRepository;
        this.incidentRepository = incidentRepository;
        this.targetValidator = targetValidator;
    }

    private AppUser getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "User not found"));
    }

    private Monitor getOwnedMonitor(Long id, String email) {
        return monitorRepository.findByIdAndOwner_Email(id, email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Monitor not found"));
    }

    @Transactional(readOnly = true)
    public List<MonitorResponse> getAll(String email) {
        return monitorRepository
                .findAllByOwner_EmailOrderByIdDesc(email)
                .stream()
                .map(MonitorResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public MonitorResponse getById(Long id, String email) {
        return MonitorResponse.from(getOwnedMonitor(id, email));
    }

    @Transactional
    public MonitorResponse create(
            CreateMonitorRequest request,
            String email) {

        AppUser owner = getUser(email);
        URI target = validateTarget(request.url());

        Monitor monitor = new Monitor();
        monitor.setName(request.name().trim());
        monitor.setUrl(target.toString());
        monitor.setCheckIntervalSeconds(request.checkIntervalSeconds());
        monitor.setAlertResponseTimeMs(request.alertResponseTimeMs());
        monitor.setActive(true);
        monitor.setOwner(owner);

        return MonitorResponse.from(monitorRepository.save(monitor));
    }

    @Transactional
    public MonitorResponse update(
            Long id,
            UpdateMonitorRequest request,
            String email) {

        Monitor existing = getOwnedMonitor(id, email);
        URI target = validateTarget(request.url());

        boolean wasActive = Boolean.TRUE.equals(existing.getActive());
        boolean willBeActive = Boolean.TRUE.equals(request.active());

        existing.setName(request.name().trim());
        existing.setUrl(target.toString());
        existing.setCheckIntervalSeconds(request.checkIntervalSeconds());
        existing.setAlertResponseTimeMs(request.alertResponseTimeMs());
        existing.setActive(willBeActive);

        // A paused monitor will not be checked again, so close any incident
        // that is still open instead of leaving it open forever.
        if (wasActive && !willBeActive) {
            incidentRepository
                    .findFirstByMonitor_IdAndStatusOrderByStartedAtDesc(
                            id, "OPEN")
                    .ifPresent(Incident::resolve);
        }

        return MonitorResponse.from(monitorRepository.save(existing));
    }

    @Transactional
    public void delete(Long id, String email) {
        Monitor monitor = getOwnedMonitor(id, email);

        healthCheckRepository.deleteAllByMonitorId(id);
        incidentRepository.deleteAllByMonitorId(id);

        monitorRepository.delete(monitor);
    }

    private URI validateTarget(String url) {
        try {
            return targetValidator.validate(url);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    ex.getMessage(),
                    ex
            );
        }
    }
}
