package com.community.auth;

import com.community.user.UserRepository;
import io.jsonwebtoken.Claims;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Whether an access token still belongs to a live session (H-01d, SEC-19, AUTH-04).
 *
 * <p>Every session token carries {@code ver}, the user's {@code token_version} when it was
 * issued. Password change, password reset, "log out everywhere" and refresh-token reuse
 * bump the version, so every older token stops working at once, not 15 minutes later.
 * A token without {@code ver} (issued before V53) is not current either: users sign in
 * once more after the upgrade.
 */
@Component
public class SessionGuard {

    private final UserRepository userRepository;

    public SessionGuard(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public boolean isCurrent(Claims claims) {
        Integer version = claims.get("ver", Integer.class);
        if (version == null) {
            return false;
        }
        try {
            return userRepository.findTokenVersionById(UUID.fromString(claims.getSubject()))
                    .map(current -> current.equals(version))
                    .orElse(false);
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
