package com.community;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.containers.PostgreSQLContainer;

/**
 * One PostgreSQL 16 container per Spring test context.
 *
 * <p>The container is a bean rather than a {@code @Container} field so that its
 * lifetime matches the context cache: every test class that shares the context
 * also shares the running database, and the container stops when the context
 * closes. A static {@code @Container} field would be stopped after the first
 * class while the cached context kept pointing at the dead port.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer<?> postgresContainer() {
        return new PostgreSQLContainer<>("postgres:16-alpine")
                .withDatabaseName("community_test")
                .withUsername("community_test")
                .withPassword("community_test");
    }
}
