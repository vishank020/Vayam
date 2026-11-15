package com.community.auth;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * H-01d (SEC-20, AUTH-05): password, code and reset guessing is limited. Small limits are
 * set here so the test can reach them; the rest of the suite runs with limits high enough
 * not to interfere. This class therefore gets its own application context.
 */
@TestPropertySource(properties = {
        "app.rate-limit.login.max=3",
        "app.rate-limit.login-failure.max=2",
        "app.rate-limit.forgot-password.max=2",
        "app.rate-limit.two-factor.max=2"
})
class RateLimitContractTest extends AuthTestSupport {

    private MockHttpServletRequestBuilder from(MockHttpServletRequestBuilder request, String ip) {
        return request.with(r -> {
            r.setRemoteAddr(ip);
            return r;
        });
    }

    private MvcResult loginFrom(String ip, String username, String password) throws Exception {
        return mockMvc.perform(from(post("/api/auth/login"), ip)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("username", username, "password", password))))
                .andReturn();
    }

    @Test
    @DisplayName("Login attempts are limited per address, with Retry-After")
    void loginIsLimitedPerAddress() throws Exception {
        for (int i = 0; i < 3; i++) {
            assertThat(loginFrom("10.0.0.1", unique("nobody"), "wrong").getResponse().getStatus()).isEqualTo(401);
        }
        MvcResult limited = loginFrom("10.0.0.1", unique("nobody"), "wrong");
        assertThat(limited.getResponse().getStatus()).isEqualTo(429);
        assertThat(Long.parseLong(limited.getResponse().getHeader("Retry-After"))).isPositive();

        // Another address is not affected.
        assertThat(loginFrom("10.0.0.2", unique("nobody"), "wrong").getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    @DisplayName("Failed logins are limited per username, whatever the address")
    void failedLoginsAreLimitedPerUsername() throws Exception {
        TestUser user = createVerifiedUser("guessed");
        assertThat(loginFrom("10.1.0.1", user.username(), "wrong-1").getResponse().getStatus()).isEqualTo(401);
        assertThat(loginFrom("10.1.0.2", user.username(), "wrong-2").getResponse().getStatus()).isEqualTo(401);

        // Even the right password waits now, so guessing cannot continue from new addresses.
        assertThat(loginFrom("10.1.0.3", user.username(), PASSWORD).getResponse().getStatus()).isEqualTo(429);
        // Other accounts are not affected.
        TestUser other = createVerifiedUser("unguessed");
        assertThat(loginFrom("10.1.0.4", other.username(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    @DisplayName("Reset requests and 2FA codes are limited per address")
    void resetAndTwoFactorAreLimited() throws Exception {
        for (int i = 0; i < 2; i++) {
            assertThat(mockMvc.perform(from(post("/api/auth/forgot-password"), "10.2.0.1")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("email", unique("x") + "@example.test"))))
                    .andReturn().getResponse().getStatus()).isEqualTo(200);
        }
        assertThat(mockMvc.perform(from(post("/api/auth/forgot-password"), "10.2.0.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "y@example.test"))))
                .andReturn().getResponse().getStatus()).isEqualTo(429);

        for (int i = 0; i < 2; i++) {
            mockMvc.perform(from(post("/api/auth/login/verify"), "10.3.0.1")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("tempToken", "x", "code", "000000"))));
        }
        assertThat(mockMvc.perform(from(post("/api/auth/login/verify"), "10.3.0.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("tempToken", "x", "code", "000000"))))
                .andReturn().getResponse().getStatus()).isEqualTo(429);
    }
}
