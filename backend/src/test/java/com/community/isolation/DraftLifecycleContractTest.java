package com.community.isolation;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * W5-05 (R-26): the composer keeps a draft's id and saves and publishes it with
 * {@code PUT /api/posts/{id}}, so a draft is never duplicated. While a post is a
 * draft its community and media follow the request; once published they are fixed.
 */
class DraftLifecycleContractTest extends IsolationTestSupport {

    @Test
    @DisplayName("Saving a draft again updates the same row")
    void savingTwiceKeepsOneDraft() throws Exception {
        TestUser author = createVerifiedUser("draftSave");
        String id = create(author, body(unique("draft"), true));

        update(author, id, body("Second save", true)).andExpect(status().isOk());
        update(author, id, body("Third save", true)).andExpect(status().isOk());

        assertThat(posts(author)).isEqualTo(1);
        assertThat(statusOf(id)).isEqualTo("DRAFT");
        assertThat(jdbcTemplate.queryForObject("SELECT title FROM posts WHERE id = ?", String.class, UUID.fromString(id)))
                .isEqualTo("Third save");
    }

    @Test
    @DisplayName("Publishing a draft publishes that row, with its community and media")
    void publishingUsesTheDraft() throws Exception {
        TestUser author = createVerifiedUser("draftPub");
        String community = createCommunity(author);
        String id = create(author, body(unique("draft"), true));

        Map<String, Object> publish = body("Published title", false);
        publish.put("communityId", community);
        publish.put("mediaUrls", List.of("/api/storage/download/posts/123e4567-e89b-12d3-a456-426614174000_a.png"));
        update(author, id, publish).andExpect(status().isOk());

        assertThat(posts(author)).isEqualTo(1);
        assertThat(statusOf(id)).isEqualTo("PUBLISHED");
        JsonNode seen = postJson(id, author);
        assertThat(seen.get("communityId").asText()).isEqualTo(community);
        assertThat(seen.get("mediaUrls").get(0).asText()).endsWith("_a.png");
    }

    @Test
    @DisplayName("Publishing a draft with a time schedules it")
    void publishingWithAScheduleSchedulesIt() throws Exception {
        TestUser author = createVerifiedUser("draftSched");
        String id = create(author, body(unique("draft"), true));

        Map<String, Object> schedule = body("Later", false);
        schedule.put("scheduledAt", Instant.now().plus(2, ChronoUnit.DAYS).toString());
        update(author, id, schedule).andExpect(status().isOk());

        assertThat(statusOf(id)).isEqualTo("SCHEDULED");
    }

    @Test
    @DisplayName("A draft cannot move into a community its author has not joined")
    void draftNeedsMembership() throws Exception {
        TestUser owner = createVerifiedUser("draftOwner");
        TestUser author = createVerifiedUser("draftOut");
        String community = createCommunity(owner);
        String id = create(author, body(unique("draft"), true));

        Map<String, Object> move = body("Moved", true);
        move.put("communityId", community);
        update(author, id, move)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You must be a member to post in this community"));

        assertThat(communityOf(id)).isNull();
    }

    @Test
    @DisplayName("A published post keeps its community and media on edit")
    void publishedPostKeepsCommunityAndMedia() throws Exception {
        TestUser author = createVerifiedUser("draftFixed");
        String community = createCommunity(author);
        Map<String, Object> original = body(unique("live"), false);
        original.put("communityId", community);
        original.put("mediaUrls", List.of("/api/storage/download/posts/123e4567-e89b-12d3-a456-426614174001_b.png"));
        String id = create(author, original);

        Map<String, Object> edit = body("Edited", false);
        edit.put("mediaUrls", List.of());
        update(author, id, edit).andExpect(status().isOk());

        assertThat(communityOf(id)).isEqualTo(UUID.fromString(community));
        assertThat(postJson(id, author).get("mediaUrls")).hasSize(1);
    }

    private Map<String, Object> body(String title, boolean draft) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", title);
        body.put("content", "The body of " + title);
        body.put("postType", "GENERAL");
        body.put("isAnonymous", false);
        body.put("saveAsDraft", draft);
        return body;
    }

    private String create(TestUser author, Map<String, Object> body) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/posts")
                        .cookie(author.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andReturn();
        return body(result).get("id").asText();
    }

    private ResultActions update(TestUser author, String id, Map<String, Object> body) throws Exception {
        return mockMvc.perform(put("/api/posts/" + id)
                .cookie(author.access())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));
    }

    private String createCommunity(TestUser owner) throws Exception {
        Map<String, Object> body = Map.of("name", unique("Drafts "), "visibility", "PUBLIC");
        MvcResult result = mockMvc.perform(post("/api/communities")
                        .cookie(owner.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andReturn();
        assertThat(result.getResponse().getStatus()).isBetween(200, 201);
        return body(result).get("id").asText();
    }

    private int posts(TestUser author) {
        Integer n = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM posts WHERE user_id = ?", Integer.class, UUID.fromString(author.id()));
        return n == null ? 0 : n;
    }

    private String statusOf(String id) {
        return jdbcTemplate.queryForObject("SELECT status FROM posts WHERE id = ?", String.class, UUID.fromString(id));
    }

    private UUID communityOf(String id) {
        return jdbcTemplate.queryForObject("SELECT community_id FROM posts WHERE id = ?", UUID.class, UUID.fromString(id));
    }
}
