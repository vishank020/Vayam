package com.community.comment;

import com.community.auth.AuthPrincipal;
import com.community.comment.dto.CommentResponse;
import com.community.comment.dto.CreateCommentRequest;
import com.community.comment.vote.CommentVote;
import com.community.comment.vote.CommentVoteRepository;
import com.community.notification.NotificationService;
import com.community.notification.NotificationType;
import com.community.post.Post;
import com.community.post.PostRepository;
import com.community.user.User;
import com.community.user.UserProfile;
import com.community.user.UserProfileRepository;
import com.community.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CommentService {

    private final CommentRepository commentRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final NotificationService notificationService;
    private final CommentVoteRepository commentVoteRepository;
    private final com.community.post.PostAccess postAccess;

    @Transactional
    public CommentResponse createComment(AuthPrincipal principal, UUID postId, CreateCommentRequest request) {
        if (principal == null) {
            throw new IllegalArgumentException("Authentication required to comment");
        }

        // Only on a post the commenter can see, and not while banned there (SEC-08, SEC-14).
        Post post = postAccess.requireCanParticipate(postId, principal);

        User author = userRepository.findById(UUID.fromString(principal.userId()))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (!author.isEmailVerified()) {
            throw new IllegalArgumentException("Email address is not verified. Please verify your email to perform this action.");
        }

        Comment comment = new Comment();
        comment.setPostId(postId);
        comment.setUserId(author.getId());
        comment.setContent(request.content());
        // Every comment on an anonymous post is anonymous, the post author's own included:
        // a signed reply from the author would name the author of the post (H-01a, SEC-02).
        comment.setAnonymous(post.isAnonymous());

        if (request.parentId() != null) {
            Comment parent = commentRepository.findById(request.parentId())
                    .orElseThrow(() -> new IllegalArgumentException("Parent comment not found"));
            if (!parent.getPostId().equals(postId)) {
                throw new IllegalArgumentException("Parent comment does not belong to this post");
            }
            comment.setParentId(request.parentId());
        }

        commentRepository.save(comment);

        // An anonymous comment notifies without an actor or a name (SEC-03). The recipient's
        // block and mute lists are not applied to it either: a notification that went missing
        // would tell the recipient the commenter is someone they blocked or muted.
        boolean anonymous = comment.isAnonymous();
        UUID actorId = anonymous ? null : author.getId();
        String actorName = anonymous ? "Someone" : author.getUsername();

        if (!post.getUserId().equals(author.getId())) {
            notificationService.createNotification(
                    post.getUserId(),
                    NotificationType.COMMENT,
                    postId,
                    "post",
                    actorId,
                    actorName + " commented on your post"
            );
        }

        if (request.parentId() != null) {
            Comment parent = commentRepository.findById(request.parentId()).orElse(null);
            if (parent != null && !parent.getUserId().equals(author.getId())
                    && !parent.getUserId().equals(post.getUserId())) {
                notificationService.createNotification(
                        parent.getUserId(),
                        NotificationType.COMMENT,
                        comment.getId(),
                        "comment",
                        actorId,
                        actorName + " replied to your comment"
                );
            }
        }

        java.util.regex.Pattern pattern = java.util.regex.Pattern.compile("@([a-zA-Z0-9_]+)");
        java.util.regex.Matcher matcher = pattern.matcher(request.content());
        while (matcher.find()) {
            String mentionedUsername = matcher.group(1);
            try {
                userRepository.findByUsername(mentionedUsername).ifPresent(mentionedUser -> {
                    if (!mentionedUser.getId().equals(author.getId())) {
                        notificationService.createNotification(
                                mentionedUser.getId(),
                                NotificationType.MENTION,
                                comment.getId(),
                                "comment",
                                actorId,
                                actorName + " mentioned you in a comment"
                        );
                    }
                });
            } catch (Exception e) {
                // ignore
            }
        }

        return toResponse(comment, true, principal);
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> getComments(UUID postId, AuthPrincipal principal) {
        postAccess.requireViewable(postId, principal);

        // One query for the thread, then one per lookup for all of it (H-02).
        List<Comment> thread = commentRepository.findByPostIdOrderByCreatedAtAsc(postId);
        Lookups lookups = lookups(thread, principal);
        Map<UUID, List<Comment>> repliesByParent = thread.stream()
                .filter(c -> c.getParentId() != null)
                .collect(Collectors.groupingBy(Comment::getParentId, LinkedHashMap::new, Collectors.toList()));

        // Only the commenter sees who wrote an anonymous comment, not the post author
        // (owner decision 2026-11-15, SEC-07).
        return thread.stream().filter(c -> c.getParentId() == null).map(root -> {
            List<CommentResponse> replyResponses = repliesByParent.getOrDefault(root.getId(), List.of()).stream()
                    .map(reply -> toResponse(reply, isCommenter(reply, principal), principal, List.of(), lookups))
                    .toList();
            return toResponse(root, isCommenter(root, principal), principal, replyResponses, lookups);
        }).toList();
    }

    @Transactional(readOnly = true)
    public Page<CommentResponse> getUserComments(UUID userId, Pageable pageable, AuthPrincipal principal) {
        boolean own = principal != null && principal.userId().equals(userId.toString());
        Page<Comment> comments = own
                ? commentRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable)
                : commentRepository.findPublicByUserId(userId, principal != null ? UUID.fromString(principal.userId()) : null, pageable);
        Lookups lookups = lookups(comments.getContent(), principal);
        // For user comments view, we don't fetch replies eagerly
        return comments.map(comment -> toResponse(comment, isCommenter(comment, principal), principal, List.of(), lookups));
    }

    private static boolean isCommenter(Comment comment, AuthPrincipal principal) {
        return principal != null && principal.userId().equals(comment.getUserId().toString());
    }

    @Transactional
    public void deleteComment(UUID commentId, AuthPrincipal principal) {
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new IllegalArgumentException("Comment not found"));

        if (principal == null || !principal.userId().equals(comment.getUserId().toString())) {
            throw new AccessDeniedException("Only the author can delete this comment");
        }
        User author = userRepository.findById(UUID.fromString(principal.userId()))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (!author.isEmailVerified()) {
            throw new IllegalArgumentException("Email address is not verified. Please verify your email to perform this action.");
        }

        commentRepository.delete(comment);
    }

    @Transactional
    public CommentResponse editComment(UUID commentId, String content, AuthPrincipal principal) {
        if (principal == null) {
            throw new IllegalArgumentException("Authentication required to edit comment");
        }

        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new IllegalArgumentException("Comment not found"));

        if (!principal.userId().equals(comment.getUserId().toString())) {
            throw new AccessDeniedException("Only the author can edit this comment");
        }
        User author = userRepository.findById(UUID.fromString(principal.userId()))
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (!author.isEmailVerified()) {
            throw new IllegalArgumentException("Email address is not verified. Please verify your email to perform this action.");
        }

        comment.setContent(content);
        comment.setUpdatedAt(java.time.Instant.now());
        commentRepository.save(comment);

        return toResponse(comment, true, principal);
    }

    private CommentResponse toResponse(Comment comment, boolean canRevealAuthor, AuthPrincipal principal) {
        return toResponse(comment, canRevealAuthor, principal, List.of(), lookups(List.of(comment), principal));
    }

    /** Everything a list of comments needs beyond the rows themselves, read once per list. */
    private record Lookups(Map<UUID, UserProfile> profilesByUserId,
                           Map<UUID, Long> upvotes,
                           Map<UUID, Long> downvotes,
                           Map<UUID, Integer> viewerVotes) {
    }

    private Lookups lookups(List<Comment> comments, AuthPrincipal principal) {
        if (comments.isEmpty()) {
            return new Lookups(Map.of(), Map.of(), Map.of(), Map.of());
        }
        List<UUID> commentIds = comments.stream().map(Comment::getId).toList();
        List<UUID> authorIds = comments.stream().map(Comment::getUserId).distinct().toList();

        Map<UUID, UserProfile> profiles = userProfileRepository.findByUserIdInWithUser(authorIds).stream()
                .collect(Collectors.toMap(up -> up.getUser().getId(), Function.identity()));

        Map<UUID, Long> upvotes = new HashMap<>();
        Map<UUID, Long> downvotes = new HashMap<>();
        for (Object[] row : commentVoteRepository.countByCommentIdInGroupByDirection(commentIds)) {
            int direction = ((Number) row[1]).intValue();
            (direction > 0 ? upvotes : downvotes).put((UUID) row[0], ((Number) row[2]).longValue());
        }

        Map<UUID, Integer> viewerVotes = principal == null ? Map.of()
                : commentVoteRepository.findByCommentIdInAndUserId(commentIds, UUID.fromString(principal.userId())).stream()
                        .collect(Collectors.toMap(CommentVote::getCommentId, CommentVote::getDirection));

        return new Lookups(profiles, upvotes, downvotes, viewerVotes);
    }

    private CommentResponse toResponse(Comment comment, boolean canRevealAuthor, AuthPrincipal principal,
                                       List<CommentResponse> replies, Lookups lookups) {
        UserProfile profile = lookups.profilesByUserId().get(comment.getUserId());

        String username = (profile != null && profile.getUser() != null) ? profile.getUser().getUsername() : null;

        long upvoteCount = lookups.upvotes().getOrDefault(comment.getId(), 0L);
        long downvoteCount = lookups.downvotes().getOrDefault(comment.getId(), 0L);
        Integer userVote = principal == null ? 0 : lookups.viewerVotes().getOrDefault(comment.getId(), 0);

        if (comment.isAnonymous() && !canRevealAuthor) {
            return new CommentResponse(
                    comment.getId(),
                    comment.getPostId(),
                    comment.getParentId(),
                    null,
                    null,
                    null,
                    null,
                    comment.getContent(),
                    true,
                    canRevealAuthor,
                    comment.getCreatedAt(),
                    comment.getUpdatedAt(),
                    upvoteCount,
                    downvoteCount,
                    userVote,
                    replies
            );
        }

        return new CommentResponse(
                comment.getId(),
                comment.getPostId(),
                comment.getParentId(),
                comment.getUserId(),
                username,
                profile != null ? profile.getDisplayName() : null,
                profile != null ? profile.getAvatarUrl() : null,
                comment.getContent(),
                comment.isAnonymous(),
                canRevealAuthor,
                comment.getCreatedAt(),
                comment.getUpdatedAt(),
                upvoteCount,
                downvoteCount,
                userVote,
                replies
        );
    }
}
