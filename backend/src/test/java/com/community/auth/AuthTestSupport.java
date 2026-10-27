package com.community.auth;

import com.community.support.ApiTestSupport;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.exceptions.CodeGenerationException;
import dev.samstevens.totp.secret.DefaultSecretGenerator;
import jakarta.servlet.http.Cookie;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Auth-specific helpers on top of {@link ApiTestSupport}: TOTP secrets, codes
 * and enrollment, so tests do what an authenticator app would do.
 */
abstract class AuthTestSupport extends ApiTestSupport {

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
