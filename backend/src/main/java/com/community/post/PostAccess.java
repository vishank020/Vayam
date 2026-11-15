package com.community.post;

import com.community.auth.AuthPrincipal;
import com.community.community.Community;
import com.community.community.CommunityBanRepository;
import com.community.community.CommunityMemberRepository;
import com.community.community.CommunityRepository;
import com.community.community.CommunityVisibility;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.UUID;

/**
 * One rule for who may see and act on a post (H-01b, SEC-08). Every read and every
 * participation path (detail, comments, votes, saves) goes through it, so a private
 * community or an unpublished post cannot leak through a path that forgot a check.
 *
 * <ul>
 *   <li>The author always sees their own post, whatever its status.</li>
 *   <li>Anyone else sees it only when it is PUBLISHED and it is outside a community,
 *       in a PUBLIC or RESTRICTED community, or in a PRIVATE community they belong to.</li>
 *   <li>Taking part (commenting, voting, saving) also needs no active ban in that community.</li>
 * </ul>
 *
 * A post the caller may not see is reported as "Post not found", like a draft before it.
 */
@Component
public class PostAccess {

    private final PostRepository postRepository;
    private final CommunityRepository communityRepository;
    private final CommunityMemberRepository memberRepository;
    private final CommunityBanRepository banRepository;

    public PostAccess(PostRepository postRepository, CommunityRepository communityRepository,
                      CommunityMemberRepository memberRepository, CommunityBanRepository banRepository) {
        this.postRepository = postRepository;
        this.communityRepository = communityRepository;
        this.memberRepository = memberRepository;
        this.banRepository = banRepository;
    }

    public boolean canView(Post post, AuthPrincipal principal) {
        return canView(post, viewerOf(principal));
    }

    public boolean canView(Post post, UUID viewerId) {
        if (viewerId != null && viewerId.equals(post.getUserId())) {
            return true;
        }
        if (post.getStatus() != PostStatus.PUBLISHED) {
            return false;
        }
        if (post.getCommunityId() == null) {
            return true;
        }
        return communityRepository.findById(post.getCommunityId())
                .map(community -> canViewCommunity(community, viewerId))
                .orElse(false);
    }

    /** A PRIVATE community's content, members, rules and tags are for its members only. */
    public boolean canViewCommunity(Community community, UUID viewerId) {
        if (community.getVisibility() != CommunityVisibility.PRIVATE) {
            return true;
        }
        return viewerId != null && memberRepository.existsByCommunityIdAndUserId(community.getId(), viewerId);
    }

    public void requireCommunityVisible(UUID communityId, AuthPrincipal principal) {
        UUID viewerId = viewerOf(principal);
        Community community = communityRepository.findById(communityId)
                .orElseThrow(() -> new IllegalArgumentException("Community not found"));
        if (!canViewCommunity(community, viewerId)) {
            throw new IllegalArgumentException("Community is private");
        }
    }

    public Post requireViewable(UUID postId, AuthPrincipal principal) {
        return requireViewable(postId, viewerOf(principal));
    }

    public Post requireViewable(UUID postId, UUID viewerId) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new IllegalArgumentException("Post not found"));
        if (!canView(post, viewerId)) {
            throw new IllegalArgumentException("Post not found");
        }
        return post;
    }

    /** Commenting, voting and saving: the post must be visible and the caller not banned there. */
    public Post requireCanParticipate(UUID postId, AuthPrincipal principal) {
        return requireCanParticipate(postId, viewerOf(principal));
    }

    public Post requireCanParticipate(UUID postId, UUID userId) {
        Post post = requireViewable(postId, userId);
        if (userId != null && post.getCommunityId() != null && isBanned(post.getCommunityId(), userId)) {
            throw new AccessDeniedException("You are banned from this community");
        }
        return post;
    }

    private static UUID viewerOf(AuthPrincipal principal) {
        return principal != null ? UUID.fromString(principal.userId()) : null;
    }

    /** A ban counts until its expiry; a ban with no expiry is permanent (SEC-14). */
    public boolean isBanned(UUID communityId, UUID userId) {
        return banRepository.existsActive(communityId, userId, Instant.now());
    }
}
