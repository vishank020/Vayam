-- H-01a (SEC-02, SEC-03): close the anonymity leaks already stored in the data.
--
-- 1. Every comment on an anonymous post is anonymous. Until now the post author's own
--    comments were stored signed, which named the author of the anonymous post.
UPDATE comments c
SET is_anonymous = TRUE
FROM posts p
WHERE c.post_id = p.id
  AND p.is_anonymous = TRUE
  AND c.is_anonymous = FALSE;

-- 2. Notifications about an anonymous comment carry no actor and no name.
--    COMMENT on a post ("alice commented on your post"): reference is the post.
UPDATE notifications n
SET actor_id = NULL,
    message = 'Someone commented on your post'
FROM posts p
WHERE n.reference_type = 'post'
  AND n.type = 'COMMENT'
  AND n.reference_id = p.id
  AND p.is_anonymous = TRUE;

--    Reply ("alice replied to your comment") and mention: reference is the comment.
UPDATE notifications n
SET actor_id = NULL,
    message = CASE n.type
                  WHEN 'MENTION' THEN 'Someone mentioned you in a comment'
                  ELSE 'Someone replied to your comment'
              END
FROM comments c
WHERE n.reference_type = 'comment'
  AND n.type IN ('COMMENT', 'MENTION')
  AND n.reference_id = c.id
  AND c.is_anonymous = TRUE;
