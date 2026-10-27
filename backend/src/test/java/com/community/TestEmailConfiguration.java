package com.community;

import com.community.email.RecordingEmailService;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * Replaces the Brevo-backed {@link com.community.email.EmailService} with a
 * recording double for every integration test, so no test depends on network
 * access or a real API key.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestEmailConfiguration {

    @Bean
    @Primary
    RecordingEmailService recordingEmailService() {
        return new RecordingEmailService("http://localhost:4200");
    }
}
