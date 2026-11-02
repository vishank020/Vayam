package com.community.isolation;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * A-20: whether a post is signed or anonymous is fixed once it is published or
 * scheduled. Switching anonymous → signed would reveal the author of something
 * people already read anonymously; signed → anonymous would pretend a signed
 * post never had a name. Only drafts, which nobody has read, may switch.
 */
class AnonymityLockContractTest extends IsolationTestSupport {

    @Test
    @DisplayName("A published signed post cannot be made anonymous")
    void publishedSignedPostStaysSigned() throws Exception {
        TestUser author = createVerifiedUser("lockSigned");
        String postId = createPost(author, unique("signed"), false);

        update(author, postId, true, false).andExpect(status().isBadRequest());

        assertThat(mapRows(postId)).isZero();
        assertThat(postJson(postId, author).get("isAnonymous").asBoolean()).isFalse();
    }

    @Test
    @DisplayName("A published anonymous post cannot be signed")
    void publishedAnonymousPostStaysAnonymous() throws Exception {
        TestUser author = createVerifiedUser("lockAnon");
        TestUser reader = createVerifiedUser("lockReader");
        String postId = createPost(author, unique("anon"), true);

        update(author, postId, false, false).andExpect(status().isBadRequest());

        assertThat(mapRows(postId)).isEqualTo(1);
        JsonNode seen = postJson(postId, reader);
        assertThat(seen.get("isAnonymous").asBoolean()).isTrue();
        assertThat(seen.get("authorUsername").isNull()).isTrue();
    }

    @Test
    @DisplayName("A scheduled post cannot switch either")
    void scheduledPostIsLocked() throws Exception {
        TestUser author = createVerifiedUser("lockSched");
        Map<String, Object> body = postBody(unique("scheduled"), false, false);
        body.put("scheduledAt", Instant.now().plus(2, ChronoUnit.DAYS).toString());
        String postId = create(author, body);

        update(author, postId, true, false).andExpect(status().isBadRequest());
        assertThat(mapRows(postId)).isZero();
    }

    @Test
    @DisplayName("Editing a published post without touching anonymity still works")
    void sameAnonymityEditSucceeds() throws Exception {
        TestUser author = createVerifiedUser("lockEdit");
        String postId = createPost(author, unique("edit"), true);

        update(author, postId, true, false).andExpect(status().isOk());
        assertThat(mapRows(postId)).isEqualTo(1);
    }

    @Test
    @DisplayName("A draft may switch both ways, and the author map follows")
    void draftMaySwitch() throws Exception {
        TestUser author = createVerifiedUser("lockDraft");
        String postId = create(author, postBody(unique("draft"), false, true));

        update(author, postId, true, true).andExpect(status().isOk());
        assertThat(mapRows(postId)).isEqualTo(1);

        update(author, postId, false, true).andExpect(status().isOk());
        assertThat(mapRows(postId)).isZero();
    }

    private Map<String, Object> postBody(String title, boolean anonymous, boolean draft) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", title);
        body.put("content", "The body of " + title);
        body.put("postType", "GENERAL");
        body.put("isAnonymous", anonymous);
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

    private org.springframework.test.web.servlet.ResultActions update(
            TestUser author, String postId, boolean anonymous, boolean draft) throws Exception {
        return mockMvc.perform(put("/api/posts/" + postId)
                .cookie(author.access())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(postBody("Edited title", anonymous, draft))));
    }

    private int mapRows(String postId) {
        Integer n = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM post_anonymous_map WHERE post_id = ?", Integer.class, UUID.fromString(postId));
        return n == null ? 0 : n;
    }
}
