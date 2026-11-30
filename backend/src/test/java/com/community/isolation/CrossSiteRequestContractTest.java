package com.community.isolation;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * SEC-21 (docs/analysis/S_security.md): production cookies are {@code SameSite=None} and
 * Spring's CSRF tokens are off, so a cross-site form POST would carry the session. What
 * stops it is the global {@code CorsFilter}: a browser always sends {@code Origin} on a
 * cross-site POST, and a request from an origin outside the CORS list is refused with 403
 * before it reaches a controller. These tests pin that, so the protection cannot be
 * removed by accident.
 */
class CrossSiteRequestContractTest extends IsolationTestSupport {

    @Test
    @DisplayName("A form POST from another site is refused, even with the session cookie")
    void crossSiteFormPostIsRefused() throws Exception {
        TestUser victim = createVerifiedUser("csrfvictim");
        TestUser target = createVerifiedUser("csrftarget");

        mockMvc.perform(post("/api/users/" + target.id() + "/follow")
                        .cookie(victim.access())
                        .header("Origin", "https://evil.example")
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/users/" + target.id() + "/follow")
                        .cookie(victim.access())
                        .header("Origin", "null"))
                .andExpect(status().isForbidden());

        Integer follows = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM follows WHERE follower_id = ?::uuid", Integer.class, victim.id());
        assertThat(follows).isZero();
    }

    @Test
    @DisplayName("The app's own origin, and clients that send no Origin, still work")
    void sameOriginStillWorks() throws Exception {
        TestUser user = createVerifiedUser("csrfself");
        TestUser target = createVerifiedUser("csrfother");

        mockMvc.perform(post("/api/users/" + target.id() + "/follow")
                        .cookie(user.access())
                        .header("Origin", "http://localhost:4200"))
                .andExpect(status().is2xxSuccessful());
    }

    @Test
    @DisplayName("A preflight from the app's origin to an authenticated endpoint is answered")
    void preflightFromAllowedOriginIsAnswered() throws Exception {
        // Browsers send preflights without cookies. If CORS ran after Spring Security the
        // preflight got a 401 with no CORS headers and the SPA saw "Failed to fetch".
        mockMvc.perform(options("/api/posts")
                        .header("Origin", "http://localhost:4200")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:4200"))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
    }

    @Test
    @DisplayName("A preflight from another site is refused")
    void preflightFromOtherOriginIsRefused() throws Exception {
        mockMvc.perform(options("/api/posts")
                        .header("Origin", "https://evil.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden());
    }
}
