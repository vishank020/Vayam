package com.community.post.dto;

import com.community.post.PostType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * Create, save or publish a post. W5-14 (R-31): the title is required and fits
 * {@code posts.title VARCHAR(255)}; the body and the schedule are checked in
 * {@code PostService}, because a draft may still be empty. The messages are the
 * composer's own wording, so it can show them as they are.
 */
public record CreatePostRequest(
    @NotBlank(message = "Add a title.")
    @Size(max = 255, message = "Keep the title under 255 characters.")
    String title,
    String content,
    PostType postType,
    UUID communityId,
    boolean isAnonymous,
    List<String> mediaUrls,
    String scheduledAt,
    boolean saveAsDraft,
    UUID tagId
) {}
