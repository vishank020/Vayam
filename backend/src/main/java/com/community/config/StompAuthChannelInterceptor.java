package com.community.config;

import com.community.auth.AuthPrincipal;
import com.community.dm.repository.ConversationParticipantRepository;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.security.Principal;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Inbound STOMP rules (H-01c, SEC-17). The session user comes from the handshake cookie
 * ({@link StompHandshakeAuth}); this interceptor decides what that user may do:
 *
 * <ul>
 *   <li>CONNECT without a signed-in user is refused.</li>
 *   <li>SUBSCRIBE only to your own user queues ({@code /user/queue/**}) or to
 *       {@code /topic/chat/{id}} of a conversation you take part in.</li>
 *   <li>SEND only to application destinations ({@code /app/**}). Before, a client could
 *       SEND straight to {@code /topic/chat/{id}} and the broker relayed a forged message.</li>
 * </ul>
 *
 * The user is also put in the security context for each frame, so {@code @MessageMapping}
 * handlers see who sent it (only CONNECT used to set it).
 */
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private static final Pattern CHAT_TOPIC = Pattern.compile("^/topic/chat/([0-9a-fA-F-]{36})$");

    private final ConversationParticipantRepository participants;

    public StompAuthChannelInterceptor(ConversationParticipantRepository participants) {
        this.participants = participants;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }
        AuthPrincipal user = userOf(accessor.getUser());
        StompCommand command = accessor.getCommand();

        switch (command) {
            case CONNECT, STOMP -> {
                if (user == null) {
                    throw new MessageDeliveryException("Authentication required");
                }
            }
            case SUBSCRIBE -> requireCanSubscribe(user, accessor.getDestination());
            case SEND -> {
                String destination = accessor.getDestination();
                if (user == null || destination == null || !destination.startsWith("/app/")) {
                    throw new MessageDeliveryException("Not allowed to send to " + destination);
                }
            }
            default -> {
            }
        }

        if (accessor.getUser() instanceof Authentication authentication) {
            SecurityContextHolder.getContext().setAuthentication(authentication);
        }
        return message;
    }

    private void requireCanSubscribe(AuthPrincipal user, String destination) {
        if (user == null || destination == null) {
            throw new MessageDeliveryException("Authentication required");
        }
        if (destination.startsWith("/user/queue/")) {
            return;
        }
        Matcher chat = CHAT_TOPIC.matcher(destination);
        if (chat.matches()) {
            UUID conversationId = UUID.fromString(chat.group(1));
            if (participants.findByConversationIdAndUserId(conversationId, UUID.fromString(user.userId())).isPresent()) {
                return;
            }
        }
        throw new MessageDeliveryException("Not allowed to subscribe to " + destination);
    }

    private static AuthPrincipal userOf(Principal principal) {
        if (principal instanceof Authentication authentication
                && authentication.getPrincipal() instanceof AuthPrincipal user) {
            return user;
        }
        return null;
    }

    @Override
    public void afterSendCompletion(Message<?> message, MessageChannel channel, boolean sent, Exception ex) {
        SecurityContextHolder.clearContext();
    }
}
