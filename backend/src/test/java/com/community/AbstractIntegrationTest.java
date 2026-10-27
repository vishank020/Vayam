package com.community;

import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/**
 * Shared integration-test setup.
 *
 * <p>Every integration test runs against a real PostgreSQL 16 container and the
 * full application context with the {@code test} profile. That keeps Flyway,
 * the PostgreSQL enum casts and Hibernate's {@code ddl-auto: validate} honest —
 * an in-memory database would not. Email is replaced by a recording double so
 * no test needs Brevo or network access.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, TestEmailConfiguration.class})
public abstract class AbstractIntegrationTest {
}
