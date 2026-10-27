package com.community.isolation;

import com.community.support.ApiTestSupport;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Fixtures for the permission/isolation suite: posts, comments and
 * conversations created over HTTP, plus the JSON navigation those assertions
 * need.
 *
 * <p>Every helper creates fresh data with unique names, so tests never depend
 * on execution order or on table truncation.
 */
abstract class IsolationTestSupport extends ApiTestSupport {

    protected JsonNode body(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    protected MvcResult getJson(String url, TestUser viewer) throws Exception {
        MockHttpServletRequestBuilder request = get(url);
        if (viewer != null) {
            request.cookie(viewer.access());
        }
        return mockMvc.perform(request).andExpect(status().isOk()).andReturn();
    }

    protected JsonNode postJson(String postId, TestUser viewer) throws Exception {
        return body(getJson("/api/posts/" + postId, viewer));
    }

    protected String createPost(TestUser author, String title, boolean anonymous) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/posts")
                        .cookie(author.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", title,
                                "content", "The body of " + title,
                                "postType", "GENERAL",
                                "isAnonymous", anonymous))))
                .andExpect(status().isCreated())
                .andReturn();
        return body(result).get("id").asText();
    }

    protected List<String> feedPostIds(TestUser viewer) throws Exception {
        JsonNode page = body(getJson("/api/posts?size=100", viewer));
        List<String> ids = new ArrayList<>();
        for (JsonNode node : page.get("content")) {
            ids.add(node.get("id").asText());
        }
        return ids;
    }

    protected JsonNode feedEntry(String postId, TestUser viewer) throws Exception {
        JsonNode page = body(getJson("/api/posts?size=100", viewer));
        return findBy(page.get("content"), "id", postId);
    }

    protected JsonNode profilePostEntry(TestUser author, String postId, TestUser viewer) throws Exception {
        JsonNode page = body(getJson("/api/posts/user/" + author.id() + "?size=100", viewer));
        return findBy(page.get("content"), "id", postId);
    }

    protected JsonNode comment(TestUser author, String postId, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/posts/" + postId + "/comments")
                        .cookie(author.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("content", content))))
                .andExpect(status().isCreated())
                .andReturn();
        return body(result);
    }

    protected JsonNode comments(String postId, TestUser viewer) throws Exception {
        return body(getJson("/api/posts/" + postId + "/comments", viewer));
    }

    protected JsonNode createConversation(TestUser creator, TestUser other) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/conversations")
                        .cookie(creator.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "participantIds", List.of(other.id())))))
                .andExpect(status().isCreated())
                .andReturn();
        return body(result);
    }

    protected JsonNode messages(TestUser viewer, String conversationId) throws Exception {
        return body(getJson("/api/conversations/" + conversationId + "/messages?size=100", viewer));
    }

    protected JsonNode sendMessage(TestUser sender, String conversationId, String text) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/conversations/" + conversationId + "/messages")
                        .cookie(sender.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("body", text))))
                .andExpect(status().isCreated())
                .andReturn();
        return body(result);
    }

    protected static JsonNode findBy(JsonNode array, String field, String value) {
        for (JsonNode node : array) {
            if (value.equals(node.path(field).asText())) {
                return node;
            }
        }
        throw new AssertionError("No element with " + field + "=" + value + " in " + array);
    }
}
