package com.community.isolation;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Direct-message isolation: only participants may read or write a
 * conversation, only the sender may edit or delete a message, and deletion is
 * a soft delete that stays visible to the other participant.
 */
class ConversationIsolationContractTest extends IsolationTestSupport {

    @Test
    @DisplayName("A non-participant cannot read, send to or mark a conversation read")
    void nonParticipantCannotTouchAConversation() throws Exception {
        TestUser alice = createVerifiedUser("dmalice");
        TestUser bob = createVerifiedUser("dmbob");
        TestUser carol = createVerifiedUser("dmcarol");
        String conversationId = createConversation(alice, bob).get("id").asText();
        sendMessage(alice, conversationId, "hello bob");

        mockMvc.perform(get("/api/conversations/" + conversationId + "/messages")
                        .cookie(carol.access()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/conversations/" + conversationId + "/messages")
                        .cookie(carol.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("body", "intrusion"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/conversations/" + conversationId + "/read")
                        .cookie(carol.access()))
                .andExpect(status().isForbidden());

        // The failed send created nothing.
        assertThat(messages(bob, conversationId).get("totalElements").asInt()).isEqualTo(1);

        // The conversation list is scoped to the participant.
        JsonNode carolConversations = body(getJson("/api/conversations", carol));
        assertThat(carolConversations).isEmpty();
        JsonNode bobConversations = body(getJson("/api/conversations", bob));
        assertThat(bobConversations).hasSize(1);
        assertThat(bobConversations.get(0).get("id").asText()).isEqualTo(conversationId);
    }

    @Test
    @DisplayName("A participant who is not the sender cannot edit or delete the message")
    void onlyTheSenderCanEditOrDeleteAMessage() throws Exception {
        TestUser alice = createVerifiedUser("dmedit");
        TestUser bob = createVerifiedUser("dmread");
        String conversationId = createConversation(alice, bob).get("id").asText();
        String messageId = sendMessage(alice, conversationId, "original").get("id").asText();

        mockMvc.perform(put("/api/conversations/" + conversationId + "/messages/" + messageId)
                        .cookie(bob.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("body", "rewritten by bob"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/conversations/" + conversationId + "/messages/" + messageId)
                        .cookie(bob.access()))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/conversations/" + conversationId + "/messages/" + messageId)
                        .cookie(alice.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("body", "rewritten by alice"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.body").value("rewritten by alice"))
                .andExpect(jsonPath("$.isEdited").value(true));

        JsonNode fromBob = findBy(messages(bob, conversationId).get("content"), "id", messageId);
        assertThat(fromBob.get("body").asText()).isEqualTo("rewritten by alice");
        assertThat(fromBob.get("isEdited").asBoolean()).isTrue();
    }

    @Test
    @DisplayName("Deleting a message is a soft delete that both participants still see")
    void deletingAMessageKeepsTheRowAndThePlaceholder() throws Exception {
        TestUser alice = createVerifiedUser("dmdelete");
        TestUser bob = createVerifiedUser("dmwitness");
        String conversationId = createConversation(alice, bob).get("id").asText();
        String messageId = sendMessage(alice, conversationId, "to be deleted").get("id").asText();

        JsonNode deleted = body(mockMvc.perform(
                        delete("/api/conversations/" + conversationId + "/messages/" + messageId)
                                .cookie(alice.access()))
                .andExpect(status().isOk())
                .andReturn());
        assertThat(deleted.get("isDeleted").asBoolean()).isTrue();
        assertThat(deleted.get("body").asText()).isEqualTo("[Message deleted]");

        JsonNode fromBob = findBy(messages(bob, conversationId).get("content"), "id", messageId);
        assertThat(fromBob.get("isDeleted").asBoolean()).isTrue();
        assertThat(fromBob.get("body").asText()).isEqualTo("[Message deleted]");

        Integer rows = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM messages WHERE id = ?",
                Integer.class, UUID.fromString(messageId));
        assertThat(rows).isEqualTo(1);

        mockMvc.perform(put("/api/conversations/" + conversationId + "/messages/" + messageId)
                        .cookie(alice.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("body", "cannot come back"))))
                .andExpect(status().isBadRequest());
    }
}
