package com.community.auth;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;
    private final SessionGuard sessionGuard;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String token = extractToken(request);

        if (token != null) {
            try {
                Claims claims = jwtTokenProvider.validateAccessToken(token);
                String role = claims.get("role", String.class);

                // WHY: A pending 2FA challenge is not a session (AUTH-01). The
                // only consumer is /api/auth/login/verify, which reads the token
                // from the request body, so the filter must never turn a
                // TEMP_2FA token into an authenticated principal.
                if (!"TEMP_2FA".equals(role)) {
                    // A revoked session (older token version) is treated like an expired token (H-01d).
                    if (!sessionGuard.isCurrent(claims)) {
                        throw new io.jsonwebtoken.JwtException("Session revoked");
                    }
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    new AuthPrincipal(claims.getSubject(),
                                            claims.get("username", String.class), role),
                                    null,
                                    List.of(new SimpleGrantedAuthority("ROLE_" + role))
                            );
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            } catch (Exception e) {
                // WHY: An expired or corrupt cookie must degrade to anonymous
                // browsing, not 401 the public feed (AUTH-03). The authorization
                // rules decide which routes actually need a principal.
                SecurityContextHolder.clearContext();
                if (isCookieToken(request)) {
                    expireAccessTokenCookie(response);
                }
            }
        }

        filterChain.doFilter(request, response);
    }

    private boolean isCookieToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        return !(StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer "));
    }

    private void expireAccessTokenCookie(HttpServletResponse response) {
        Cookie cookie = new Cookie("access_token", "");
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(0);
        response.addCookie(cookie);
    }

    // WHY: Supports both Authorization header (for API clients like curl/Postman)
    // and HttpOnly cookie (for browser-based auth). Cookie is checked second
    // so that explicit Bearer tokens take precedence.
    private String extractToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }

        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            return Arrays.stream(cookies)
                    .filter(c -> "access_token".equals(c.getName()))
                    .map(Cookie::getValue)
                    .findFirst()
                    .orElse(null);
        }

        return null;
    }
}
