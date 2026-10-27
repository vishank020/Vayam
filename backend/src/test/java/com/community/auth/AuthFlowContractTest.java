package com.community.auth;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Registration, login, refresh, logout and the email/password lifecycle. Status,
 * body shape and cookie attributes are all part of the contract.
 */
class AuthFlowContractTest extends AuthTestSupport {

    @Test
    @DisplayName("Register returns identity plus HttpOnly cookies, never tokens in the body")
    void registerSetsHttpOnlyCookiesAndReturnsIdentity() throws Exception {
        String username = unique("reg");
        MvcResult result = register(username);

        var body = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(body.get("userId").asText()).isNotBlank();
        assertThat(body.get("username").asText()).isEqualTo(username);
        assertThat(body.get("role").asText()).isEqualTo("USER");
        assertThat(body.has("accessToken")).isFalse();
        assertThat(body.has("refreshToken")).isFalse();
        assertThat(body.has("tempToken")).isFalse();

        Cookie access = responseCookie(result, "access_token");
        assertThat(access.isHttpOnly()).isTrue();
        assertThat(access.getPath()).isEqualTo("/");
        assertThat(access.getMaxAge()).isEqualTo(900);

        Cookie refresh = responseCookie(result, "refresh_token");
        assertThat(refresh.isHttpOnly()).isTrue();
        assertThat(refresh.getPath()).isEqualTo("/api/auth");
        assertThat(refresh.getMaxAge()).isEqualTo(604800);
    }

