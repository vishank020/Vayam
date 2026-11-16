package com.community.isolation;

import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

import org.assertj.core.api.SoftAssertions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * H-02 performance budget: every paged post list costs no more SQL statements
 * for 20 rows than for one, and at most {@link #BUDGET}. Before H-02 only the
 * main feed was batched; the community feed, profile, saved, upvoted and draft
 * lists ran five to six queries per row (up to 129 for a page of 20). The
 * comment thread on a post and a user's comment list are held to the same
 * rule: a thread of ten comments with replies costs what a thread of one does. The posts are in a community, carry a tag, have comments, votes and
 * saves, and half are anonymous, so every per-row lookup the response needs is
 * exercised.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ListQueryBudgetTest extends IsolationTestSupport {

    /** Statements for one list request, including the authentication lookup. */
    private static final int BUDGET = 15;
    private static final int POSTS = 20;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    private Statistics statistics;
    private TestUser owner;
    private TestUser viewer;
    private String communityId;
    private String smallThread;
    private String largeThread;

    @BeforeAll
    void createPosts() throws Exception {
        owner = createVerifiedUser("perfowner");
        viewer = createVerifiedUser("perfviewer");
        communityId = body(mockMvc.perform(post("/api/communities").cookie(owner.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", unique("perf"), "description", "Budget", "visibility", "PUBLIC"))))
                .andExpect(status().isCreated()).andReturn()).get("id").asText();
        mockMvc.perform(post("/api/communities/" + communityId + "/join").cookie(viewer.access()))
                .andExpect(status().isOk());

        // The thread posts come first so the newest feed rows are the tagged community posts.
        smallThread = createPost(owner, unique("thread"), false);
        largeThread = createPost(owner, unique("thread"), false);
        thread(smallThread, 1);
        thread(largeThread, 10);

        // One tag per post, so a lazy tag load per row would show.
        for (int i = 0; i < POSTS; i++) {
            String tagId = body(mockMvc.perform(post("/api/communities/" + communityId + "/tags").cookie(owner.access())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("name", "Budget " + i, "color", "#123456"))))
                    .andExpect(status().isCreated()).andReturn()).get("id").asText();
            String id = create(owner, "Budget post " + i, i % 2 == 0, false, tagId);
            comment(viewer, id, "Comment on " + i);
            mockMvc.perform(post("/api/posts/" + id + "/vote").cookie(viewer.access())
                            .contentType(MediaType.APPLICATION_JSON).content("{\"direction\":1}"))
                    .andExpect(status().isOk());
            mockMvc.perform(post("/api/posts/" + id + "/save").cookie(viewer.access()))
                    .andExpect(status().isOk());
            create(owner, "Budget draft " + i, false, true, tagId);
        }

    }

    /** Root comments by alternating authors, half anonymous, each with a voted reply. */
    private void thread(String postId, int roots) throws Exception {
        for (int i = 0; i < roots; i++) {
            TestUser author = i % 2 == 0 ? viewer : owner;
            String root = body(mockMvc.perform(post("/api/posts/" + postId + "/comments").cookie(author.access())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("content", "Root " + i))))
                    .andExpect(status().isCreated()).andReturn()).get("id").asText();
            String reply = body(mockMvc.perform(post("/api/posts/" + postId + "/comments").cookie(owner.access())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("content", "Reply " + i, "parentId", root))))
                    .andExpect(status().isCreated()).andReturn()).get("id").asText();
            for (String id : new String[]{root, reply}) {
                mockMvc.perform(post("/api/posts/" + postId + "/comments/" + id + "/vote").cookie(viewer.access())
                                .contentType(MediaType.APPLICATION_JSON).content("{\"direction\":1}"))
                        .andExpect(status().isOk());
            }
        }
    }

    private String create(TestUser author, String title, boolean anonymous, boolean draft, String tagId) throws Exception {
        Map<String, Object> request = new HashMap<>();
        request.put("title", title);
        request.put("content", "Body of " + title);
        request.put("postType", "GENERAL");
        request.put("isAnonymous", anonymous);
        request.put("communityId", communityId);
        request.put("tagId", tagId);
        request.put("saveAsDraft", draft);
        return body(mockMvc.perform(post("/api/posts").cookie(author.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated()).andReturn()).get("id").asText();
    }

    @BeforeEach
    void enableStatistics() {
        statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
    }

    @AfterEach
    void disableStatistics() {
        statistics.setStatisticsEnabled(false);
    }

    private long statements(String url, TestUser viewer) throws Exception {
        statistics.clear();
        com.fasterxml.jackson.databind.JsonNode json = body(getJson(url, viewer));
        long count = statistics.getPrepareStatementCount();
        int rows = (json.isArray() ? json : json.get("content")).size();
        assertThat(rows).as("rows on " + url).isPositive();
        return count;
    }

    @Test
    void aCommentThreadCostsTheSameStatementsForOneCommentOrTen() throws Exception {
        assertThat(comments(largeThread, viewer)).hasSize(10);
        assertThat(comments(largeThread, viewer).get(0).get("replies")).hasSize(1);
        SoftAssertions softly = new SoftAssertions();
        Map<String, String> measured = new LinkedHashMap<>();
        for (TestUser who : new TestUser[]{null, viewer}) {
            long one = statements("/api/posts/" + smallThread + "/comments", who);
            long ten = statements("/api/posts/" + largeThread + "/comments", who);
            String label = "thread as " + (who == null ? "guest" : "viewer");
            measured.put(label, one + " / " + ten);
            softly.assertThat(ten).as(label + ": 1 root cost " + one + ", 10 roots cost " + ten)
                    .isEqualTo(one)
                    .isLessThanOrEqualTo(BUDGET);
        }
        long one = statements("/api/users/" + viewer.id() + "/comments?size=1", owner);
        long twenty = statements("/api/users/" + viewer.id() + "/comments?size=" + POSTS, owner);
        measured.put("user comments as owner", one + " / " + twenty);
        softly.assertThat(twenty).as("user comments: size=1 cost " + one + ", size=20 cost " + twenty)
                .isLessThanOrEqualTo(one)
                .isLessThanOrEqualTo(BUDGET);
        System.out.println("H-02 statements per comment list (small / large): " + measured);
        softly.assertAll();
    }

    @Test
    void everyPostListCostsTheSameStatementsForOneRowOrTwenty() throws Exception {
        Map<String, TestUser> lists = new LinkedHashMap<>();
        lists.put("/api/posts", null);
        lists.put("/api/posts ", viewer);
        lists.put("/api/posts/communities/" + communityId + "/posts", null);
        lists.put("/api/posts/communities/" + communityId + "/posts ", viewer);
        lists.put("/api/posts/user/" + owner.id(), viewer);
        lists.put("/api/posts/user/" + owner.id() + " ", owner);
        lists.put("/api/posts/user/" + viewer.id() + "/saved", viewer);
        lists.put("/api/posts/user/" + viewer.id() + "/upvoted", viewer);
        lists.put("/api/posts/drafts", owner);

        Map<String, String> measured = new LinkedHashMap<>();
        SoftAssertions softly = new SoftAssertions();
        for (Map.Entry<String, TestUser> list : lists.entrySet()) {
            String url = list.getKey().trim();
            String who = list.getValue() == null ? "guest" : list.getValue() == owner ? "owner" : "viewer";
            long one = statements(url + "?size=1", list.getValue());
            long twenty = statements(url + "?size=" + POSTS, list.getValue());
            measured.put(url.replace(communityId, "{id}").replace(owner.id(), "{owner}").replace(viewer.id(), "{viewer}")
                    + " as " + who, one + " / " + twenty);
            softly.assertThat(twenty).as(url + " as " + who + ": size=1 cost " + one + ", size=20 cost " + twenty)
                    // Not equal: a short last page skips Spring Data's COUNT query.
                    .isLessThanOrEqualTo(one)
                    .isLessThanOrEqualTo(BUDGET);
        }
        System.out.println("H-02 statements per list (size=1 / size=20): " + measured);
        softly.assertAll();
    }
}
