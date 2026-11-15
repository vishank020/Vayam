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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The session boundary. A 2FA challenge must not be a session (AUTH-01), and a
 * stale or corrupt cookie must not take the public site down (AUTH-03).
 */
class AuthSecurityContractTest extends AuthTestSupport {

    @Test
    @DisplayName("GET /api/auth/me without credentials is 401")
    void meWithoutCredentialsIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET /api/auth/me accepts the access cookie")
    void meWithAccessCookieReturnsTheCurrentUser() throws Exception {
        String username = unique("me");
        MvcResult registered = register(username);

        mockMvc.perform(get("/api/auth/me").cookie(accessCookie(registered)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(username));
    }

    @Test
    @DisplayName("GET /api/auth/me accepts an Authorization Bearer token")
    void meWithBearerTokenReturnsTheCurrentUser() throws Exception {
        String username = unique("bearer");
        MvcResult registered = register(username);
        String token = responseCookie(registered, "access_token").getValue();

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(username));
    }

    @Test
    @DisplayName("A TEMP_2FA token cannot read the account")
    void tempTwoFactorTokenCannotReadMe() throws Exception {
        String username = unique("tempme");
        MvcResult registered = register(username);
        String secret = newTotpSecret();
        enableTwoFactor(accessCookie(registered), secret);

        String tempToken = tempToken(login(username, PASSWORD));

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + tempToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("A TEMP_2FA token cannot change the password")
    void tempTwoFactorTokenCannotChangePassword() throws Exception {
        String username = unique("temppw");
        MvcResult registered = register(username);
        String secret = newTotpSecret();
        enableTwoFactor(accessCookie(registered), secret);

        String tempToken = tempToken(login(username, PASSWORD));

        mockMvc.perform(put("/api/auth/password")
                        .header("Authorization", "Bearer " + tempToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", PASSWORD,
                                "newPassword", "Attacker!Passw0rd"))))
                .andExpect(status().isUnauthorized());

        // The password still works, so nothing was changed.
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", username, "password", PASSWORD))))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("A TEMP_2FA token cannot re-enroll the second factor")
    void tempTwoFactorTokenCannotEnableTwoFactor() throws Exception {
        String username = unique("temp2fa");
        MvcResult registered = register(username);
        String secret = newTotpSecret();
        enableTwoFactor(accessCookie(registered), secret);

        String tempToken = tempToken(login(username, PASSWORD));
        String attackerSecret = newTotpSecret();

        mockMvc.perform(post("/api/auth/2fa/enable")
                        .header("Authorization", "Bearer " + tempToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "secret", attackerSecret,
                                "code", totpCode(attackerSecret)))))
                .andExpect(status().isUnauthorized());

        // The original factor is still the enrolled one.
        mockMvc.perform(post("/api/auth/2fa/disable")
                        .cookie(accessCookie(registered))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "secret", "",
                                "code", totpCode(secret)))))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Enrolling 2FA twice is rejected instead of replacing the secret")
    void secondEnrollmentIsRejected() throws Exception {
        String username = unique("re2fa");
        MvcResult registered = register(username);
        String originalSecret = newTotpSecret();
        enableTwoFactor(accessCookie(registered), originalSecret);

        String replacementSecret = newTotpSecret();
        mockMvc.perform(post("/api/auth/2fa/enable")
                        .cookie(accessCookie(registered))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "secret", replacementSecret,
                                "code", totpCode(replacementSecret)))))
                .andExpect(status().isConflict());

        // Disabling with a code for the original secret proves it was not replaced.
        mockMvc.perform(post("/api/auth/2fa/disable")
                        .cookie(accessCookie(registered))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "secret", "",
                                "code", totpCode(originalSecret)))))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("A garbage access_token cookie does not break the public feed")
    void publicFeedIgnoresAGarbageAccessCookie() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/posts")
                        .cookie(new Cookie("access_token", "not-a-jwt")))
                .andExpect(status().isOk())
                .andExpect(cookie().maxAge("access_token", 0))
                .andReturn();

        assertThat(result.getResponse().getContentAsString()).contains("\"content\"");
    }

    @Test
    @DisplayName("A garbage Bearer token does not break the public feed")
    void publicFeedIgnoresAGarbageBearerToken() throws Exception {
        mockMvc.perform(get("/api/posts").header("Authorization", "Bearer not-a-jwt"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("H-01c (AUTH-06): no endpoint hands the access token to JavaScript")
    void accessTokenIsNeverReturnedToScripts() throws Exception {
        TestUser user = createVerifiedUser("notoken");
        MvcResult result = mockMvc.perform(get("/api/auth/token").cookie(user.access())).andReturn();
        assertThat(result.getResponse().getStatus()).isEqualTo(404);
        assertThat(result.getResponse().getContentAsString()).doesNotContain(user.access().getValue());
    }

    private String tempToken(MvcResult loginResult) throws Exception {
        return objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("tempToken").asText();
    }
}
