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

    public AuthCookieService(@Value("${app.cookies.secure}") boolean secureCookies) {
        this.secureCookies = secureCookies;
    }

    public void setAuthCookies(HttpServletResponse response, AuthTokens tokens) {
        var accessCookie = new Cookie("access_token", tokens.accessToken());
        accessCookie.setHttpOnly(true);
        accessCookie.setSecure(this.secureCookies);
        accessCookie.setPath("/");
        accessCookie.setMaxAge(900);
        accessCookie.setAttribute("SameSite", this.secureCookies ? "None" : "Lax");
        response.addCookie(accessCookie);

        var refreshCookie = new Cookie("refresh_token", tokens.refreshToken());
        refreshCookie.setHttpOnly(true);
        refreshCookie.setSecure(this.secureCookies);
        refreshCookie.setPath("/api/auth");
        refreshCookie.setMaxAge(604800);
        refreshCookie.setAttribute("SameSite", this.secureCookies ? "None" : "Lax");
        response.addCookie(refreshCookie);
    }

    public void clearAuthCookies(HttpServletResponse response) {
        var accessCookie = new Cookie("access_token", null);
        accessCookie.setHttpOnly(true);
        accessCookie.setSecure(this.secureCookies);
        accessCookie.setPath("/");
        accessCookie.setMaxAge(0);
        accessCookie.setAttribute("SameSite", this.secureCookies ? "None" : "Lax");
        response.addCookie(accessCookie);

        var refreshCookie = new Cookie("refresh_token", null);
        refreshCookie.setHttpOnly(true);
        refreshCookie.setSecure(this.secureCookies);
        refreshCookie.setPath("/api/auth");
        refreshCookie.setMaxAge(0);
        refreshCookie.setAttribute("SameSite", this.secureCookies ? "None" : "Lax");
        response.addCookie(refreshCookie);
    }
}
