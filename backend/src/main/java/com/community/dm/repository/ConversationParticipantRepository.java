package com.community.dm.repository;

import com.community.dm.ConversationParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ConversationParticipantRepository extends JpaRepository<ConversationParticipant, UUID> {
    List<ConversationParticipant> findByConversationId(UUID conversationId);
    List<ConversationParticipant> findByConversationIdIn(List<UUID> conversationIds);
    Optional<ConversationParticipant> findByConversationIdAndUserId(UUID conversationId, UUID userId);

    /**
     * Usernames only. The STOMP push happens after the send transaction, where
     * {@code participant.user} is a detached lazy proxy (the old code threw
     * LazyInitializationException on every HTTP send).
     */
    @Query("SELECT u.username FROM ConversationParticipant cp JOIN cp.user u "
            + "WHERE cp.conversation.id = :conversationId")
    List<String> findUsernamesByConversationId(@Param("conversationId") UUID conversationId);
}
