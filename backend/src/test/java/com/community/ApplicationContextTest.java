package com.community;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * The cheapest possible guard against a broken context: if a bean cannot be
 * created, a migration cannot run, or Hibernate cannot validate the entities
 * against the migrated schema, this test fails before any feature test runs.
 */
class ApplicationContextTest extends AbstractIntegrationTest {

    @Test
    @DisplayName("The application context starts against an empty, migrated PostgreSQL database")
    void contextLoads() {
    }
}
