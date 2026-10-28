package com.community.isolation;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Account deletion is irreversible, so the contract pins four things: the
 * password is re-checked, both cookies are cleared, the non-cascading rows are
 * removed before the user, and another account is never touched.
 */
class AccountDeletionContractTest extends IsolationTestSupport {

    private MvcResult deleteAccount(TestUser user, String password) throws Exception {
        return mockMvc.perform(delete("/api/users/me")
                        .cookie(user.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("password", password))))
                .andReturn();
    }

    private int count(String sql, Object... args) {
        Integer value = jdbcTemplate.queryForObject(sql, Integer.class, args);
        return value == null ? 0 : value;
    }

    @Test
    @DisplayName("A wrong password leaves the account untouched")
    void wrongPasswordDoesNotDeleteTheAccount() throws Exception {
        TestUser user = createVerifiedUser("wrongpass");

        MvcResult result = deleteAccount(user, "NotThePassword1!");

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertThat(count("SELECT COUNT(*) FROM users WHERE id = ?", UUID.fromString(user.id()))).isEqualTo(1);
        assertThat(login(user.username(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    @DisplayName("Deleting the account removes the user and clears both auth cookies")
    void deletesTheAccountAndClearsBothCookies() throws Exception {
        TestUser user = createVerifiedUser("delete");
        String postId = createPost(user, unique("gone"), false);
        UUID questionId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO questions (id, title, body, author_id) VALUES (?, ?, ?, ?)",
                questionId, unique("question"), "body", UUID.fromString(user.id()));

        MvcResult result = deleteAccount(user, PASSWORD);

        assertThat(result.getResponse().getStatus()).isEqualTo(204);
        Cookie access = responseCookie(result, "access_token");
        Cookie refresh = responseCookie(result, "refresh_token");
        assertThat(access.getMaxAge()).isZero();
        assertThat(refresh.getMaxAge()).isZero();

        assertThat(count("SELECT COUNT(*) FROM users WHERE id = ?", UUID.fromString(user.id()))).isZero();
        assertThat(count("SELECT COUNT(*) FROM user_profiles WHERE user_id = ?", UUID.fromString(user.id()))).isZero();
        assertThat(count("SELECT COUNT(*) FROM posts WHERE id = ?", UUID.fromString(postId))).isZero();
        assertThat(count("SELECT COUNT(*) FROM questions WHERE id = ?", questionId)).isZero();

        assertThat(login(user.username(), PASSWORD).getResponse().getStatus()).isEqualTo(401);
        MvcResult refreshed = mockMvc.perform(post("/api/auth/refresh").cookie(user.refresh())).andReturn();
        assertThat(refreshed.getResponse().getStatus()).isEqualTo(400);
    }

    @Test
    @DisplayName("Rows without ON DELETE CASCADE are removed before the user row")
    void removesRowsThatDoNotCascade() throws Exception {
        TestUser owner = createVerifiedUser("communityowner");
        TestUser other = createVerifiedUser("communityother");
        UUID ownerId = UUID.fromString(owner.id());
        UUID otherId = UUID.fromString(other.id());

        UUID ownedCommunity = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO communities (id, name, slug, owner_id) VALUES (?, ?, ?, ?)",
                ownedCommunity, unique("owned"), ownedCommunity.toString(), ownerId);
        UUID otherCommunity = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO communities (id, name, slug, owner_id) VALUES (?, ?, ?, ?)",
                otherCommunity, unique("other"), otherCommunity.toString(), otherId);

        UUID ownedQuestion = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO questions (id, title, body, author_id) VALUES (?, ?, ?, ?)",
                ownedQuestion, unique("ownedq"), "body", ownerId);
        UUID otherQuestion = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO questions (id, title, body, author_id) VALUES (?, ?, ?, ?)",
                otherQuestion, unique("otherq"), "body", otherId);
        UUID answer = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO answers (id, question_id, body, author_id) VALUES (?, ?, ?, ?)",
                answer, otherQuestion, "answer", ownerId);

        UUID invite = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO community_invites (id, community_id, inviter_id, invitee_id) VALUES (?, ?, ?, ?)",
                invite, otherCommunity, ownerId, otherId);
        UUID log = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO moderation_log (id, community_id, actor_id, action) VALUES (?, ?, ?, ?)",
                log, otherCommunity, ownerId, "BAN");

        assertThat(deleteAccount(owner, PASSWORD).getResponse().getStatus()).isEqualTo(204);

        assertThat(count("SELECT COUNT(*) FROM communities WHERE id = ?", ownedCommunity)).isZero();
        assertThat(count("SELECT COUNT(*) FROM questions WHERE id = ?", ownedQuestion)).isZero();
        assertThat(count("SELECT COUNT(*) FROM answers WHERE id = ?", answer)).isZero();
        assertThat(count("SELECT COUNT(*) FROM community_invites WHERE id = ?", invite)).isZero();
        assertThat(count("SELECT COUNT(*) FROM moderation_log WHERE id = ?", log)).isZero();

        // The other user's community and question survive.
        assertThat(count("SELECT COUNT(*) FROM communities WHERE id = ?", otherCommunity)).isEqualTo(1);
        assertThat(count("SELECT COUNT(*) FROM questions WHERE id = ?", otherQuestion)).isEqualTo(1);
        assertThat(count("SELECT COUNT(*) FROM users WHERE id = ?", otherId)).isEqualTo(1);
    }

    @Test
    @DisplayName("Deleting one account never removes another user's content or session")
    void deletionIsScopedToTheCaller() throws Exception {
        TestUser deleted = createVerifiedUser("deleteduser");
        TestUser survivor = createVerifiedUser("survivor");
        String survivorsPost = createPost(survivor, unique("survivorpost"), false);
        JsonNode conversation = createConversation(deleted, survivor);
        String conversationId = conversation.get("id").asText();
        sendMessage(survivor, conversationId, "see you");
        comment(deleted, survivorsPost, "a comment that should go");

        assertThat(deleteAccount(deleted, PASSWORD).getResponse().getStatus()).isEqualTo(204);

        assertThat(count("SELECT COUNT(*) FROM posts WHERE id = ?", UUID.fromString(survivorsPost))).isEqualTo(1);
        assertThat(count("SELECT COUNT(*) FROM comments WHERE post_id = ? AND user_id = ?",
                UUID.fromString(survivorsPost), UUID.fromString(deleted.id()))).isZero();
        assertThat(count("SELECT COUNT(*) FROM conversations WHERE id = ?",
                UUID.fromString(conversationId))).isZero();
        assertThat(count("SELECT COUNT(*) FROM messages WHERE conversation_id = ?",
                UUID.fromString(conversationId))).isZero();
        assertThat(count("SELECT COUNT(*) FROM users WHERE id = ?", UUID.fromString(survivor.id()))).isEqualTo(1);

        mockMvc.perform(get("/api/auth/me").cookie(survivor.access()))
                .andExpect(status().isOk());
    }
}
