package com.community.auth;

import com.community.auth.dto.*;
import com.community.email.EmailService;
import com.community.email.EmailVerificationToken;
import com.community.email.EmailVerificationTokenRepository;
import com.community.user.User;
import com.community.user.UserProfile;
import com.community.user.UserProfileRepository;
import com.community.user.UserRepository;
import io.jsonwebtoken.Claims;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final EmailService emailService;
    private final EmailVerificationTokenRepository verificationTokenRepository;
    private final long verificationTokenExpiryHours;
    private final long passwordResetTokenExpiryHours;
    private final RefreshTokenRepository refreshTokenRepository;
    private final RateLimiter rateLimiter;

    public AuthService(UserRepository userRepository,
                       UserProfileRepository userProfileRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider,
                       EmailService emailService,
                       EmailVerificationTokenRepository verificationTokenRepository,
                       @Value("${app.mail.verification-token-expiry-hours:24}") long verificationTokenExpiryHours,
                       @Value("${app.mail.password-reset-token-expiry-hours:1}") long passwordResetTokenExpiryHours,
                       RefreshTokenRepository refreshTokenRepository,
                       RateLimiter rateLimiter) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.rateLimiter = rateLimiter;
        this.userRepository = userRepository;
        this.userProfileRepository = userProfileRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.emailService = emailService;
        this.verificationTokenRepository = verificationTokenRepository;
        this.verificationTokenExpiryHours = verificationTokenExpiryHours;
        this.passwordResetTokenExpiryHours = passwordResetTokenExpiryHours;
    }

    @Transactional
    public AuthTokens register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.username())) {
            throw new IllegalArgumentException("Username already taken");
        }

        String emailHash = sha256(request.email());
        if (userRepository.existsByEmailHash(emailHash)) {
            throw new IllegalArgumentException("Email already registered");
        }

        User user = new User();
        user.setUsername(request.username());
        user.setEmail(request.email());
        user.setEmailHash(emailHash);
        user.setEmailVerified(false);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole("USER");
        userRepository.save(user);

        // WHY: Creates a UserProfile on registration so display info
        // is separate from auth credentials from day one.
        UserProfile profile = new UserProfile();
        profile.setUser(user);
        profile.setDisplayName(request.displayName() != null ? request.displayName() : request.username());
        userProfileRepository.save(profile);

        sendVerificationEmail(user);

        return issueTokens(user);
    }

    @Transactional
    public LoginResult login(LoginRequest request) {
        // Failed attempts are limited per username too, so guessing one account's password
        // is slow even from many addresses (H-01d, SEC-20, AUTH-05).
        String failureKey = request.username() == null ? "" : request.username().toLowerCase();
        long wait = rateLimiter.retryAfter("login-failure", failureKey);
        if (wait > 0) {
            throw new RateLimiter.LimitExceededException(wait);
        }

        User user = userRepository.findByUsername(request.username()).orElse(null);
        if (user == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            rateLimiter.record("login-failure", failureKey);
            throw new BadCredentialsException("Invalid username or password");
        }
        rateLimiter.reset("login-failure", failureKey);

        if (user.isTotpEnabled()) {
            String tempToken = jwtTokenProvider.generateAccessToken(
                    user.getId().toString(), user.getUsername(), "TEMP_2FA");
            return new LoginResult(null, true, tempToken);
        }

        return new LoginResult(issueTokens(user), false, null);
    }

    /**
     * Changes the password and signs out every other session (AUTH-04). Returns fresh
     * tokens for the session that made the change, so it stays signed in.
     */
    @Transactional
    public AuthTokens changePassword(String userId, ChangePasswordRequest request) {
        User user = userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        revokeEverySession(user);
        return issueTokens(user);
    }

    @Transactional
    public void changeUsername(String userId, UpdateUsernameRequest request) {
        User user = userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect");
        }

        if (userRepository.existsByUsername(request.newUsername())) {
            throw new IllegalArgumentException("Username already taken");
        }

        user.setUsername(request.newUsername());
        userRepository.save(user);
    }

    @Transactional
    public void changeEmail(String userId, UpdateEmailRequest request) {
        User user = userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect");
        }

        String emailHash = sha256(request.newEmail());
        if (userRepository.existsByEmailHash(emailHash)) {
            throw new IllegalArgumentException("Email already registered");
        }

        // WHY: Invalidate old tokens so only the latest verification link works.
        verificationTokenRepository.deleteByUserId(user.getId());

        String token = generateToken();
        EmailVerificationToken vt = new EmailVerificationToken();
        vt.setUserId(user.getId());
        vt.setEmail(request.newEmail());
        vt.setToken(token);
        vt.setType("CHANGE_EMAIL");
        vt.setExpiresAt(Instant.now().plusSeconds(verificationTokenExpiryHours * 3600));
        verificationTokenRepository.save(vt);

        boolean sent = emailService.sendEmailChangeVerification(request.newEmail(), token).join();
        if (!sent) {
            throw new IllegalArgumentException("Failed to send verification email. Please check your email configuration.");
        }
    }

    @Transactional
    public void verifyEmail(String token) {
        EmailVerificationToken vt = verificationTokenRepository.findByToken(token)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired verification token"));

        if (vt.isUsed()) {
            throw new IllegalArgumentException("Verification token already used");
        }

        if (Instant.now().isAfter(vt.getExpiresAt())) {
            throw new IllegalArgumentException("Verification token has expired");
        }

        // WHY: Only verification links may verify an address. Accepting any
        // token lets a password-reset link silently mark an email verified
        // (AUTH-09).
        if (!"VERIFY_EMAIL".equals(vt.getType()) && !"CHANGE_EMAIL".equals(vt.getType())) {
            throw new IllegalArgumentException("Invalid token type");
        }

        vt.setUsed(true);
        verificationTokenRepository.save(vt);

        User user = userRepository.findById(vt.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if ("CHANGE_EMAIL".equals(vt.getType())) {
            String newEmailHash = sha256(vt.getEmail());
            user.setEmail(vt.getEmail());
            user.setEmailHash(newEmailHash);
        }

        user.setEmailVerified(true);
        userRepository.save(user);
    }

    @Transactional
    public void forgotPassword(String email) {
        User user = userRepository.findByEmail(email);
        if (user == null) {
            // WHY: Always return success to prevent email enumeration.
            return;
        }

        verificationTokenRepository.deleteByUserId(user.getId());

        String token = generateToken();
        EmailVerificationToken vt = new EmailVerificationToken();
        vt.setUserId(user.getId());
        vt.setEmail(user.getEmail());
        vt.setToken(token);
        vt.setType("RESET_PASSWORD");
        vt.setExpiresAt(Instant.now().plusSeconds(passwordResetTokenExpiryHours * 3600));
        verificationTokenRepository.save(vt);

        boolean sent = emailService.sendPasswordResetEmail(user.getEmail(), token).join();
        if (!sent) {
            throw new IllegalArgumentException("Failed to send password reset email. Please check your email configuration.");
        }
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        EmailVerificationToken vt = verificationTokenRepository.findByToken(request.token())
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired reset token"));

        if (vt.isUsed()) {
            throw new IllegalArgumentException("Reset token already used");
        }

        if (Instant.now().isAfter(vt.getExpiresAt())) {
            throw new IllegalArgumentException("Reset token has expired");
        }

        if (!"RESET_PASSWORD".equals(vt.getType())) {
            throw new IllegalArgumentException("Invalid token type");
        }

        vt.setUsed(true);
        verificationTokenRepository.save(vt);

        User user = userRepository.findById(vt.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        // Whoever had the old password is signed out everywhere (AUTH-04).
        revokeEverySession(user);
    }

    /**
     * Exchanges a refresh token for new tokens, once (H-01d, SEC-19). The old token's row is
     * revoked; if a revoked token comes back, it was copied, so every session of the account
     * is revoked. The revocation must survive the 400, hence {@code noRollbackFor}.
     */
    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public AuthTokens refresh(String refreshToken) {
        Claims claims;
        try {
            claims = jwtTokenProvider.validateRefreshToken(refreshToken);
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid refresh token");
        }
        RefreshToken row = rowOf(claims);
        User user = userRepository.findById(UUID.fromString(claims.getSubject()))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (row == null || !row.getUserId().equals(user.getId())) {
            throw new IllegalArgumentException("Invalid refresh token");
        }
        // A token from an older generation was already revoked (password change, reset,
        // log out everywhere): it is simply dead, not evidence of copying.
        Integer version = claims.get("ver", Integer.class);
        if (version == null || version != user.getTokenVersion() || row.getExpiresAt().isBefore(Instant.now())) {
            throw new IllegalArgumentException("Invalid refresh token");
        }
        // A current-generation token that was already used (or logged out) is being replayed.
        if (row.getRevokedAt() != null) {
            revokeEverySession(user);
            throw new IllegalArgumentException("Invalid refresh token");
        }
        row.setRevokedAt(Instant.now());
        refreshTokenRepository.save(row);
        return issueTokens(user);
    }

    /** Signs out this session: its refresh token can no longer be used (AUTH-04). */
    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken == null) {
            return;
        }
        try {
            RefreshToken row = rowOf(jwtTokenProvider.validateRefreshToken(refreshToken));
            if (row != null && row.getRevokedAt() == null) {
                row.setRevokedAt(Instant.now());
                refreshTokenRepository.save(row);
            }
        } catch (Exception e) {
            // An unreadable or expired token has nothing left to revoke.
        }
    }

    /** "Log out everywhere": every access and refresh token of the account stops working. */
    @Transactional
    public void logoutEverywhere(String userId) {
        User user = userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        revokeEverySession(user);
    }

    private RefreshToken rowOf(Claims claims) {
        if (claims.getId() == null) {
            return null;
        }
        try {
            return refreshTokenRepository.findById(UUID.fromString(claims.getId())).orElse(null);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private void revokeEverySession(User user) {
        user.setTokenVersion(user.getTokenVersion() + 1);
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(user.getId(), Instant.now());
    }

    /** A new session: an access token and a stored, single-use refresh token, both versioned. */
    @Transactional
    public AuthTokens issueTokens(User user) {
        UUID jti = UUID.randomUUID();
        refreshTokenRepository.save(new RefreshToken(jti, user.getId(),
                Instant.now().plusMillis(jwtTokenProvider.getRefreshTokenExpirationMillis())));
        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getId().toString(), user.getUsername(), user.getRole(), user.getTokenVersion());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId().toString(), jti, user.getTokenVersion());

        return new AuthTokens(accessToken, refreshToken,
                user.getId().toString(), user.getUsername(), user.getRole());
    }

    @Transactional
    public void resendVerification(String userId) {
        User user = userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (user.isEmailVerified()) {
            // WHY: A 500 for a normal client state is wrong; the request is
            // invalid, not the server (AUTH-15).
            throw new IllegalArgumentException("Email is already verified");
        }
        sendVerificationEmail(user);
    }

    private void sendVerificationEmail(User user) {
        verificationTokenRepository.deleteByUserId(user.getId());

        String token = generateToken();
        EmailVerificationToken vt = new EmailVerificationToken();
        vt.setUserId(user.getId());
        vt.setEmail(user.getEmail());
        vt.setToken(token);
        vt.setType("VERIFY_EMAIL");
        vt.setExpiresAt(Instant.now().plusSeconds(verificationTokenExpiryHours * 3600));
        verificationTokenRepository.save(vt);

        boolean sent = emailService.sendVerificationEmail(user.getEmail(), token).join();
        if (!sent) {
            throw new IllegalArgumentException("Failed to send verification email. Please check your email configuration.");
        }
    }

    private String generateToken() {
        return UUID.randomUUID().toString().replace("-", "")
                + UUID.randomUUID().toString().replace("-", "");
    }

    private String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                hexString.append(String.format("%02x", b));
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 not available", e);
        }
    }
}
