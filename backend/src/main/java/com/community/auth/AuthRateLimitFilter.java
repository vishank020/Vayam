package com.community.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;

/**
 * Per-IP limits on the auth endpoints that can be used to guess or to flood (H-01d,
 * SEC-20, AUTH-05). Failed logins are also limited per username in {@link AuthService}.
 * The client IP is {@code getRemoteAddr()}, which honours forwarded headers only as
 * {@code server.forward-headers-strategy} allows.
 */
@Component
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final Map<String, String> LIMITED = Map.of(
            "/api/auth/login", "login",
            "/api/auth/login/verify", "two-factor",
            "/api/auth/register", "register",
            "/api/auth/forgot-password", "forgot-password",
            "/api/auth/resend-verification", "resend-verification",
            "/api/auth/refresh", "refresh"
    );

    private final RateLimiter rateLimiter;

    public AuthRateLimitFilter(RateLimiter rateLimiter) {
        this.rateLimiter = rateLimiter;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !"POST".equals(request.getMethod()) || !LIMITED.containsKey(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long wait = rateLimiter.acquire(LIMITED.get(request.getRequestURI()), request.getRemoteAddr());
        if (wait > 0) {
            tooManyRequests(response, wait);
            return;
        }
        chain.doFilter(request, response);
    }

    static void tooManyRequests(HttpServletResponse response, long retryAfterSeconds) throws IOException {
        response.setStatus(429);
        response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"Too many attempts. Try again in "
                + retryAfterSeconds + " seconds.\",\"timestamp\":\"" + Instant.now() + "\"}");
    }
}
