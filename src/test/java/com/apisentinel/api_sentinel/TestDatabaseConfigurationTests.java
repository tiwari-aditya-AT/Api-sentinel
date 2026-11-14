package com.apisentinel.api_sentinel;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.InputStream;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Guards the test datasource configuration.
 *
 * <p>The test suite runs with {@code ddl-auto=create-drop}, which deletes every table
 * when the JVM exits. That is harmless against an in-memory database and catastrophic
 * against a real one, so tests must only ever point at H2 in memory. This test fails the
 * build if {@code src/test/resources/application.properties} is redirected at a real
 * database, which is exactly how the local Neon schema was wiped once.
 */
class TestDatabaseConfigurationTests {

    private Properties loadTestProperties() throws Exception {
        Properties properties = new Properties();
        try (InputStream input = new ClassPathResource("application.properties").getInputStream()) {
            properties.load(input);
        }
        return properties;
    }

    @Test
    void testDatasourceIsAlwaysInMemory() throws Exception {
        Properties properties = loadTestProperties();
        String url = properties.getProperty("spring.datasource.url", "");

        assertThat(url)
                .as("tests must never run against a real database")
                .startsWith("jdbc:h2:mem:");
    }

    @Test
    void destructiveDdlIsOnlyAllowedForInMemoryDatabases() throws Exception {
        Properties properties = loadTestProperties();
        String ddlAuto = properties.getProperty("spring.jpa.hibernate.ddl-auto", "");
        String url = properties.getProperty("spring.datasource.url", "");

        if ("create-drop".equalsIgnoreCase(ddlAuto) || "create".equalsIgnoreCase(ddlAuto)) {
            assertThat(url)
                    .as("ddl-auto=%s drops the schema on shutdown, so it requires an in-memory database", ddlAuto)
                    .startsWith("jdbc:h2:mem:");
        }
    }
}
