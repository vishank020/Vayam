package com.community.isolation;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Authorization and identity isolation for posts and comments.
 *
 * <p>These are the checks that make the public-read design safe: every write is
 * scoped to its author, and an anonymous post never carries its author's
 * identity into a response another user can read.
 */
class PostIsolationContractTest extends IsolationTestSupport {

    @Test
    @DisplayName("Only the author can edit or delete a post")
    void nonAuthorCannotEditOrDeleteAPost() throws Exception {
        TestUser author = createVerifiedUser("postauthor");
        TestUser stranger = createVerifiedUser("poststranger");
        String postId = createPost(author, unique("guarded"), false);

        mockMvc.perform(put("/api/posts/" + postId)
                        .cookie(stranger.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Hijacked",
                                "content", "Not mine",
                                "postType", "GENERAL",
                                "isAnonymous", false))))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/posts/" + postId).cookie(stranger.access()))
                .andExpect(status().isForbidden());

        JsonNode unchanged = postJson(postId, stranger);
        assertThat(unchanged.get("title").asText()).startsWith("guarded");
        assertThat(unchanged.get("content").asText()).startsWith("The body of");
    }

    @Test
    @DisplayName("An anonymous post hides its author from the feed and detail, and stays off their public profile list")
    void anonymousPostHidesItsAuthor() throws Exception {
        TestUser author = createVerifiedUser("anonpost");
        TestUser stranger = createVerifiedUser("anonviewer");
        String title = unique("anonymous");
        String postId = createPost(author, title, true);

        JsonNode detail = postJson(postId, stranger);
        assertThat(detail.get("isAnonymous").asBoolean()).isTrue();
        assertThat(detail.get("authorId").isNull()).isTrue();
        assertThat(detail.get("authorUsername").isNull()).isTrue();
        assertThat(detail.get("authorDisplayName").isNull()).isTrue();
        assertThat(detail.get("authorAvatarUrl").isNull()).isTrue();
        assertThat(detail.toString()).doesNotContain(author.username()).doesNotContain(author.id());

        JsonNode feedEntry = feedEntry(postId, stranger);
        assertThat(feedEntry.get("authorId").isNull()).isTrue();
        assertThat(feedEntry.toString()).doesNotContain(author.username()).doesNotContain(author.id());

        // Listed under the author's profile, the post would name its author (H-01a, SEC-01):
        // a stranger's view of that list leaves it out; the author's own view keeps it.
        assertThatThrownBy(() -> profilePostEntry(author, postId, stranger)).isInstanceOf(AssertionError.class);
        assertThat(profilePostEntry(author, postId, author).get("isAnonymous").asBoolean()).isTrue();

        // The author still sees their own identity on the detail page.
        JsonNode own = postJson(postId, author);
        assertThat(own.get("authorId").asText()).isEqualTo(author.id());
        assertThat(own.get("authorUsername").asText()).isEqualTo(author.username());

        // The mapping exists in the database; the contract is that the API
        // never exposes it to non-authors.
        Integer mapped = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM post_anonymous_map WHERE post_id = ?",
                Integer.class, UUID.fromString(postId));
        assertThat(mapped).isEqualTo(1);
    }

    @Test
    @DisplayName("An anonymous comment hides its author from everyone but the commenter, the post author included")
    void anonymousCommentHidesItsAuthorFromStrangers() throws Exception {
        TestUser postAuthor = createVerifiedUser("anonop");
        TestUser commenter = createVerifiedUser("anoncommenter");
        TestUser stranger = createVerifiedUser("anonreader");
        String postId = createPost(postAuthor, unique("thread"), true);

        JsonNode created = comment(commenter, postId, "A candid reply");
        String commentId = created.get("id").asText();
        assertThat(created.get("authorId").asText()).isEqualTo(commenter.id());

        JsonNode strangerView = findBy(comments(postId, stranger), "id", commentId);
        assertThat(strangerView.get("isAnonymous").asBoolean()).isTrue();
        assertThat(strangerView.get("authorId").isNull()).isTrue();
        assertThat(strangerView.get("authorUsername").isNull()).isTrue();
        assertThat(strangerView.get("authorDisplayName").isNull()).isTrue();
        assertThat(strangerView.toString()).doesNotContain(commenter.username()).doesNotContain(commenter.id());

        JsonNode ownView = findBy(comments(postId, commenter), "id", commentId);
        assertThat(ownView.get("authorId").asText()).isEqualTo(commenter.id());

        // Owner decision 2026-11-15 (H-01a, SEC-07): the post author does not see it either.
        JsonNode postAuthorView = findBy(comments(postId, postAuthor), "id", commentId);
        assertThat(postAuthorView.get("authorId").isNull()).isTrue();
        assertThat(postAuthorView.toString()).doesNotContain(commenter.username()).doesNotContain(commenter.id());
    }

    @Test
    @DisplayName("Only the author can edit or delete a comment")
    void nonAuthorCannotEditOrDeleteAComment() throws Exception {
        TestUser author = createVerifiedUser("commentauthor");
        TestUser stranger = createVerifiedUser("commentstranger");
        String postId = createPost(author, unique("commentthread"), false);
        String commentId = comment(author, postId, "original").get("id").asText();

        mockMvc.perform(put("/api/posts/" + postId + "/comments/" + commentId)
                        .cookie(stranger.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("content", "hijacked"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/posts/" + postId + "/comments/" + commentId)
                        .cookie(stranger.access()))
                .andExpect(status().isForbidden());

        JsonNode remaining = findBy(comments(postId, null), "id", commentId);
        assertThat(remaining.get("content").asText()).isEqualTo("original");
    }

    @Test
    @DisplayName("Blocking removes the blocked author from the blocker's feed only")
    void blockingIsOneDirectionalAndFiltersTheFeed() throws Exception {
        TestUser blocker = createVerifiedUser("blocker");
        TestUser blocked = createVerifiedUser("blocked");
        String blockerPost = createPost(blocker, unique("alpha"), false);
        String blockedPost = createPost(blocked, unique("beta"), false);

        mockMvc.perform(post("/api/users/" + blocked.id() + "/block").cookie(blocker.access()))
                .andExpect(status().isOk());
        // Blocking is idempotent.
        mockMvc.perform(post("/api/users/" + blocked.id() + "/block").cookie(blocker.access()))
                .andExpect(status().isOk());

        assertThat(feedPostIds(blocker)).contains(blockerPost).doesNotContain(blockedPost);
        // One-directional: the blocked user still sees the blocker.
        assertThat(feedPostIds(blocked)).contains(blockerPost).contains(blockedPost);
        // Anonymous browsing has no block list.
        assertThat(feedPostIds(null)).contains(blockerPost).contains(blockedPost);

        mockMvc.perform(delete("/api/users/" + blocked.id() + "/block").cookie(blocker.access()))
                .andExpect(status().isOk());
        assertThat(feedPostIds(blocker)).contains(blockedPost);
    }

    @Test
    @DisplayName("Nobody can block themselves")
    void selfBlockIsRejected() throws Exception {
        TestUser user = createVerifiedUser("selfblock");

        mockMvc.perform(post("/api/users/" + user.id() + "/block").cookie(user.access()))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Muting removes the muted author from the muter's feed only")
    void mutingFiltersOnlyTheMutersFeed() throws Exception {
        TestUser muter = createVerifiedUser("muter");
        TestUser muted = createVerifiedUser("muted");
        String muterPost = createPost(muter, unique("gamma"), false);
        String mutedPost = createPost(muted, unique("delta"), false);

        mockMvc.perform(post("/api/users/" + muted.id() + "/mute").cookie(muter.access()))
                .andExpect(status().isOk());
        // Muting is idempotent too.
        mockMvc.perform(post("/api/users/" + muted.id() + "/mute").cookie(muter.access()))
                .andExpect(status().isOk());

        assertThat(feedPostIds(muter)).contains(muterPost).doesNotContain(mutedPost);
        assertThat(feedPostIds(muted)).contains(muterPost).contains(mutedPost);

        mockMvc.perform(delete("/api/users/" + muted.id() + "/mute").cookie(muter.access()))
                .andExpect(status().isOk());
        assertThat(feedPostIds(muter)).contains(mutedPost);
    }

    @Test
    @DisplayName("Nobody can mute themselves")
    void selfMuteIsRejected() throws Exception {
        TestUser user = createVerifiedUser("selfmute");

        mockMvc.perform(post("/api/users/" + user.id() + "/mute").cookie(user.access()))
                .andExpect(status().isBadRequest());
    }
}
