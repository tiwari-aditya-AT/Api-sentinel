package com.apisentinel.api_sentinel;

import com.apisentinel.api_sentinel.healthcheck.HealthCheckRepository;
import com.apisentinel.api_sentinel.incident.IncidentRepository;
import com.apisentinel.api_sentinel.monitor.MonitorRepository;
import com.apisentinel.api_sentinel.user.UserRepository;

import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.aMapWithSize;
import static org.hamcrest.Matchers.hasKey;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class ApiIntegrationTests {

    private static final String PASSWORD = "StrongPass123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MonitorRepository monitorRepository;

    @Autowired
    private HealthCheckRepository healthCheckRepository;

    @Autowired
    private IncidentRepository incidentRepository;

    @BeforeEach
    void cleanDatabase() {
        incidentRepository.deleteAll();
        healthCheckRepository.deleteAll();
        monitorRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void registrationLoginAndValidationWork() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Ada Lovelace","email":"ADA@Example.com","password":"%s"}
                                """.formatted(PASSWORD)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("ada@example.com"))
                .andExpect(jsonPath("$.role").value("USER"))
                .andExpect(jsonPath("$.password").doesNotExist());

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Grace Hopper","email":"ada@example.com","password":"%s"}
                                """.formatted(PASSWORD)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Email is already registered"));

        // Different people may share a display name.
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Ada Lovelace","email":"ada2@example.com","password":"%s"}
                                """.formatted(PASSWORD)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("ada2@example.com"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"ada@example.com","password":"%s"}
                                """.formatted(PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"ada@example.com","password":"wrong-password"}
                                """))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":" ","email":"not-an-email","password":"short"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors", aMapWithSize(3)))
                .andExpect(jsonPath("$.errors", hasKey("name")))
                .andExpect(jsonPath("$.errors", hasKey("email")))
                .andExpect(jsonPath("$.errors", hasKey("password")));

        mockMvc.perform(get("/api/v1/monitors"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/monitors")
                        .header("Authorization", "Bearer not-a-real-token"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/does-not-exist")
                        .header("Authorization", "Bearer not-a-real-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unknownEndpointsReturnJsonNotFound() throws Exception {
        String token = registerAndLogin("Navigator", "navigator@example.com");

        mockMvc.perform(get("/api/v1/does-not-exist")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Endpoint not found"));
    }

    @Test
    void monitorCrudIsScopedToTheOwner() throws Exception {
        String ownerToken = registerAndLogin("Owner", "owner@example.com");
        String otherToken = registerAndLogin("Other", "other@example.com");

        String createdBody = mockMvc.perform(post("/api/v1/monitors")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Public API","url":"https://example.com/health","checkIntervalSeconds":60}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.active").value(true))
                .andReturn()
                .getResponse()
                .getContentAsString();

        long monitorId = ((Number) JsonPath.read(createdBody, "$.id")).longValue();

        mockMvc.perform(get("/api/v1/monitors")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Public API"));

        mockMvc.perform(get("/api/v1/monitors")
                        .header("Authorization", bearer(otherToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/v1/monitors/{id}", monitorId)
                        .header("Authorization", bearer(otherToken)))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/v1/monitors/{id}", monitorId)
                        .header("Authorization", bearer(otherToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Hijacked","url":"https://example.org","checkIntervalSeconds":60,"active":true}
                                """))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/v1/monitors/{id}", monitorId)
                        .header("Authorization", bearer(otherToken)))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/monitors/{id}/health-checks", monitorId)
                        .header("Authorization", bearer(otherToken)))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/v1/monitors/{id}", monitorId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Public API v2","url":"https://example.org/health","checkIntervalSeconds":120,"active":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Public API v2"))
                .andExpect(jsonPath("$.checkIntervalSeconds").value(120));

        mockMvc.perform(get("/api/v1/monitors/{id}/health-checks", monitorId)
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(delete("/api/v1/monitors/{id}", monitorId)
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/monitors/{id}", monitorId)
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isNotFound());
    }

    @Test
    void invalidMonitorInputIsRejected() throws Exception {
        String token = registerAndLogin("Validator", "validator@example.com");

        mockMvc.perform(post("/api/v1/monitors")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"","url":"ftp://example.com","checkIntervalSeconds":10}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors", hasKey("name")))
                .andExpect(jsonPath("$.errors", hasKey("checkIntervalSeconds")));

        mockMvc.perform(post("/api/v1/monitors")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Bad target","url":"ftp://example.com","checkIntervalSeconds":60}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/monitors")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Bad alert","url":"https://example.com","checkIntervalSeconds":60,"alertResponseTimeMs":0}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors", hasKey("alertResponseTimeMs")));

        mockMvc.perform(post("/api/v1/monitors")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Good target","url":"https://example.com","checkIntervalSeconds":60,"alertResponseTimeMs":750}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.url").value("https://example.com"))
                .andExpect(jsonPath("$.alertResponseTimeMs").value(750))
                .andExpect(jsonPath("$.id").isNumber());
    }

    @Test
    void dashboardOverviewListsMonitorStatusAndAlertCount() throws Exception {
        String token = registerAndLogin("Overview", "overview@example.com");

        mockMvc.perform(post("/api/v1/monitors")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Overview API","url":"https://example.com/health","checkIntervalSeconds":60,"alertResponseTimeMs":400}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalMonitors").value(1))
                .andExpect(jsonPath("$.activeMonitors").value(1))
                .andExpect(jsonPath("$.alertingMonitors").value(0));

        mockMvc.perform(get("/api/v1/dashboard/overview")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.totalMonitors").value(1))
                .andExpect(jsonPath("$.monitors.length()").value(1))
                .andExpect(jsonPath("$.monitors[0].name").value("Overview API"))
                .andExpect(jsonPath("$.monitors[0].status").value("UNKNOWN"))
                .andExpect(jsonPath("$.monitors[0].alertResponseTimeMs").value(400))
                .andExpect(jsonPath("$.monitors[0].active").value(true))
                .andExpect(jsonPath("$.recentIncidents.length()").value(0));
    }

    private String registerAndLogin(String name, String email) throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","email":"%s","password":"%s"}
                                """.formatted(name, email, PASSWORD)))
                .andExpect(status().isCreated());

        String body = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, PASSWORD)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        return JsonPath.read(body, "$.token");
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
