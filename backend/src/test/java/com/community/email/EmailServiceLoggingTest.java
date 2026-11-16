package com.community.email;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * H-03: a reset or verification link is a live credential. EmailService printed every
 * message body, link included, to stdout on every send; in production that put the
 * tokens in the container logs. Only the no-key development fallback may log it.
 */
@ExtendWith(OutputCaptureExtension.class)
class EmailServiceLoggingTest {

    private static final String TOKEN = "reset-token-0123456789abcdef";

    private EmailService service(String apiKey, HttpClient client) {
        EmailService service = new EmailService("https://vayam.test", client);
        ReflectionTestUtils.setField(service, "apiKey", apiKey);
        ReflectionTestUtils.setField(service, "fromEmail", "no-reply@vayam.test");
        return service;
    }

    @Test
    @SuppressWarnings("unchecked")
    void aSentMessageNeverWritesItsLinkToTheLog(CapturedOutput output) throws Exception {
        HttpClient client = mock(HttpClient.class);
        HttpResponse<String> accepted = mock(HttpResponse.class);
        when(accepted.statusCode()).thenReturn(201);
        when(client.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(accepted);

        boolean sent = service("brevo-key", client).sendPasswordResetEmail("ada@vayam.test", TOKEN).get();

        assertThat(sent).isTrue();
        assertThat(output.getAll()).doesNotContain(TOKEN);
    }

    @Test
    void withoutAKeyTheLinkIsLoggedForLocalDevelopment(CapturedOutput output) throws Exception {
        boolean sent = service("", mock(HttpClient.class)).sendVerificationEmail("ada@vayam.test", TOKEN).get();

        assertThat(sent).isFalse();
        assertThat(output.getAll()).contains("/verify-email?token=" + TOKEN);
    }
}
