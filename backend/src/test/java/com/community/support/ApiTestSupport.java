package com.community.support;

import com.community.AbstractIntegrationTest;
import com.community.email.RecordingEmailService;
import com.fasterxml.jackson.databind.ObjectMapper;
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
 * Fixtures for HTTP-level contract tests: registration, login, response
 * cookies and a verified user.
 *
 * <p>Every test creates its own users with unique names, so tests are
 * independent without truncating tables and can run in any order.
 */
public abstract class ApiTestSupport extends AbstractIntegrationTest {

    /** Satisfies the register/change/reset password policy. */
    protected static final String PASSWORD = "Str0ng!Passw0rd";

    @Autowired
    protected MockMvc mockMvc;

    /**
     * Builds request bodies and reads responses. The tests keep their own Jackson 2 mapper:
     * since Boot 4 (H-01f) the application's mapper is Jackson 3, and the tests only need
     * plain JSON trees, not the application's configuration.
     */
    protected final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    protected JdbcTemplate jdbcTemplate;

    @Autowired
    protected RecordingEmailService emailService;

    /** A registered user whose email is verified, plus the session cookies. */
    protected record TestUser(String id, String username, String email, Cookie access, Cookie refresh) {
    }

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
     * Sets the flag directly. The verification-link contract itself is covered
     * by {@code AuthFlowContractTest}; feature tests only need a writable user.
     */
    protected void markEmailVerified(String userId) {
        jdbcTemplate.update("UPDATE users SET email_verified = true WHERE id = ?",
                UUID.fromString(userId));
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

    protected TestUser createVerifiedUser(String prefix) throws Exception {
        String username = unique(prefix);
        String email = emailFor(username);
        MvcResult registered = register(username, email, PASSWORD);
        String id = userId(registered);
        markEmailVerified(id);
        return new TestUser(id, username, email, accessCookie(registered), refreshCookie(registered));
    }
}
