package com.community.email;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Test double for {@link EmailService}.
 *
 * <p>Records the token instead of calling Brevo and always reports success, so
 * the auth flows can run offline and a test can click the link the user would
 * have received. The real service logs the full email body (AUTH-07); the test
 * double does not.
 */
public class RecordingEmailService extends EmailService {

    public record SentEmail(String to, String token, String type) {
    }

    private final List<SentEmail> sent = new CopyOnWriteArrayList<>();

    public RecordingEmailService(String appUrl) {
        super(appUrl);
    }

    @Override
    public CompletableFuture<Boolean> sendVerificationEmail(String to, String token) {
        return record(to, token, "VERIFY_EMAIL");
    }

    @Override
    public CompletableFuture<Boolean> sendEmailChangeVerification(String to, String token) {
        return record(to, token, "CHANGE_EMAIL");
    }

    @Override
    public CompletableFuture<Boolean> sendPasswordResetEmail(String to, String token) {
        return record(to, token, "RESET_PASSWORD");
    }

    /** Latest token of {@code type} sent to {@code to}, or empty if none was sent. */
    public Optional<String> findToken(String type, String to) {
        return sent.stream()
                .filter(email -> email.type().equals(type) && email.to().equals(to))
                .reduce((first, second) -> second)
                .map(SentEmail::token);
    }

    private CompletableFuture<Boolean> record(String to, String token, String type) {
        sent.add(new SentEmail(to, token, type));
        return CompletableFuture.completedFuture(true);
    }
}
