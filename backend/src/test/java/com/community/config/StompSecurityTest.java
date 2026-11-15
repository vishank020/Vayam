package com.community.config;

import com.community.auth.AuthPrincipal;
import com.community.auth.JwtTokenProvider;
import com.community.dm.ConversationParticipant;
import com.community.dm.repository.ConversationParticipantRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.security.Principal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * H-01c (SEC-17, SEC-18): the STOMP session is authenticated from the HttpOnly cookie at
 * the handshake, and each frame is checked against what that user may do.
 */
class StompSecurityTest {

    private static final String SECRET = "test-only-jwt-secret-at-least-32-bytes-long-0123456789";
    private final JwtTokenProvider tokens = new JwtTokenProvider(SECRET, 900_000, 604_800_000);

    private final UUID userId = UUID.randomUUID();
    private final UUID ownConversation = UUID.randomUUID();
    private final UUID otherConversation = UUID.randomUUID();
    private final ConversationParticipantRepository participants = mock(ConversationParticipantRepository.class);
    private final StompAuthChannelInterceptor interceptor = new StompAuthChannelInterceptor(participants);

    StompSecurityTest() {
        when(participants.findByConversationIdAndUserId(any(), any())).thenReturn(Optional.empty());
        when(participants.findByConversationIdAndUserId(ownConversation, userId))
                .thenReturn(Optional.of(mock(ConversationParticipant.class)));
    }

    private boolean current = true;

    private Map<String, Object> handshake(Cookie... cookies) {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/ws/websocket");
        if (cookies.length > 0) {
            request.setCookies(cookies);
        }
        Map<String, Object> attributes = new HashMap<>();
        boolean proceed = new StompHandshakeAuth.CookieInterceptor(tokens, claims -> current)
                .beforeHandshake(new ServletServerHttpRequest(request), null, null, attributes);
        assertThat(proceed).isTrue();
        return attributes;
    }

    private Principal user() {
        AuthPrincipal principal = new AuthPrincipal(userId.toString(), "ada", "USER");
        return new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));
    }

    private Message<byte[]> frame(StompCommand command, String destination, Principal user) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(command);
        if (destination != null) {
            accessor.setDestination(destination);
        }
        accessor.setUser(user);
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    @Test
    @DisplayName("The handshake takes the user from a valid access cookie only")
    void handshakeReadsTheCookie() {
        String access = tokens.generateAccessToken(userId.toString(), "ada", "USER");
        Map<String, Object> signedIn = handshake(new Cookie("access_token", access));
        assertThat(signedIn.get(StompHandshakeAuth.PRINCIPAL)).isEqualTo(new AuthPrincipal(userId.toString(), "ada", "USER"));

        String challenge = tokens.generateAccessToken(userId.toString(), "ada", "TEMP_2FA");
        assertThat(handshake(new Cookie("access_token", challenge))).isEmpty();
        assertThat(handshake(new Cookie("access_token", "garbage"))).isEmpty();
        assertThat(handshake()).isEmpty();

        // A revoked session (older token version, H-01d) opens no authenticated socket.
        current = false;
        assertThat(handshake(new Cookie("access_token", access))).isEmpty();
    }

    @Test
    @DisplayName("CONNECT needs a signed-in user")
    void connectNeedsAUser() {
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.CONNECT, null, null), null))
                .isInstanceOf(MessageDeliveryException.class);
        assertThatCode(() -> interceptor.preSend(frame(StompCommand.CONNECT, null, user()), null)).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("SUBSCRIBE: own user queues and own conversations only")
    void subscribeOnlyToWhatIsYours() {
        assertThatCode(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/user/queue/notifications", user()), null))
                .doesNotThrowAnyException();
        assertThatCode(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/chat/" + ownConversation, user()), null))
                .doesNotThrowAnyException();

        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/chat/" + otherConversation, user()), null))
                .isInstanceOf(MessageDeliveryException.class);
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/chat/" + ownConversation, null), null))
                .isInstanceOf(MessageDeliveryException.class);
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, "/topic/anything", user()), null))
                .isInstanceOf(MessageDeliveryException.class);
    }

    @Test
    @DisplayName("SEND: only to /app; never straight to a broker topic")
    void sendOnlyToTheApplication() {
        assertThatCode(() -> interceptor.preSend(frame(StompCommand.SEND, "/app/chat.sendMessage", user()), null))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SEND, "/topic/chat/" + ownConversation, user()), null))
                .isInstanceOf(MessageDeliveryException.class);
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SEND, "/user/queue/messages", user()), null))
                .isInstanceOf(MessageDeliveryException.class);
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SEND, "/app/chat.sendMessage", null), null))
                .isInstanceOf(MessageDeliveryException.class);
    }
}
