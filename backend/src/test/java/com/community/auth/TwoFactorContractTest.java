package com.community.auth;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * TOTP enrollment and the two-step login. The challenge is a separate step: no
 * cookies until the code is verified.
 */class TwoFactorContractTest extends AuthTestSupport {

    @Test
    @DisplayName("Enrollment with a wrong code is rejected and leaves 2FA off")
    void enrollmentRequiresAValidCode() throws Exception {
        String username = unique("badenroll");
        MvcResult registered = register(username);
        String secret = newTotpSecret();

        mockMvc.perform(post("/api/auth/2fa/enable")
                        .cookie(accessCookie(registered))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "secret", secret,
                                "code", wrongTotpCode(secret)))))
                .andExpect(status().isBadRequest());

        MvcResult login = login(username, PASSWORD);
        assertThat(objectMapper.readTree(login.getResponse().getContentAsString())
                .get("requires2fa").asBoolean()).isFalse();
    }

    @Test
    @DisplayName("Login with 2FA enabled returns a challenge, not a session")
    void enabledLoginReturnsAChallengeWithoutCookies() throws Exception {
        String username = unique("challenge");
        MvcResult registered = register(username);
        String secret = newTotpSecret();
        enableTwoFactor(accessCookie(registered), secret);

        MvcResult login = login(username, PASSWORD);

        assertThat(login.getResponse().getStatus()).isEqualTo(200);
        var body = objectMapper.readTree(login.getResponse().getContentAsString());
        assertThat(body.get("requires2fa").asBoolean()).isTrue();
        assertThat(body.get("tempToken").asText()).isNotBlank();
        assertThat(login.getResponse().getCookies()).isEmpty();
    }

    @Test
    @DisplayName("Verify rejects a wrong code without setting cookies")
    void verifyRejectsAWrongCode() throws Exception {
        String username = unique("badcode");
        MvcResult registered = register(username);
        String secret = newTotpSecret();
        enableTwoFactor(accessCookie(registered), secret);
        String tempToken = tempToken(login(username, PASSWORD));

        MvcResult verified = mockMvc.perform(post("/api/auth/login/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tempToken", tempToken,
                                "code", wrongTotpCode(secret)))))
                .andExpect(status().isUnauthorized())
                .andReturn();

        assertThat(verified.getResponse().getCookies()).isEmpty();
    }

    @Test
    @DisplayName("Verify with the current code completes the session")
    void verifyCompletesTheSession() throws Exception {
        String username = unique("goodcode");
        MvcResult registered = register(username);
        String secret = newTotpSecret();
        enableTwoFactor(accessCookie(registered), secret);
        String tempToken = tempToken(login(username, PASSWORD));

        MvcResult verified = mockMvc.perform(post("/api/auth/login/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tempToken", tempToken,
                                "code", totpCode(secret)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(username))
                .andReturn();

        mockMvc.perform(get("/api/auth/me").cookie(accessCookie(verified)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(username));
    }

    @Test
    @DisplayName("A normal access token is not accepted as a challenge")
    void accessTokenCannotBeUsedAsATempToken() throws Exception {
        String username = unique("notemp");
        MvcResult registered = register(username);
        String accessToken = responseCookie(registered, "access_token").getValue();

        mockMvc.perform(post("/api/auth/login/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tempToken", accessToken,
                                "code", "123456"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Disabling 2FA restores password-only login")
    void disablingRestoresPasswordOnlyLogin() throws Exception {
        String username = unique("disable");
        MvcResult registered = register(username);
        String secret = newTotpSecret();
        enableTwoFactor(accessCookie(registered), secret);

        mockMvc.perform(post("/api/auth/2fa/disable")
                        .cookie(accessCookie(registered))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "secret", "",
                                "code", totpCode(secret)))))
                .andExpect(status().isOk());

        MvcResult login = login(username, PASSWORD);
        assertThat(objectMapper.readTree(login.getResponse().getContentAsString())
                .get("requires2fa").asBoolean()).isFalse();
        assertThat(responseCookie(login, "access_token").getValue()).isNotBlank();
    }

    private String tempToken(MvcResult loginResult) throws Exception {
        return objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("tempToken").asText();
    }
}
