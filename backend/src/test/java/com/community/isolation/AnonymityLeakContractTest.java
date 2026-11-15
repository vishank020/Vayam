package com.community.isolation;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.test.web.servlet.MvcResult;

import java.sql.Connection;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * H-01a (docs/analysis/S_security.md SEC-01…SEC-07): nothing another user can read
 * names the author of an anonymous post or comment, directly or by inference.
 *
 * <p>{@code posts.user_id} and {@code comments.user_id} always hold the real author, so
 * every list, count, filter and notification keyed on them is a way to infer authorship.
 */
class AnonymityLeakContractTest extends IsolationTestSupport {

    private List<String> ids(JsonNode page) {
        List<String> ids = new ArrayList<>();
        for (JsonNode node : page.get("content")) {
            ids.add(node.get("id").asText());
        }
        return ids;
    }

    private List<String> profilePostIds(TestUser author, TestUser viewer) throws Exception {
        return ids(body(getJson("/api/posts/user/" + author.id() + "?size=100", viewer)));
    }

    private List<String> profileCommentIds(TestUser author, TestUser viewer) throws Exception {
        return ids(body(getJson("/api/users/" + author.id() + "/comments?size=100", viewer)));
    }

    private JsonNode reply(TestUser author, String postId, String parentId, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/posts/" + postId + "/comments")
                        .cookie(author.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("content", content, "parentId", parentId))))
                .andExpect(status().isCreated())
                .andReturn();
        return body(result);
    }

    private JsonNode notifications(TestUser user) throws Exception {
        return body(getJson("/api/notifications?size=100", user)).get("content");
    }

    @Test
    @DisplayName("SEC-01: someone else's profile list leaves out the author's anonymous posts")
    void profileListOmitsAnonymousPosts() throws Exception {
        TestUser author = createVerifiedUser("listauthor");
        TestUser stranger = createVerifiedUser("listviewer");
        String signed = createPost(author, unique("signed"), false);
        String anonymous = createPost(author, unique("unsigned"), true);

        assertThat(profilePostIds(author, stranger)).contains(signed).doesNotContain(anonymous);
        assertThat(profilePostIds(author, null)).contains(signed).doesNotContain(anonymous);
        // The author's own list still holds both.
        assertThat(profilePostIds(author, author)).contains(signed, anonymous);
    }

    @Test
    @DisplayName("SEC-02: the author's own comment on an anonymous post is anonymous too")
    void postAuthorsCommentOnAnonymousPostIsAnonymous() throws Exception {
        TestUser author = createVerifiedUser("opcomment");
        TestUser stranger = createVerifiedUser("opreader");
        String postId = createPost(author, unique("thread"), true);

        String commentId = comment(author, postId, "Thanks for reading").get("id").asText();

        JsonNode seen = findBy(comments(postId, stranger), "id", commentId);
        assertThat(seen.get("isAnonymous").asBoolean()).isTrue();
        assertThat(seen.get("authorId").isNull()).isTrue();
        assertThat(seen.get("authorUsername").isNull()).isTrue();
        assertThat(seen.toString()).doesNotContain(author.username()).doesNotContain(author.id());
        assertThat(findBy(comments(postId, null), "id", commentId).toString())
                .doesNotContain(author.username()).doesNotContain(author.id());
        // The commenter still sees that it is theirs.
        assertThat(findBy(comments(postId, author), "id", commentId).get("authorId").asText()).isEqualTo(author.id());
    }

    @Test
    @DisplayName("SEC-07: the author of an anonymous post does not see who commented anonymously")
    void postAuthorDoesNotSeeAnonymousCommenters() throws Exception {
        TestUser author = createVerifiedUser("anonop2");
        TestUser commenter = createVerifiedUser("anonc2");
        String postId = createPost(author, unique("candid"), true);
        String commentId = comment(commenter, postId, "Me too").get("id").asText();

        JsonNode authorView = findBy(comments(postId, author), "id", commentId);
        assertThat(authorView.get("authorId").isNull()).isTrue();
        assertThat(authorView.toString()).doesNotContain(commenter.username()).doesNotContain(commenter.id());
    }

    @Test
    @DisplayName("SEC-03: notifications for anonymous comments carry no actor and no name")
    void notificationsForAnonymousCommentsHaveNoActor() throws Exception {
        TestUser author = createVerifiedUser("notifop");
        TestUser commenter = createVerifiedUser("notifc");
        TestUser mentioned = createVerifiedUser("notifm");
        String postId = createPost(author, unique("quiet"), true);

        // commenter → "commented on your post" to the author
        String commentId = comment(commenter, postId, "First").get("id").asText();
        // author replies to it → "replied to your comment" to the commenter, naming nobody
        reply(author, postId, commentId, "Reply from the author");
        // commenter mentions someone → "mentioned you" without the commenter's name
        comment(commenter, postId, "Ping @" + mentioned.username());

        for (TestUser recipient : List.of(author, commenter, mentioned)) {
            JsonNode list = notifications(recipient);
            assertThat(list.size()).as("notifications for %s", recipient.username()).isPositive();
            for (JsonNode n : list) {
                assertThat(n.get("actorUsername").isNull()).isTrue();
                assertThat(n.path("actorAvatarUrl").isNull() || n.path("actorAvatarUrl").isMissingNode()).isTrue();
                assertThat(n.get("message").asText()).startsWith("Someone ");
                assertThat(n.toString())
                        .doesNotContain(author.username()).doesNotContain(author.id())
                        .doesNotContain(commenter.username()).doesNotContain(commenter.id());
            }
        }

        // A signed thread still names its commenter.
        String signedPost = createPost(author, unique("open"), false);
        comment(commenter, signedPost, "Signed reply");
        assertThat(notifications(author).toString()).contains(commenter.username() + " commented on your post");
    }

    @Test
    @DisplayName("SEC-04: someone else's comment list leaves out anonymous comments")
    void commentListOmitsAnonymousComments() throws Exception {
        TestUser commenter = createVerifiedUser("clist");
        TestUser stranger = createVerifiedUser("clistviewer");
        TestUser poster = createVerifiedUser("clistposter");
        String anonPost = createPost(poster, unique("anon"), true);
        String openPost = createPost(poster, unique("open"), false);
        String anonComment = comment(commenter, anonPost, "hidden").get("id").asText();
        String openComment = comment(commenter, openPost, "visible").get("id").asText();

        assertThat(profileCommentIds(commenter, stranger)).contains(openComment).doesNotContain(anonComment);
        assertThat(profileCommentIds(commenter, commenter)).contains(openComment, anonComment);
    }

    @Test
    @DisplayName("SEC-05: muting or blocking someone does not hide their anonymous posts")
    void muteAndBlockDoNotFilterAnonymousPosts() throws Exception {
        TestUser viewer = createVerifiedUser("mviewer");
        TestUser suspect = createVerifiedUser("msuspect");
        String signed = createPost(suspect, unique("signed"), false);
        String anonymous = createPost(suspect, unique("unsigned"), true);

        mockMvc.perform(post("/api/users/" + suspect.id() + "/mute").cookie(viewer.access()))
                .andExpect(status().isOk());
        assertThat(feedPostIds(viewer)).doesNotContain(signed).contains(anonymous);

        mockMvc.perform(post("/api/users/" + suspect.id() + "/block").cookie(viewer.access()))
                .andExpect(status().isOk());
        assertThat(feedPostIds(viewer)).doesNotContain(signed).contains(anonymous);
    }

    @Test
    @DisplayName("SEC-06: public post and comment counts do not move for anonymous items")
    void publicCountsSkipAnonymousItems() throws Exception {
        TestUser author = createVerifiedUser("counted");
        TestUser stranger = createVerifiedUser("counter");
        String anonPost = createPost(author, unique("unsigned"), true);
        comment(author, anonPost, "under the anonymous post");

        for (String url : List.of("/api/users/by-username/" + author.username(), "/api/users/" + author.id())) {
            JsonNode seen = body(getJson(url, stranger));
            assertThat(seen.get("postCount").asLong()).as(url).isZero();
            assertThat(seen.get("commentCount").asLong()).as(url).isZero();
        }

        createPost(author, unique("signed"), false);
        JsonNode after = body(getJson("/api/users/by-username/" + author.username(), stranger));
        assertThat(after.get("postCount").asLong()).isEqualTo(1);

        // The author's own profile counts everything.
        JsonNode own = body(getJson("/api/users/by-username/" + author.username(), author));
        assertThat(own.get("postCount").asLong()).isEqualTo(2);
        assertThat(own.get("commentCount").asLong()).isEqualTo(1);
    }

    @Test
    @DisplayName("V52 anonymizes stored comments on anonymous posts and strips their notifications")
    void migrationV52RepairsStoredLeaks() throws Exception {
        TestUser author = createVerifiedUser("v52op");
        TestUser other = createVerifiedUser("v52other");
        String anonPost = createPost(author, unique("v52anon"), true);
        String openPost = createPost(author, unique("v52open"), false);

        // Rows as the old code wrote them: the author's comment signed, notifications naming it.
        UUID leaky = UUID.randomUUID();
        UUID signed = UUID.randomUUID();
        jdbcTemplate.update("INSERT INTO comments (id, post_id, user_id, content, is_anonymous) VALUES (?, ?, ?, 'old', false)",
                leaky, UUID.fromString(anonPost), UUID.fromString(author.id()));
        jdbcTemplate.update("INSERT INTO comments (id, post_id, user_id, content, is_anonymous) VALUES (?, ?, ?, 'open', false)",
                signed, UUID.fromString(openPost), UUID.fromString(author.id()));
        UUID onPost = UUID.randomUUID();
        UUID onReply = UUID.randomUUID();
        UUID onSigned = UUID.randomUUID();
        String insert = "INSERT INTO notifications (id, user_id, type, reference_id, reference_type, actor_id, message) VALUES (?, ?, CAST(? AS notification_type), ?, ?, ?, ?)";
        jdbcTemplate.update(insert, onPost, UUID.fromString(author.id()), "COMMENT", UUID.fromString(anonPost), "post",
                UUID.fromString(other.id()), other.username() + " commented on your post");
        jdbcTemplate.update(insert, onReply, UUID.fromString(other.id()), "COMMENT", leaky, "comment",
                UUID.fromString(author.id()), author.username() + " replied to your comment");
        jdbcTemplate.update(insert, onSigned, UUID.fromString(other.id()), "COMMENT", signed, "comment",
                UUID.fromString(author.id()), author.username() + " replied to your comment");

        try (Connection connection = jdbcTemplate.getDataSource().getConnection()) {
            ScriptUtils.executeSqlScript(connection,
                    new ClassPathResource("db/migration/V52__anonymize_comments_on_anonymous_posts.sql"));
        }

        assertThat(jdbcTemplate.queryForObject("SELECT is_anonymous FROM comments WHERE id = ?", Boolean.class, leaky)).isTrue();
        assertThat(jdbcTemplate.queryForObject("SELECT is_anonymous FROM comments WHERE id = ?", Boolean.class, signed)).isFalse();
        for (UUID id : List.of(onPost, onReply)) {
            Map<String, Object> row = jdbcTemplate.queryForMap("SELECT actor_id, message FROM notifications WHERE id = ?", id);
            assertThat(row.get("actor_id")).isNull();
            assertThat((String) row.get("message")).startsWith("Someone ");
        }
        Map<String, Object> untouched = jdbcTemplate.queryForMap("SELECT actor_id, message FROM notifications WHERE id = ?", onSigned);
        assertThat(untouched.get("actor_id")).isNotNull();
        assertThat((String) untouched.get("message")).startsWith(author.username());
    }
}
