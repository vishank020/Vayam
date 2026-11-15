package com.community.isolation;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.ResultMatcher;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * H-01b (docs/analysis/S_security.md SEC-08…SEC-16): private communities, unpublished
 * posts, other users' private data and stored media are only reachable by those allowed.
 */
class VisibilityContractTest extends IsolationTestSupport {

    private static final String MEDIA = "/api/storage/download/posts/123e4567-e89b-12d3-a456-426614174000_photo.png";

    private MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder request, TestUser user) {
        return user == null ? request : request.cookie(user.access());
    }

    private void expect(MockHttpServletRequestBuilder request, TestUser user, ResultMatcher matcher) throws Exception {
        mockMvc.perform(as(request, user)).andExpect(matcher);
    }

    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, Object body) throws Exception {
        return request.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
    }

    private String createCommunity(TestUser owner, String visibility) throws Exception {
        MvcResult result = mockMvc.perform(json(post("/api/communities").cookie(owner.access()),
                        Map.of("name", unique("club"), "description", "A club", "visibility", visibility)))
                .andExpect(status().isCreated())
                .andReturn();
        return body(result).get("id").asText();
    }

    private String createPostIn(TestUser author, String communityId, String title) throws Exception {
        MvcResult result = mockMvc.perform(json(post("/api/posts").cookie(author.access()), Map.of(
                        "title", title, "content", "Body of " + title, "postType", "GENERAL",
                        "isAnonymous", false, "communityId", communityId)))
                .andExpect(status().isCreated())
                .andReturn();
        return body(result).get("id").asText();
    }

    private ResultMatcher hidden() {
        return status().isBadRequest();
    }

    private List<String> searchIds(String q, String type, TestUser viewer) throws Exception {
        JsonNode page = body(getJson("/api/search?q=" + q + "&type=" + type, viewer));
        List<String> ids = new ArrayList<>();
        for (JsonNode node : page.get("results")) {
            ids.add(node.get("id").asText());
        }
        return ids;
    }

    @Test
    @DisplayName("SEC-08/09: a private community's posts, comments and membership stay with its members")
    void privateCommunityContentIsMembersOnly() throws Exception {
        TestUser owner = createVerifiedUser("privowner");
        TestUser stranger = createVerifiedUser("privstranger");
        String communityId = createCommunity(owner, "PRIVATE");
        String word = "zq" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        String postId = createPostIn(owner, communityId, "Secret " + word);
        comment(owner, postId, "inside");

        for (TestUser outsider : new TestUser[]{stranger, null}) {
            expect(get("/api/posts/" + postId), outsider, hidden());
            expect(get("/api/posts/" + postId + "/comments"), outsider, hidden());
            expect(get("/api/posts/communities/" + communityId + "/posts"), outsider, hidden());
            expect(get("/api/communities/" + communityId + "/members"), outsider, hidden());
            expect(get("/api/communities/" + communityId + "/rules"), outsider, hidden());
            expect(get("/api/communities/" + communityId + "/tags"), outsider, hidden());
            assertThat(searchIds(word, "posts", outsider)).doesNotContain(postId);
            assertThat(searchIds(word, "all", outsider)).doesNotContain(postId).doesNotContain(communityId);
            assertThat(body(getJson("/api/posts/user/" + owner.id() + "?size=100", outsider)).toString()).doesNotContain(postId);
        }
        assertThat(body(getJson("/api/users/" + owner.id() + "/comments?size=100", stranger)).toString()).doesNotContain(postId);

        expect(json(post("/api/posts/" + postId + "/comments"), Map.of("content", "let me in")), stranger, hidden());
        expect(json(post("/api/posts/" + postId + "/vote"), Map.of("direction", 1)), stranger, hidden());
        expect(post("/api/posts/" + postId + "/save"), stranger, hidden());

        // The member still reads all of it.
        assertThat(postJson(postId, owner).get("id").asText()).isEqualTo(postId);
        assertThat(comments(postId, owner).size()).isEqualTo(1);
        getJson("/api/posts/communities/" + communityId + "/posts", owner);
        getJson("/api/communities/" + communityId + "/members", owner);
    }

    @Test
    @DisplayName("SEC-08/09: drafts and scheduled posts are not readable or searchable by others")
    void unpublishedPostsAreTheAuthorsOnly() throws Exception {
        TestUser author = createVerifiedUser("schedauthor");
        TestUser stranger = createVerifiedUser("schedreader");
        String word = "zs" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        MvcResult scheduled = mockMvc.perform(json(post("/api/posts").cookie(author.access()), Map.of(
                        "title", "Later " + word, "content", "Not yet", "postType", "GENERAL", "isAnonymous", false,
                        "scheduledAt", Instant.now().plusSeconds(86_400).toString())))
                .andExpect(status().isCreated()).andReturn();
        String scheduledId = body(scheduled).get("id").asText();
        MvcResult draft = mockMvc.perform(json(post("/api/posts").cookie(author.access()), Map.of(
                        "title", "Draft " + word, "content", "Unfinished", "postType", "GENERAL", "isAnonymous", false,
                        "saveAsDraft", true)))
                .andExpect(status().isCreated()).andReturn();
        String draftId = body(draft).get("id").asText();

        expect(get("/api/posts/" + scheduledId), stranger, hidden());
        expect(get("/api/posts/" + scheduledId + "/comments"), null, hidden());
        assertThat(searchIds(word, "posts", stranger)).doesNotContain(scheduledId, draftId);
        assertThat(postJson(scheduledId, author).get("id").asText()).isEqualTo(scheduledId);
    }

    @Test
    @DisplayName("SEC-10/16: email and 2FA status go to their owner only")
    void emailIsForItsOwner() throws Exception {
        TestUser user = createVerifiedUser("mailowner");
        TestUser stranger = createVerifiedUser("mailreader");

        JsonNode seen = body(getJson("/api/users/" + user.id(), stranger));
        assertThat(seen.get("email").isNull()).isTrue();
        assertThat(seen.toString()).doesNotContain(user.email());
        assertThat(body(getJson("/api/users/" + user.id(), user)).get("email").asText()).isEqualTo(user.email());
    }

    @Test
    @DisplayName("SEC-12: saved and upvoted lists are their owner's own")
    void savedAndUpvotedListsArePrivate() throws Exception {
        TestUser user = createVerifiedUser("saver");
        TestUser stranger = createVerifiedUser("snoop");
        for (String list : List.of("saved", "upvoted")) {
            String url = "/api/posts/user/" + user.id() + "/" + list;
            expect(get(url), stranger, status().isForbidden());
            expect(get(url), null, status().isForbidden());
            getJson(url, user);
        }
    }

    @Test
    @DisplayName("SEC-11/13/16: media must be our uploads; no delete, presigned or debug endpoints; known upload folders")
    void mediaAndStorageAreLockedDown() throws Exception {
        TestUser user = createVerifiedUser("mediauser");
        Map<String, Object> base = new HashMap<>(Map.of("title", unique("media"), "content", "Pictures",
                "postType", "GENERAL", "isAnonymous", false));

        base.put("mediaUrls", List.of("https://tracker.example/pixel.gif"));
        expect(json(post("/api/posts"), base), user, status().isBadRequest());
        base.put("mediaUrls", List.of(MEDIA, MEDIA, MEDIA, MEDIA, MEDIA));
        expect(json(post("/api/posts"), base), user, status().isBadRequest());
        base.put("mediaUrls", List.of(MEDIA));
        expect(json(post("/api/posts"), base), user, status().isCreated());

        expect(json(put("/api/users/me"), Map.of("avatarUrl", "https://tracker.example/me.png")), user, status().isBadRequest());
        expect(json(put("/api/users/me"), Map.of("avatarUrl", "")), user, status().isOk());

        String communityId = createCommunity(user, "PUBLIC");
        expect(json(put("/api/communities/" + communityId), Map.of("bannerUrl", "http://evil.example/b.png")), user, status().isBadRequest());

        expect(delete("/api/storage/uploads/123e4567-e89b-12d3-a456-426614174000_x.png"), user, status().is4xxClientError());
        expect(get("/api/storage/url/uploads/123e4567-e89b-12d3-a456-426614174000_x.png"), user, status().is4xxClientError());
        expect(get("/api/users/check-auth"), user, status().is4xxClientError());

        MockMultipartFile file = new MockMultipartFile("file", "a.png", "image/png", new byte[]{1, 2, 3});
        mockMvc.perform(multipart("/api/storage/upload").file(file).param("prefix", "../../etc").cookie(user.access()))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("SEC-14: an active ban keeps a user out; an expired one does not")
    void bansHoldUntilTheyExpire() throws Exception {
        TestUser owner = createVerifiedUser("banowner");
        TestUser member = createVerifiedUser("banned");
        String communityId = createCommunity(owner, "PUBLIC");
        String postId = createPostIn(owner, communityId, unique("rules"));
        expect(post("/api/communities/" + communityId + "/join"), member, status().isOk());

        // The real ban endpoint (it had no {userId} in its path, so it never worked).
        expect(json(post("/api/communities/" + communityId + "/bans/" + member.id()), Map.of("reason", "spam")),
                owner, status().isCreated());

        expect(post("/api/communities/" + communityId + "/join"), member, status().isForbidden());
        expect(json(post("/api/posts/" + postId + "/comments"), Map.of("content", "back again")), member, status().isForbidden());
        expect(json(post("/api/posts/" + postId + "/vote"), Map.of("direction", 1)), member, status().isForbidden());
        expect(post("/api/posts/" + postId + "/save"), member, status().isForbidden());

        jdbcTemplate.update("UPDATE community_bans SET expires_at = ? WHERE community_id = ? AND user_id = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(60)), UUID.fromString(communityId), UUID.fromString(member.id()));
        expect(post("/api/communities/" + communityId + "/join"), member, status().isOk());
        expect(json(post("/api/posts/" + postId + "/comments"), Map.of("content", "reformed")), member, status().isCreated());
    }

    @Test
    @DisplayName("SEC-15: only the owner or an admin can change a community's visibility")
    void moderatorsCannotOpenAPrivateCommunity() throws Exception {
        TestUser owner = createVerifiedUser("visowner");
        TestUser mod = createVerifiedUser("vismod");
        String communityId = createCommunity(owner, "PUBLIC");
        expect(post("/api/communities/" + communityId + "/join"), mod, status().isOk());
        expect(json(put("/api/communities/" + communityId + "/members/" + mod.id() + "/role"), Map.of("role", "MOD")),
                owner, status().isOk());

        expect(json(put("/api/communities/" + communityId), Map.of("visibility", "PRIVATE")), mod, status().isForbidden());
        expect(json(put("/api/communities/" + communityId), Map.of("description", "Edited by a mod")), mod, status().isOk());
        expect(json(put("/api/communities/" + communityId), Map.of("visibility", "PRIVATE")), owner, status().isOk());
    }
}
