package com.community.community;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CommunityBanRepository extends JpaRepository<CommunityBan, UUID> {
    List<CommunityBan> findByCommunityIdOrderByCreatedAtDesc(UUID communityId);
    Optional<CommunityBan> findByCommunityIdAndUserId(UUID communityId, UUID userId);
    boolean existsByCommunityIdAndUserId(UUID communityId, UUID userId);

    /** An active ban: no expiry, or an expiry still in the future (H-01b, SEC-14). */
    @Query("SELECT COUNT(cb) > 0 FROM CommunityBan cb WHERE cb.community.id = :communityId AND cb.user.id = :userId "
            + "AND (cb.expiresAt IS NULL OR cb.expiresAt > :now)")
    boolean existsActive(@Param("communityId") UUID communityId, @Param("userId") UUID userId, @Param("now") java.time.Instant now);

    @Query("SELECT cb.user.id FROM CommunityBan cb WHERE cb.community.id = :communityId "
            + "AND (cb.expiresAt IS NULL OR cb.expiresAt > :now)")
    List<UUID> findActiveBannedUserIds(@Param("communityId") UUID communityId, @Param("now") java.time.Instant now);

    @Query("SELECT cb.user.id FROM CommunityBan cb WHERE cb.community.id = :communityId")
    List<UUID> findBannedUserIdsByCommunityId(@Param("communityId") UUID communityId);
}
