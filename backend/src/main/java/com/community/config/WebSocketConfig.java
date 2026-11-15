package com.community.config;

import com.community.auth.JwtTokenProvider;
import com.community.dm.repository.ConversationParticipantRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.Arrays;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtTokenProvider jwtTokenProvider;
    private final ConversationParticipantRepository participantRepository;
    private final String[] allowedOrigins;
    private final com.community.auth.SessionGuard sessionGuard;

    public WebSocketConfig(JwtTokenProvider jwtTokenProvider,
                           ConversationParticipantRepository participantRepository,
                           com.community.auth.SessionGuard sessionGuard,
                           @Value("${cors.allowed-origin}") String allowedOrigin) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.participantRepository = participantRepository;
        this.sessionGuard = sessionGuard;
        // The same origins as CORS (H-01c). With "*" any site could open a socket that
        // carries the visitor's cookie, now that the cookie authenticates the session.
        this.allowedOrigins = Arrays.stream(allowedOrigin.split(","))
                .map(String::trim)
                .map(o -> o.endsWith("/") ? o.substring(0, o.length() - 1) : o)
                .filter(o -> !o.isEmpty())
                .toArray(String[]::new);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic", "/queue");
        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOrigins(allowedOrigins)
                .setHandshakeHandler(new StompHandshakeAuth.PrincipalHandler())
                .addInterceptors(new StompHandshakeAuth.CookieInterceptor(jwtTokenProvider, sessionGuard::isCurrent))
                .withSockJS();
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new StompAuthChannelInterceptor(participantRepository));
    }
}
