package com.community.auth;

import com.community.AbstractIntegrationTest;
import com.community.email.RecordingEmailService;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.exceptions.CodeGenerationException;
import dev.samstevens.totp.secret.DefaultSecretGenerator;
import jakarta.servlet.http.Cookie;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Arrays;
import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Helpers for the auth contract tests: real HTTP semantics through MockMvc, a
 * unique user per test, and the TOTP maths the authenticator app would do.
 */
abstract class AuthTestSupport extends AbstractIntegrationTest {

    /** Satisfies the register/change/reset password policy. */
    protected static final String PASSWORD = "Str0ng!Passw0rd";

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected JdbcTemplate jdbcTemplate;

    @Autowired
    protected RecordingEmailService emailService;

    protected static String unique(String prefix) {
        return prefix + UUID.randomUUID().toString().substring(0, 8);
    }

    protected static String emailFor(String username) {
        return username + "@example.test";
    }

    protected MvcResult register(String username) throws Exception {
        return register(username, emailFor(username), PASSWORD);
    }

    protected MvcResult register(String username, String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", username,
                                "email", email,
                                "password", password,
                                "acceptedTerms", true))))
                .andExpect(status().isOk())
                .andReturn();
    }

    protected MvcResult login(String username, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", username,
                                "password", password))))
                .andReturn();
    }

    protected String userId(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("userId").asText();
    }

    protected Cookie responseCookie(MvcResult result, String name) {
        Cookie[] cookies = result.getResponse().getCookies();
        return Arrays.stream(cookies == null ? new Cookie[0] : cookies)
                .filter(cookie -> cookie.getName().equals(name))
                .findFirst()
                .orElseThrow(() -> new AssertionError("No " + name + " cookie in the response"));
    }

    protected Cookie accessCookie(MvcResult result) {
        return new Cookie("access_token", responseCookie(result, "access_token").getValue());
    }

    protected Cookie refreshCookie(MvcResult result) {
        return new Cookie("refresh_token", responseCookie(result, "refresh_token").getValue());
    }

    /**
     * Waits briefly for the mail. {@code EmailService} sends asynchronously, so
     * the recording double may still be empty when the HTTP response arrives.
     */
    protected String emailToken(String type, String email) {
        long deadline = System.currentTimeMillis() + 5_000;
        while (System.currentTimeMillis() < deadline) {
            var token = emailService.findToken(type, email);
            if (token.isPresent()) {
                return token.get();
            }
            try {
                Thread.sleep(25);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            }
        }
        throw new AssertionError("No " + type + " email sent to " + email);
    }

    protected String newTotpSecret() {
        return new DefaultSecretGenerator().generate();
    }

    protected String totpCode(String secret) {
        try {
            long counter = System.currentTimeMillis() / 1000 / 30;
            return new DefaultCodeGenerator().generate(secret, counter);
        } catch (CodeGenerationException e) {
            throw new IllegalStateException(e);
        }
    }

    /** A code that is guaranteed to differ from the current valid code. */
    protected String wrongTotpCode(String secret) {
        String valid = totpCode(secret);
        int lastDigit = (valid.charAt(valid.length() - 1) - '0' + 1) % 10;
        return valid.substring(0, valid.length() - 1) + lastDigit;
    }

    protected void enableTwoFactor(Cookie accessCookie, String secret) throws Exception {
        mockMvc.perform(post("/api/auth/2fa/enable")
                        .cookie(accessCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "secret", secret,
                                "code", totpCode(secret)))))
                .andExpect(status().isOk());
    }
}
