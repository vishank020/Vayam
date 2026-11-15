package com.community.auth;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory sliding-window limits for the auth endpoints (H-01d, SEC-20, AUTH-05).
 *
 * <p>Each named limit is {@code app.rate-limit.<name>.max} hits per
 * {@code app.rate-limit.<name>.window-seconds}, with the defaults below. State lives in
 * this process: with several backend instances each keeps its own count, which still caps
 * guessing at a small multiple. The per-username login-failure limit is the one that holds
 * even when a client varies its IP.
 */
@Component
public class RateLimiter {

    private static final Map<String, int[]> DEFAULTS = Map.of(
            // name -> {max, window seconds}
            "login", new int[]{20, 60},
            "login-failure", new int[]{10, 900},
            "two-factor", new int[]{10, 60},
            "register", new int[]{10, 3600},
            "forgot-password", new int[]{5, 900},
            "resend-verification", new int[]{5, 900},
            "refresh", new int[]{60, 60}
    );
    private static final int MAX_KEYS = 50_000;

    private final Environment environment;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    public RateLimiter(Environment environment) {
        this.environment = environment;
    }

    private int max(String name) {
        return environment.getProperty("app.rate-limit." + name + ".max", Integer.class, DEFAULTS.get(name)[0]);
    }

    private Duration window(String name) {
        return Duration.ofSeconds(environment.getProperty("app.rate-limit." + name + ".window-seconds",
                Integer.class, DEFAULTS.get(name)[1]));
    }

    /** Seconds until another hit is allowed, or 0 if the next one is within the limit. */
    public long retryAfter(String name, String key) {
        Deque<Long> deque = hits.get(name + "|" + key);
        if (deque == null) {
            return 0;
        }
        long now = System.currentTimeMillis();
        long windowMillis = window(name).toMillis();
        synchronized (deque) {
            prune(deque, now - windowMillis);
            if (deque.size() < max(name)) {
                return 0;
            }
            return Math.max(1, (deque.peekFirst() + windowMillis - now + 999) / 1000);
        }
    }

    public void record(String name, String key) {
        if (hits.size() > MAX_KEYS) {
            hits.clear();
        }
        Deque<Long> deque = hits.computeIfAbsent(name + "|" + key, k -> new ArrayDeque<>());
        long now = System.currentTimeMillis();
        synchronized (deque) {
            prune(deque, now - window(name).toMillis());
            deque.addLast(now);
        }
    }

    /** Records a hit and returns 0, or returns the wait in seconds without recording. */
    public long acquire(String name, String key) {
        long wait = retryAfter(name, key);
        if (wait == 0) {
            record(name, key);
        }
        return wait;
    }

    public void reset(String name, String key) {
        hits.remove(name + "|" + key);
    }

    private static void prune(Deque<Long> deque, long oldest) {
        while (!deque.isEmpty() && deque.peekFirst() < oldest) {
            deque.pollFirst();
        }
    }

    /** Thrown when a limit is reached; answered with 429 and Retry-After. */
    public static class LimitExceededException extends RuntimeException {
        private final long retryAfterSeconds;

        public LimitExceededException(long retryAfterSeconds) {
            super("Too many attempts. Try again in " + retryAfterSeconds + " seconds.");
            this.retryAfterSeconds = retryAfterSeconds;
        }

        public long getRetryAfterSeconds() {
            return retryAfterSeconds;
        }
    }
}
