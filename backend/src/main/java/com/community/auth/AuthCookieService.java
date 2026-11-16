package com.community.auth;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Writes and clears the HttpOnly auth cookies in one place.
 *
 * <p>The access cookie is scoped to {@code /} and lives 15 minutes; the refresh
 * cookie is scoped to {@code /api/auth} and lives 7 days. The paths matter: a
 * clear must use the same path as the set, or the browser keeps the old cookie.
 */
@Component
public class AuthCookieService {

    private final boolean secureCookies;
    private final String sameSite;

    /**
     * {@code sameSite} blank keeps the original rule: {@code None} for secure cookies (the
     * Vercel SPA calls the Render API cross-site), {@code Lax} otherwise. The single-origin
     * nginx stack sets {@code Lax} (SEC-25, H-03).
     */
    public AuthCookieService(@Value("${app.cookies.secure}") boolean secureCookies,
                             @Value("${app.cookies.same-site:}") String sameSite) {
        this.secureCookies = secureCookies;
        String configured = sameSite == null ? "" : sameSite.trim();
        if (configured.isEmpty()) {
            this.sameSite = secureCookies ? "None" : "Lax";
        } else if (configured.equalsIgnoreCase("Strict") || configured.equalsIgnoreCase("Lax")) {
            this.sameSite = Character.toUpperCase(configured.charAt(0)) + configured.substring(1).toLowerCase();
        } else if (configured.equalsIgnoreCase("None")) {
            // Browsers reject SameSite=None without Secure, so the session would never stick.
            if (!secureCookies) {
                throw new IllegalStateException("app.cookies.same-site=None requires app.cookies.secure=true");
            }
            this.sameSite = "None";
        } else {
            throw new IllegalStateException("app.cookies.same-site must be Strict, Lax or None, not " + configured);
        }
    }

    public void setAuthCookies(HttpServletResponse response, AuthTokens tokens) {
        var accessCookie = new Cookie("access_token", tokens.accessToken());
        accessCookie.setHttpOnly(true);
        accessCookie.setSecure(this.secureCookies);
        accessCookie.setPath("/");
        accessCookie.setMaxAge(900);
        accessCookie.setAttribute("SameSite", this.sameSite);
        response.addCookie(accessCookie);

        var refreshCookie = new Cookie("refresh_token", tokens.refreshToken());
        refreshCookie.setHttpOnly(true);
        refreshCookie.setSecure(this.secureCookies);
        refreshCookie.setPath("/api/auth");
        refreshCookie.setMaxAge(604800);
        refreshCookie.setAttribute("SameSite", this.sameSite);
        response.addCookie(refreshCookie);
    }

    public void clearAuthCookies(HttpServletResponse response) {
        var accessCookie = new Cookie("access_token", null);
        accessCookie.setHttpOnly(true);
        accessCookie.setSecure(this.secureCookies);
        accessCookie.setPath("/");
        accessCookie.setMaxAge(0);
        accessCookie.setAttribute("SameSite", this.sameSite);
        response.addCookie(accessCookie);

        var refreshCookie = new Cookie("refresh_token", null);
        refreshCookie.setHttpOnly(true);
        refreshCookie.setSecure(this.secureCookies);
        refreshCookie.setPath("/api/auth");
        refreshCookie.setMaxAge(0);
        refreshCookie.setAttribute("SameSite", this.sameSite);
        response.addCookie(refreshCookie);
    }
}
