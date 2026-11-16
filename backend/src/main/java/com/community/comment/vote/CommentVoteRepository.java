package com.community.comment.vote;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CommentVoteRepository extends JpaRepository<CommentVote, UUID> {
    Optional<CommentVote> findByCommentIdAndUserId(UUID commentId, UUID userId);
    long countByCommentIdAndDirection(UUID commentId, int direction);

    /** Rows of {commentId, direction, count} for a whole thread or page (H-02). */
    @Query("SELECT v.commentId, v.direction, COUNT(v) FROM CommentVote v WHERE v.commentId IN :commentIds GROUP BY v.commentId, v.direction")
    List<Object[]> countByCommentIdInGroupByDirection(@Param("commentIds") Collection<UUID> commentIds);

    List<CommentVote> findByCommentIdInAndUserId(Collection<UUID> commentIds, UUID userId);
}
