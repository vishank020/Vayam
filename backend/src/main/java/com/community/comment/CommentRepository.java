package com.community.comment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CommentRepository extends JpaRepository<Comment, UUID> {

    Page<Comment> findByPostIdOrderByCreatedAtAsc(UUID postId, Pageable pageable);

    Page<Comment> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    long countByUserId(UUID userId);

    /** Someone else's comment list (H-01a, SEC-04): signed comments only. */
    @Query("SELECT c FROM Comment c WHERE c.userId = :userId AND c.isAnonymous = false AND c.postId IN ("
            + "SELECT p.id FROM Post p WHERE p.status = 'PUBLISHED' AND (p.communityId IS NULL OR p.communityId IN (SELECT co.id FROM Community co WHERE co.visibility <> 'PRIVATE') OR p.communityId IN (SELECT m.community.id FROM CommunityMember m WHERE m.user.id = :viewerId))"
            + ") ORDER BY c.createdAt DESC")
    Page<Comment> findPublicByUserId(@Param("userId") UUID userId, @Param("viewerId") UUID viewerId, Pageable pageable);

    /** The public comment count (SEC-06). */
    @Query("SELECT COUNT(c) FROM Comment c WHERE c.userId = :userId AND c.isAnonymous = false")
    long countPublicByUserId(@Param("userId") UUID userId);

    long countByPostId(UUID postId);

    @Query("SELECT c.postId, COUNT(c) FROM Comment c WHERE c.postId IN :postIds GROUP BY c.postId")
    List<Object[]> countByPostIdIn(@Param("postIds") List<UUID> postIds);

    void deleteByPostId(UUID postId);

    java.util.List<Comment> findByPostIdAndParentIdIsNullOrderByCreatedAtAsc(UUID postId);

    java.util.List<Comment> findByParentIdOrderByCreatedAtAsc(UUID parentId);
}
