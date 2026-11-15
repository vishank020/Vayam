package com.community;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.flywaydb.core.api.MigrationState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Pins the schema baseline: a brand-new database receives V1–V53 with no
 * failures and no pending migrations, and the result is exactly the 33
 * application tables the code expects.
 *
 * <p>This is the check that catches a migration added to the repository but not
 * applied, a checksum edit to an already-shipped migration, or a table dropped
 * without a migration.
 */
class MigrationSmokeTest extends AbstractIntegrationTest {

    /** Number of versioned migrations in {@code src/main/resources/db/migration}. */
    private static final int EXPECTED_MIGRATIONS = 53;

    /** Latest version in the same directory; kept in sync by this assertion. */
    private static final String LATEST_VERSION = "53";

    /** The 33 application tables after V53 (V53 adds refresh_tokens), excluding Flyway's own history table. */
    private static final Set<String> EXPECTED_TABLES = Set.of(
            "anonymous_identities",
            "answers",
            "blocks",
            "comment_votes",
            "comments",
            "communities",
            "community_bans",
            "community_invite_links",
            "community_invites",
            "community_join_requests",
            "community_members",
            "community_rules",
            "community_tags",
            "conversation_participants",
            "conversations",
            "email_verification_tokens",
            "follows",
            "messages",
            "moderation_log",
            "mutes",
            "notifications",
            "post_anonymous_map",
            "post_saves",
            "post_votes",
            "posts",
            "projects",
            "qna_votes",
            "questions",
            "refresh_tokens",
            "reports",
            "user_profiles",
            "user_settings",
            "users"
    );

    @Autowired
    private Flyway flyway;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    @DisplayName("Flyway applies every migration to an empty database and leaves nothing pending")
    void appliesEveryMigration() {
        MigrationInfo[] applied = flyway.info().applied();

        assertThat(applied).hasSize(EXPECTED_MIGRATIONS);
        assertThat(applied).allSatisfy(info -> {
            assertThat(info.getState()).isEqualTo(MigrationState.SUCCESS);
            assertThat(info.getVersion()).isNotNull();
        });
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo(LATEST_VERSION);
        assertThat(flyway.info().pending()).isEmpty();

        Integer successfulHistoryRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = true",
                Integer.class);
        assertThat(successfulHistoryRows).isEqualTo(EXPECTED_MIGRATIONS);
    }

    @Test
    @DisplayName("The migrated schema has exactly the 33 application tables")
    void createsTheApplicationTables() {
        List<String> tables = jdbcTemplate.queryForList(
                """
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_type = 'BASE TABLE'
                  AND table_name <> 'flyway_schema_history'
                """,
                String.class);

        assertThat(tables).hasSize(EXPECTED_TABLES.size());
        assertThat(Set.copyOf(tables)).isEqualTo(EXPECTED_TABLES);
    }
}
