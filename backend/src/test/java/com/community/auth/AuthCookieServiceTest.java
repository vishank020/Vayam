package com.community.auth;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** SEC-25 / H-03: SameSite follows the deployment; the cross-site default is unchanged. */
class AuthCookieServiceTest {

    /** The two cookies a sign-in sets and the two a sign-out clears. */
    private static List<Cookie> cookies(AuthCookieService service) {
        MockHttpServletResponse response = new MockHttpServletResponse();
        service.setAuthCookies(response, new AuthTokens("access", "refresh", "u1", "ada", "USER"));
        service.clearAuthCookies(response);
        return List.of(response.getCookies());
    }

    @Test
    void blankKeepsTheOriginalRule() {
        assertThat(cookies(new AuthCookieService(true, ""))).hasSize(4)
                .allMatch(c -> "None".equals(c.getAttribute("SameSite")) && c.getSecure());
        assertThat(cookies(new AuthCookieService(false, null))).hasSize(4)
                .allMatch(c -> "Lax".equals(c.getAttribute("SameSite")) && !c.getSecure());
    }

    @Test
    void theSingleOriginStackSetsLaxOnEveryCookie() {
        assertThat(cookies(new AuthCookieService(true, "lax"))).hasSize(4)
                .allMatch(c -> "Lax".equals(c.getAttribute("SameSite")) && c.getSecure() && c.isHttpOnly());
        assertThat(cookies(new AuthCookieService(true, "Strict")))
                .allMatch(c -> "Strict".equals(c.getAttribute("SameSite")));
    }

    @Test
    void refusesValuesABrowserWouldReject() {
        assertThatThrownBy(() -> new AuthCookieService(false, "None")).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new AuthCookieService(true, "Loose")).isInstanceOf(IllegalStateException.class);
    }
}
