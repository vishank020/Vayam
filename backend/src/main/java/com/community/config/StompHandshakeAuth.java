package com.community.config;

import com.community.auth.AuthPrincipal;
import com.community.auth.JwtTokenProvider;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.socket.server.support.DefaultHandshakeHandler;

import java.security.Principal;
import java.util.List;
import java.util.Map;

/**
 * Authenticates the STOMP session from the HttpOnly {@code access_token} cookie sent with
 * the WebSocket handshake (H-01c, SEC-18). The browser never needs the token itself, so
 * {@code GET /api/auth/token}, which handed it to JavaScript (AUTH-06), is gone.
 *
 * <p>The handshake itself is not refused without a cookie; the CONNECT frame is
 * ({@link StompAuthChannelInterceptor}), so the client gets a STOMP error it can act on.
 */
public final class StompHandshakeAuth {

    static final String PRINCIPAL = "vayam.principal";

    private StompHandshakeAuth() {
    }

    /** The session user from a valid, non-2FA-challenge access token, or null. */
    static AuthPrincipal principalFrom(HttpServletRequest request, JwtTokenProvider tokens,
                                       java.util.function.Predicate<Claims> current) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (!"access_token".equals(cookie.getName())) {
                continue;
            }
            try {
                Claims claims = tokens.validateAccessToken(cookie.getValue());
                String role = claims.get("role", String.class);
                // A pending 2FA challenge is not a session (AUTH-01).
                if ("TEMP_2FA".equals(role)) {
                    return null;
                }
                // A revoked session cannot open a socket either (H-01d).
                if (!current.test(claims)) {
                    return null;
                }
                return new AuthPrincipal(claims.getSubject(), claims.get("username", String.class), role);
            } catch (Exception e) {
                return null;
            }
        }
        return null;
    }

    public static class CookieInterceptor implements HandshakeInterceptor {
        private final JwtTokenProvider tokens;
        private final java.util.function.Predicate<Claims> current;

        public CookieInterceptor(JwtTokenProvider tokens, java.util.function.Predicate<Claims> current) {
            this.tokens = tokens;
            this.current = current;
        }

        @Override
        public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                       WebSocketHandler wsHandler, Map<String, Object> attributes) {
            if (request instanceof ServletServerHttpRequest servlet) {
                AuthPrincipal principal = principalFrom(servlet.getServletRequest(), tokens, current);
                if (principal != null) {
                    attributes.put(PRINCIPAL, principal);
                }
            }
            return true;
        }

        @Override
        public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                   WebSocketHandler wsHandler, Exception exception) {
        }
    }

    /** Makes the cookie's user the session user, so {@code /user/queue/**} reaches them. */
    public static class PrincipalHandler extends DefaultHandshakeHandler {
        @Override
        protected Principal determineUser(ServerHttpRequest request, WebSocketHandler wsHandler,
                                          Map<String, Object> attributes) {
            Object principal = attributes.get(PRINCIPAL);
            if (principal instanceof AuthPrincipal user) {
                return new UsernamePasswordAuthenticationToken(user, null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + user.role())));
            }
            return null;
        }
    }
}
