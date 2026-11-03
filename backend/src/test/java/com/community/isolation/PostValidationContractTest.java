package com.community.isolation;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * W5-14 (R-31): the server enforces what the composer checks, with the composer's own
 * messages. A blank title or body was accepted, an over-long title failed in the
 * database as a 500, and a schedule in the past was stored as SCHEDULED.
 */
class PostValidationContractTest extends IsolationTestSupport {

    @Test
    @DisplayName("A blank title is a 400 that says so")
    void blankTitle() throws Exception {
        TestUser author = createVerifiedUser("valTitle");
        create(author, body("   ", "Body", false))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Add a title."));
        assertThat(posts(author)).isZero();
    }

    @Test
    @DisplayName("A title longer than the column is a 400, not a database error")
    void longTitle() throws Exception {
        TestUser author = createVerifiedUser("valLong");
        create(author, body("x".repeat(256), "Body", false))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Keep the title under 255 characters."));
        create(author, body("x".repeat(255), "Body", false)).andExpect(status().isCreated());
    }

    @Test
    @DisplayName("Publishing needs a body; a draft may still be empty")
    void blankBody() throws Exception {
        TestUser author = createVerifiedUser("valBody");
        create(author, body("Title", " \n ", false))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Write something in the body."));

        MvcResult draft = create(author, body("Draft", "", true)).andExpect(status().isCreated()).andReturn();
        String id = body(draft).get("id").asText();
        update(author, id, body("Draft", "", false))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Write something in the body."));
        assertThat(statusOf(id)).isEqualTo("DRAFT");
    }

    @Test
    @DisplayName("A schedule in the past or not a date is rejected; a future one is kept")
    void schedule() throws Exception {
        TestUser author = createVerifiedUser("valSched");
        Map<String, Object> past = body("Past", "Body", false);
        past.put("scheduledAt", Instant.now().minus(1, ChronoUnit.HOURS).toString());
        create(author, past)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a time in the future."));

        Map<String, Object> garbage = body("Garbage", "Body", false);
        garbage.put("scheduledAt", "next tuesday");
        create(author, garbage)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a valid date and time."));
        assertThat(posts(author)).isZero();

        Map<String, Object> future = body("Future", "Body", false);
        future.put("scheduledAt", Instant.now().plus(1, ChronoUnit.DAYS).toString());
        String id = body(create(author, future).andExpect(status().isCreated()).andReturn()).get("id").asText();
        assertThat(statusOf(id)).isEqualTo("SCHEDULED");
    }

    @Test
    @DisplayName("Editing a published post is held to the same rules")
    void editPublished() throws Exception {
        TestUser author = createVerifiedUser("valEdit");
        String id = body(create(author, body("Live", "Body", false)).andExpect(status().isCreated()).andReturn())
                .get("id").asText();
        update(author, id, body("", "Body", false))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Add a title."));
        update(author, id, body("Live", "", false))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Write something in the body."));
        assertThat(jdbcTemplate.queryForObject("SELECT content FROM posts WHERE id = ?", String.class, UUID.fromString(id)))
                .isEqualTo("Body");
    }

    private Map<String, Object> body(String title, String content, boolean draft) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", title);
        body.put("content", content);
        body.put("postType", "GENERAL");
        body.put("isAnonymous", false);
        body.put("saveAsDraft", draft);
        return body;
    }

    private ResultActions create(TestUser author, Map<String, Object> body) throws Exception {
        return mockMvc.perform(post("/api/posts")
                .cookie(author.access())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));
    }

    private ResultActions update(TestUser author, String id, Map<String, Object> body) throws Exception {
        return mockMvc.perform(put("/api/posts/" + id)
                .cookie(author.access())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));
    }

    private int posts(TestUser author) {
        Integer n = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM posts WHERE user_id = ?", Integer.class, UUID.fromString(author.id()));
        return n == null ? 0 : n;
    }

    private String statusOf(String id) {
        return jdbcTemplate.queryForObject("SELECT status FROM posts WHERE id = ?", String.class, UUID.fromString(id));
    }
}
