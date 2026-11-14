package com.apisentinel.api_sentinel.monitor;

import com.apisentinel.api_sentinel.monitor.dto.MonitorResponse;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/monitors")
public class MonitorController {

    private final MonitorService monitorService;

    public MonitorController(MonitorService monitorService) {
        this.monitorService = monitorService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MonitorResponse create(
            @Valid @RequestBody CreateMonitorRequest request,
            @AuthenticationPrincipal String email) {

        return monitorService.create(request, email);
    }

    @GetMapping
    public List<MonitorResponse> getAll(
            @AuthenticationPrincipal String email) {

        return monitorService.getAll(email);
    }

    @GetMapping("/{id}")
    public MonitorResponse getById(
            @PathVariable Long id,
            @AuthenticationPrincipal String email) {

        return monitorService.getById(id, email);
    }

    @PutMapping("/{id}")
    public MonitorResponse update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateMonitorRequest request,
            @AuthenticationPrincipal String email) {

        return monitorService.update(id, request, email);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable Long id,
            @AuthenticationPrincipal String email) {

        monitorService.delete(id, email);
    }
}
