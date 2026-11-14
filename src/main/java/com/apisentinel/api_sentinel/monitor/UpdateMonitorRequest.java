package com.apisentinel.api_sentinel.monitor;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateMonitorRequest(

        @NotBlank(message = "Monitor name is required")
        @Size(max = 100, message = "Monitor name cannot exceed 100 characters")
        String name,

        @NotBlank(message = "Monitor URL is required")
        @Size(max = 2048, message = "Monitor URL cannot exceed 2048 characters")
        String url,

        @NotNull(message = "Check interval is required")
        @Min(value = 30, message = "Check interval must be at least 30 seconds")
        @Max(value = 86400, message = "Check interval cannot exceed 86400 seconds")
        Integer checkIntervalSeconds,

        // Optional: flag checks slower than this as alerts.
        @Min(value = 1, message = "Alert threshold must be at least 1 ms")
        @Max(value = 600000, message = "Alert threshold cannot exceed 600000 ms")
        Integer alertResponseTimeMs,

        @NotNull(message = "Active status is required")
        Boolean active

) {
}