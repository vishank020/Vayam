package com.community.user;

import com.community.auth.AuthPrincipal;
import com.community.follow.FollowService;
import com.community.post.PostRepository;
import com.community.comment.CommentRepository;
import com.community.user.dto.*;
import com.community.mute.MuteService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final FollowService followService;
    private final PostRepository postRepository;
    private final CommentRepository commentRepository;
    private final MuteService muteService;
    private final PasswordEncoder passwordEncoder;
    private final JdbcTemplate jdbcTemplate;

    public UserService(UserRepository userRepository, UserProfileRepository userProfileRepository,
                       FollowService followService, PostRepository postRepository, CommentRepository commentRepository,
                       MuteService muteService, PasswordEncoder passwordEncoder, JdbcTemplate jdbcTemplate) {
        this.userRepository = userRepository;
        this.userProfileRepository = userProfileRepository;
        this.followService = followService;
        this.postRepository = postRepository;
        this.commentRepository = commentRepository;
        this.muteService = muteService;
        this.passwordEncoder = passwordEncoder;
        this.jdbcTemplate = jdbcTemplate;
    }

    public UserResponse getProfile(AuthPrincipal principal) {
        User user = findUserById(principal.userId());
        return toResponse(user, principal);
    }

    public UserResponse getProfileById(UUID userId, AuthPrincipal principal) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return toResponse(user, principal);
    }



    public UserResponse updateProfile(AuthPrincipal principal, UpdateProfileRequest request) {
        User user = findUserById(principal.userId());
        UserProfile profile = userProfileRepository.findByUserId(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Profile not found for user: " + user.getId()));

        if (request.displayName() != null) {
            profile.setDisplayName(request.displayName());
        }
        if (request.bio() != null) {
            profile.setBio(request.bio());
        }
        // Only our own uploads, so a profile cannot load a third-party tracker (SEC-13).
        com.community.storage.StoredMedia.requireStoredOrEmpty(request.avatarUrl(), "Avatar");
        com.community.storage.StoredMedia.requireStoredOrEmpty(request.coverUrl(), "Cover image");
        if (request.avatarUrl() != null) {
            profile.setAvatarUrl(request.avatarUrl());
        }
        if (request.coverUrl() != null) {
            profile.setCoverUrl(request.coverUrl());
        }
        if (request.website() != null) {
            profile.setWebsite(request.website());
        }
        if (request.location() != null) {
            profile.setLocation(request.location());
        }

        userProfileRepository.save(profile);
        return toResponse(user, principal);
    }

    public UserResponse removeAvatar(AuthPrincipal principal) {
        User user = findUserById(principal.userId());
        UserProfile profile = userProfileRepository.findByUserId(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Profile not found for user: " + user.getId()));

        profile.setAvatarUrl(null);
        userProfileRepository.save(profile);
        return toResponse(user, principal);
    }

    /**
     * Permanently deletes the caller's account.
     *
     * <p>The schema cascades most owned rows from {@code users}, but seven
     * foreign keys were created without {@code ON DELETE CASCADE}: communities
     * owned by the user, questions and answers authored by the user, community
     * invites, invite links, bans issued by the user and moderation-log entries
     * they acted on. Those are removed explicitly so the final
     * {@code DELETE FROM users} cannot be blocked. Direct messages are deleted
     * for both sides; shared posts, comments and Q&amp;A authored by the user go
     * with the account (Q-F04, hard delete, no grace period).
     */
    @Transactional
    public void deleteAccount(String userId, String password) {
        User user = findUserById(userId);
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect");
        }

        UUID id = user.getId();

        // DMs are private to the pair, so the whole conversation goes when one
        // participant leaves; leaving a half-conversation behind would break
        // the other side's participant lookup.
        jdbcTemplate.update(
                "DELETE FROM conversations WHERE id IN " +
                        "(SELECT conversation_id FROM conversation_participants WHERE user_id = ?)",
                id);

        jdbcTemplate.update("DELETE FROM communities WHERE owner_id = ?", id);
        jdbcTemplate.update("DELETE FROM questions WHERE author_id = ?", id);
        jdbcTemplate.update("DELETE FROM answers WHERE author_id = ?", id);
        jdbcTemplate.update("DELETE FROM community_invites WHERE inviter_id = ? OR invitee_id = ?", id, id);
        jdbcTemplate.update("DELETE FROM community_invite_links WHERE created_by = ?", id);
        jdbcTemplate.update("DELETE FROM community_bans WHERE banned_by = ?", id);
        jdbcTemplate.update("DELETE FROM moderation_log WHERE actor_id = ?", id);

        userRepository.deleteById(id);
    }

    public void updatePublicKey(AuthPrincipal principal, String publicKey) {
        User user = findUserById(principal.userId());
        UserProfile profile = userProfileRepository.findByUserId(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Profile not found for user: " + user.getId()));
        profile.setPublicKey(publicKey);
        userProfileRepository.save(profile);
    }

    public String getPublicKey(UUID userId) {
        UserProfile profile = userProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Profile not found for user: " + userId));
        return profile.getPublicKey();
    }

    public UserResponse getProfileByUsername(String username, AuthPrincipal principal) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        UserProfile profile = userProfileRepository.findByUserId(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Profile not found for user: " + user.getId()));

        var counts = followService.getCounts(user.getId());
        Boolean isFollowing = null;
        Boolean isMuted = null;

        if (principal != null) {
            isFollowing = followService.isFollowing(UUID.fromString(principal.userId()), user.getId());
            isMuted = muteService.isMuted(UUID.fromString(principal.userId()), user.getId());
        }

        // The public profile page (H-01a, SEC-06): anonymous and unpublished items are not
        // counted, except on the viewer's own profile.
        boolean own = principal != null && principal.userId().equals(user.getId().toString());
        long postCount = own ? postRepository.countByUserId(user.getId()) : postRepository.countPublicByUserId(user.getId());
        long commentCount = own ? commentRepository.countByUserId(user.getId()) : commentRepository.countPublicByUserId(user.getId());

        return new UserResponse(
                user.getId(),
                user.getUsername(),
                profile.getDisplayName(),
                profile.getBio(),
                profile.getAvatarUrl(),
                profile.getCoverUrl(),
                profile.getWebsite(),
                profile.getLocation(),
                profile.getPublicKey(),
                user.getRole(),
                user.getCreatedAt(),
                counts.followersCount(),
                counts.followingCount(),
                postCount,
                commentCount,
                isFollowing,
                own && user.isTotpEnabled(),
                false, // You can't mute yourself
                null,
                false
        );
    }

    private User findUserById(String userId) {
        return userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
    }

    private UserResponse toResponse(User user, AuthPrincipal principal) {
        UserProfile profile = userProfileRepository.findByUserId(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Profile not found for user: " + user.getId()));

        UUID currentUserId = principal != null ? UUID.fromString(principal.userId()) : null;
        var counts = followService.getCounts(user.getId());
        long followerCount = counts.followersCount();
        long followingCount = counts.followingCount();
        boolean isFollowing = currentUserId != null && followService.isFollowing(currentUserId, user.getId());
        Boolean isMuted = currentUserId != null ? muteService.isMuted(currentUserId, user.getId()) : null;

        // Public counts leave out anonymous and unpublished items (H-01a, SEC-06); the
        // owner viewing their own profile still gets every item counted.
        boolean own = currentUserId != null && currentUserId.equals(user.getId());
        long postCount = own ? postRepository.countByUserId(user.getId()) : postRepository.countPublicByUserId(user.getId());
        long commentCount = own ? commentRepository.countByUserId(user.getId()) : commentRepository.countPublicByUserId(user.getId());

        return new UserResponse(
                user.getId(),
                user.getUsername(),
                profile.getDisplayName(),
                profile.getBio(),
                profile.getAvatarUrl(),
                profile.getCoverUrl(),
                profile.getWebsite(),
                profile.getLocation(),
                profile.getPublicKey(),
                user.getRole(),
                user.getCreatedAt(),
                followerCount,
                followingCount,
                postCount,
                commentCount,
                isFollowing,
                own && user.isTotpEnabled(),
                isMuted,
                // An email address is for its owner only (H-01b, SEC-10).
                own ? user.getEmail() : null,
                user.isEmailVerified()
        );
    }

    public java.util.List<UserSummary> searchUsers(String query) {
        if (query == null || query.trim().isEmpty()) {
            return java.util.Collections.emptyList();
        }
        return userRepository.findByUsernameContainingIgnoreCase(query).stream()
                .limit(5)
                .map(u -> {
                    UserProfile profile = userProfileRepository.findByUserId(u.getId()).orElse(null);
                    return new UserSummary(
                            u.getId(),
                            u.getUsername(),
                            profile != null ? profile.getDisplayName() : null,
                            profile != null ? profile.getAvatarUrl() : null
                    );
                })
                .toList();
    }
}
