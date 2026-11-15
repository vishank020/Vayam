# Database Schema — Quick Reference

**53 Flyway migrations (V1–V53), 33 tables.** Full ERD and column detail: [DATABASE.md](DATABASE.md).

## Tables

| Table | Purpose | Key FKs / constraints |
|-------|---------|-----------------------|
| `users` | Auth identity, role, 2FA, email, `token_version` | `username`, `email_hash` unique |
| `refresh_tokens` | Issued refresh tokens by `jti` (V53): rotation, reuse detection, revocation | `user_id → users` (cascade) |
| `user_profiles` | Display data separated from auth | `user_id → users` (unique) |
| `user_settings` | Theme, accent, notification/privacy flags, anonymous browsing | `user_id → users` (unique) |
| `email_verification_tokens` | Verify / change email, password reset | `user_id → users`; `token` unique |
| `follows` | Social graph | `follower_id`/`followed_id → users`; unique pair, no self-follow |
| `blocks` | One-directional block | `blocker_id`/`blocked_id → users`; unique pair, no self-block |
| `mutes` | One-directional mute | `muter_id`/`muted_id → users`; unique pair |
| `reports` | User/post reports | `reporter_id`, `reported_user_id → users`, `reported_post_id → posts` |
| `anonymous_identities` | Standalone anonymous-session scaffold | none (no FK to `users`) |
| `communities` | Community groups | `owner_id → users`; `slug` unique |
| `community_members` | Membership + roles | `community_id → communities`, `user_id → users` |
| `community_invites` | Direct invites | `community_id → communities`, `inviter_id`/`invitee_id → users` |
| `community_invite_links` | Shareable invite codes | `community_id → communities`, `created_by → users`; `code` unique |
| `community_join_requests` | Join requests for private communities | `community_id → communities`, `user_id → users` |
| `community_rules` | Ordered community rules | `community_id → communities` |
| `community_bans` | Community bans | `community_id → communities`, `user_id`, `banned_by → users` |
| `community_tags` | Community-scoped post tags | `community_id → communities`; unique `(community_id, lower(name))` |
| `moderation_log` | Append-only moderation audit | `community_id → communities`, `actor_id → users` |
| `posts` | All post types, drafts, scheduled, pinned | `user_id → users`, `community_id → communities`, `tag_id → community_tags` |
| `post_anonymous_map` | Anonymous post → author mapping | `post_id → posts` (PK), `user_id → users` |
| `post_votes` | Post up/down votes | `post_id → posts`, `user_id → users`; unique pair |
| `post_saves` | Saved posts | `post_id → posts`, `user_id → users`; unique pair |
| `comments` | Nested comments under posts | `post_id → posts`, `user_id → users`, `parent_id → comments` |
| `comment_votes` | Comment votes | `comment_id → comments`, `user_id → users`; unique pair |
| `notifications` | Activity notifications | `user_id → users` (recipient), `actor_id → users` |
| `questions` | Q&A questions | `author_id → users` |
| `answers` | Q&A answers, drafts, accepted answer | `question_id → questions`, `author_id → users` |
| `qna_votes` | Question/answer votes | `user_id → users`; `target_id` polymorphic (no FK) |
| `conversations` | DM conversation | — |
| `conversation_participants` | Conversation membership | `conversation_id → conversations`, `user_id → users` |
| `messages` | Messages with read receipts, edit/soft-delete | `conversation_id → conversations`, `sender_id → users` |
| `projects` | Per-user portfolio entries | `user_id → users` |

## Enums and constrained values

- `notification_type` is a **native PostgreSQL enum**: `FOLLOW | COMMENT | LIKE | MENTION | INVITE | ANSWER | ANSWER_ACCEPT`. V13 adds the implicit VARCHAR cast.
- `post_type` is **VARCHAR(50)**, not an enum (V40 dropped the native type): `GENERAL | ACHIEVEMENT | PROJECT | JOB`.
- `communities.visibility`: `PUBLIC | PRIVATE`.
- `community_members.role`: `OWNER | ADMIN | MOD | MEMBER`.
- `posts.status`: `PUBLISHED | DRAFT | SCHEDULED`; `answers.status`: `PUBLISHED | DRAFT`.
- `reports.status`: `OPEN | RESOLVED` (default `OPEN`).
- `email_verification_tokens.type`: `VERIFY_EMAIL | CHANGE_EMAIL | RESET_PASSWORD`.
- `qna_votes.target_type`: `QUESTION | ANSWER`; `value` is `-1` or `1`.
- `post_votes.direction`, `comment_votes.direction`: `-1` or `1`.

## Conventions

- IDs are `UUID DEFAULT gen_random_uuid()` (`pgcrypto`, created in V1).
- Timestamps are `TIMESTAMPTZ` and map to `java.time.Instant`.
- `update_updated_at_column()` maintains `updated_at` on tables that have it.
- `ddl-auto: validate` only — never edit an applied migration; add the next `V{n}`.