    @Test
    @DisplayName("Register rejects a duplicate username")
    void registerRejectsDuplicateUsername() throws Exception {
        String username = unique("dup");
        register(username);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", username,
                                "email", emailFor(unique("other")),
                                "password", PASSWORD,
                                "acceptedTerms", true))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Username already taken"));
    }

    @Test
    @DisplayName("Register rejects a weak password with a field error")
    void registerRejectsWeakPassword() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", unique("weak"),
                                "email", emailFor(unique("weak")),
                                "password", "weakpassword",
                                "acceptedTerms", true))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.password").exists());
    }

    @Test
    @DisplayName("Register requires the terms checkbox")
    void registerRequiresTermsAcceptance() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", unique("terms"),
                                "email", emailFor(unique("terms")),
                                "password", PASSWORD))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.acceptedTerms").exists());
    }

    @Test
    @DisplayName("Login with a wrong password is 401 with a generic message")
    void loginRejectsAWrongPassword() throws Exception {
        String username = unique("badpw");
        register(username);

        MvcResult result = login(username, "Wr0ng!Passw0rd");
        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertThat(objectMapper.readTree(result.getResponse().getContentAsString())
                .get("message").asText()).isEqualTo("Invalid username or password");
    }

    @Test
    @DisplayName("Login with an unknown username is 401 with the same message")
    void loginRejectsAnUnknownUsername() throws Exception {
        MvcResult result = login(unique("ghost"), PASSWORD);

        assertThat(result.getResponse().getStatus()).isEqualTo(401);
        assertThat(objectMapper.readTree(result.getResponse().getContentAsString())
                .get("message").asText()).isEqualTo("Invalid username or password");
    }

    @Test
    @DisplayName("Login sets both cookies")
    void loginSetsCookies() throws Exception {
        String username = unique("login");
        register(username);

        MvcResult result = login(username, PASSWORD);

        assertThat(result.getResponse().getStatus()).isEqualTo(200);
        assertThat(responseCookie(result, "access_token").getMaxAge()).isEqualTo(900);
        assertThat(responseCookie(result, "refresh_token").getMaxAge()).isEqualTo(604800);
    }

    @Test
    @DisplayName("Refresh exchanges the refresh cookie for a new access cookie")
    void refreshRotatesTheAccessCookie() throws Exception {
        String username = unique("refresh");
        MvcResult registered = register(username);

        MvcResult refreshed = mockMvc.perform(post("/api/auth/refresh")
                        .cookie(refreshCookie(registered)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(username))
                .andReturn();

        assertThat(responseCookie(refreshed, "access_token").getValue()).isNotBlank();
        assertThat(responseCookie(refreshed, "access_token").getMaxAge()).isEqualTo(900);
    }

    @Test
    @DisplayName("Refresh without a token is a 400")
    void refreshWithoutATokenIsRejected() throws Exception {
        mockMvc.perform(post("/api/auth/refresh"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Logout expires both cookies")
    void logoutExpiresBothCookies() throws Exception {
        String username = unique("logout");
        MvcResult registered = register(username);

        MvcResult loggedOut = mockMvc.perform(post("/api/auth/logout")
                        .cookie(accessCookie(registered)))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(responseCookie(loggedOut, "access_token").getMaxAge()).isZero();
        assertThat(responseCookie(loggedOut, "refresh_token").getMaxAge()).isZero();
    }

    @Test
    @DisplayName("The verification link verifies the email once")
    void verificationLinkWorksOnce() throws Exception {
        String username = unique("verify");
        String email = emailFor(username);
        MvcResult registered = register(username);

        String token = emailToken("VERIFY_EMAIL", email);
        mockMvc.perform(get("/api/auth/verify-email").param("token", token))
                .andExpect(status().isOk());

        Boolean verified = jdbcTemplate.queryForObject(
                "SELECT email_verified FROM users WHERE id = ?",
                Boolean.class, UUID.fromString(userId(registered)));
        assertThat(verified).isTrue();

        mockMvc.perform(get("/api/auth/verify-email").param("token", token))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("A password-reset token cannot verify an email")
    void resetTokenCannotVerifyEmail() throws Exception {
        String username = unique("resettoken");
        String email = emailFor(username);
        MvcResult registered = register(username);

        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk());

        String resetToken = emailToken("RESET_PASSWORD", email);
        mockMvc.perform(get("/api/auth/verify-email").param("token", resetToken))
                .andExpect(status().isBadRequest());

        Boolean verified = jdbcTemplate.queryForObject(
                "SELECT email_verified FROM users WHERE id = ?",
                Boolean.class, UUID.fromString(userId(registered)));
        assertThat(verified).isFalse();
    }

    @Test
    @DisplayName("Resending verification for an already-verified address is a 400, not a 500")
    void resendVerificationWhenVerifiedIsRejected() throws Exception {
        String username = unique("resend");
        String email = emailFor(username);
        MvcResult registered = register(username);

        mockMvc.perform(get("/api/auth/verify-email")
                        .param("token", emailToken("VERIFY_EMAIL", email)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/resend-verification")
                        .cookie(accessCookie(registered)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Changing the email requires the current password")
    void changeEmailRequiresTheCurrentPassword() throws Exception {
        String username = unique("emailpw");
        MvcResult registered = register(username);

        mockMvc.perform(put("/api/auth/email")
                        .cookie(accessCookie(registered))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "Wr0ng!Passw0rd",
                                "newEmail", "changed-" + username + "@example.test"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Forgot-password is 200 for an unknown address")
    void forgotPasswordDoesNotRevealUnknownAddresses() throws Exception {
        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "nobody-" + UUID.randomUUID() + "@example.test"))))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Reset changes the password, and the token cannot be reused")
    void resetPasswordChangesThePasswordOnce() throws Exception {
        String username = unique("reset");
        String email = emailFor(username);
        register(username);

        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk());

        String token = emailToken("RESET_PASSWORD", email);
        String newPassword = "An0ther!Passw0rd";

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", token,
                                "newPassword", newPassword))))
                .andExpect(status().isOk());

        assertThat(login(username, PASSWORD).getResponse().getStatus()).isEqualTo(401);
        assertThat(login(username, newPassword).getResponse().getStatus()).isEqualTo(200);

        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", token,
                                "newPassword", "Y3t!AnotherPassw0rd"))))
                .andExpect(status().isBadRequest());
    }
}
