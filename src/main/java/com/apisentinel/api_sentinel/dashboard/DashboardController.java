package com.apisentinel.api_sentinel.dashboard;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/summary")
    public DashboardSummary getSummary(
            @AuthenticationPrincipal String email) {
        return dashboardService.getSummary(email);
    }

    @GetMapping("/overview")
    public DashboardOverview getOverview(
            @AuthenticationPrincipal String email) {
        return dashboardService.getOverview(email);
    }
}