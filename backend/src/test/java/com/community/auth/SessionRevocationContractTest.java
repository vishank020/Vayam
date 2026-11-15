package com.community.auth;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * H-01d (SEC-19, AUTH-04): a session can be ended for real. Refresh tokens are single use
 * and a replayed one revokes the account's sessions; logout revokes its refresh token;
 * password change, password reset and "log out everywhere" end every other session at once.
 */
class SessionRevocationContractTest extends AuthTestSupport {

    private int me(Cookie access) throws Exception {
        return mockMvc.perform(get("/api/auth/me").cookie(access)).andReturn().getResponse().getStatus();
    }

    private MvcResult refresh(Cookie refresh) throws Exception {
        return mockMvc.perform(post("/api/auth/refresh").cookie(refresh)).andReturn();
    }

    private MvcResult secondSession(TestUser user) throws Exception {
        MvcResult result = login(user.username(), PASSWORD);
        assertThat(result.getResponse().getStatus()).isEqualTo(200);
        return result;
    }

    @Test
    @DisplayName("A refresh token works once; replaying it revokes every session of the account")
    void refreshIsSingleUseAndReuseRevokesEverything() throws Exception {
        TestUser user = createVerifiedUser("rotate");

        MvcResult first = refresh(user.refresh());
        assertThat(first.getResponse().getStatus()).isEqualTo(200);
        Cookie newAccess = accessCookie(first);
        Cookie newRefresh = refreshCookie(first);
        assertThat(me(newAccess)).isEqualTo(200);

        // The old refresh token again: someone copied it.
        assertThat(refresh(user.refresh()).getResponse().getStatus()).isEqualTo(400);
        // ... so the legitimate new tokens are revoked too.
        assertThat(refresh(newRefresh).getResponse().getStatus()).isEqualTo(400);
        assertThat(me(newAccess)).isEqualTo(401);
        assertThat(me(user.access())).isEqualTo(401);

        // Signing in again works.
        assertThat(me(accessCookie(secondSession(user)))).isEqualTo(200);
    }

    @Test
    @DisplayName("Logout revokes its refresh token, not just the browser's copy")
    void logoutRevokesTheRefreshToken() throws Exception {
        TestUser user = createVerifiedUser("logout");
        mockMvc.perform(post("/api/auth/logout").cookie(user.access(), user.refresh())).andExpect(status().isOk());
        assertThat(refresh(user.refresh()).getResponse().getStatus()).isEqualTo(400);
    }

    @Test
    @DisplayName("Changing the password ends the other sessions and keeps this one")
    void passwordChangeEndsOtherSessions() throws Exception {
        TestUser user = createVerifiedUser("pwchange");
        MvcResult other = secondSession(user);

        MvcResult changed = mockMvc.perform(put("/api/auth/password").cookie(user.access())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", PASSWORD, "newPassword", "N3w!Passw0rd-long"))))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(me(accessCookie(other))).isEqualTo(401);
        assertThat(refresh(refreshCookie(other)).getResponse().getStatus()).isEqualTo(400);
        assertThat(me(user.access())).isEqualTo(401);
        // The session that made the change got fresh cookies.
        assertThat(me(accessCookie(changed))).isEqualTo(200);
    }

    @Test
    @DisplayName("Resetting the password ends every session")
    void passwordResetEndsEverySession() throws Exception {
        TestUser user = createVerifiedUser("pwreset");
        mockMvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", user.email()))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", emailToken("RESET_PASSWORD", user.email()), "newPassword", "R3set!Passw0rd-long"))))
                .andExpect(status().isOk());

        assertThat(me(user.access())).isEqualTo(401);
        assertThat(refresh(user.refresh()).getResponse().getStatus()).isEqualTo(400);
    }

    @Test
    @DisplayName("Log out everywhere ends every session, this one included")
    void logoutEverywhereEndsEverySession() throws Exception {
        TestUser user = createVerifiedUser("everywhere");
        MvcResult other = secondSession(user);

        mockMvc.perform(post("/api/auth/logout-all").cookie(user.access())).andExpect(status().isOk());

        assertThat(me(user.access())).isEqualTo(401);
        assertThat(me(accessCookie(other))).isEqualTo(401);
        assertThat(refresh(refreshCookie(other)).getResponse().getStatus()).isEqualTo(400);
        mockMvc.perform(post("/api/auth/logout-all")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("SEC-24: API responses forbid framing and leak no referrer")
    void apiSendsSecurityHeaders() throws Exception {
        mockMvc.perform(get("/api/posts"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Security-Policy", org.hamcrest.Matchers.containsString("frame-ancestors 'none'")))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"));
    }
}
