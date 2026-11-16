# Vayam — Data / schema usage

**Version:** v1.0 · 2026-10-27 · schema baseline V1–V53 (V52 data-only, H-01a; V53 sessions, H-01d)

Companion to [`../PLAN.md`](../PLAN.md) §8. How each screen or feature maps onto PostgreSQL, what we add, and how gaps are handled in code. Canonical ERD and columns: [`../DATABASE.md`](../DATABASE.md).

## 1. Screen / feature → table map

| Screen / feature | Reads | Writes | Notes |
|---|---|---|---|
| Auth: register / login / refresh / 2FA | `users` | `users`, `email_verification_tokens` | Password is BCrypt; `totp_secret` on `users`; verification tokens are single-use |
| Auth: forgot / reset / change email | `users`, `email_verification_tokens` | `email_verification_tokens`, `users.email` | Change-email only updates after the link is clicked |
| Profile (own / public) | `users`, `user_profiles`, `follows`, `projects`, `posts`, `post_votes`, `post_saves` | `user_profiles`, `users` | Avatar/cover URLs point at MinIO |
| Settings | `user_settings`, `users` | `user_settings` | Accent color, anonymity, notification/privacy flags, 2FA state |
| Feed (global / community) | `posts`, `communities`, `community_members`, `community_tags`, `users`, `user_profiles`, `comments` (counts), `post_votes`, `post_saves`, `follows`, `blocks`, `mutes` | — | Blocked/muted authors filtered; `post_anonymous_map` **not** joined. Every post list (feed, community, profile, saved, upvoted, drafts) reads each lookup once per page, not per row (H-02, `ListQueryBudgetTest`) |
| Post create / edit / delete | `posts`, `community_members` | `posts`, `post_anonymous_map` | Anonymous toggle adds/removes the map row |
| Post detail | `posts`, `comments`, `comment_votes`, `post_votes`, `post_saves` | `post_votes`, `post_saves` | Author resolution for anonymous posts is author-only |
| Comments | `comments`, `comment_votes`, `users`, `user_profiles` | `comments`, `comment_votes`, `notifications` | Nested via `parent_id`; the thread is one query, then one per lookup (H-02); soft response flag `isAuthor`. Every comment on an anonymous post is anonymous; its author is shown only to the commenter (H-01a) |
| Drafts / scheduled / pinned | `posts` | `posts` | `status`, `scheduled_at`, `pinned` columns on `posts` |
| Communities list / detail | `communities`, `community_members`, `community_tags`, `community_rules`, `community_bans` | `community_members` | Public/private visibility; role in membership |
| Community admin | `community_invites`, `community_invite_links`, `community_join_requests`, `community_bans`, `moderation_log` | same + `moderation_log` | OWNER/MOD actions are logged |
| Q&A list / detail | `questions`, `answers`, `qna_votes` | `questions`, `answers`, `qna_votes`, `notifications` | Full-text index on questions; accepted answer via `answers.status` |
| DMs | `conversations`, `conversation_participants`, `messages` | `conversations`, `conversation_participants`, `messages` | Participant-only; read receipts `read_at`; soft delete `is_deleted`; plaintext bodies |
| Notifications | `notifications`, `users` | `notifications` | `actor_id` resolved to a username at query time; unread count. `actor_id` is NULL for an anonymous comment (H-01a) |
| Follow / block / mute | `follows`, `blocks`, `mutes`, `users` | same | One-directional; block/mute affect feed filtering |
| Reports / admin | `reports`, `users`, `communities`, `moderation_log` | `reports`, `moderation_log` | `reported_user_id` (not `reported_id`); reason `VARCHAR(1000)` |
| Projects | `projects`, `users` | `projects` | Per-user portfolio, public reads |
| Search | `posts`, `communities`, `users`, `questions` | — | GIN full-text indexes (V18, V46) |
| Storage | — | MinIO + URL columns | `posts.media_urls` (`TEXT[]`), `user_profiles.avatar_url` / `cover_url` |

## 2. What we add

No additive schema objects in Phase 0 or Wave 1. Wave 2 may add indexes or constraints only if the settings/account-deletion work proves them necessary; each addition needs one migration and updates to this file, `docs/DATABASE.md` and `docs/database-schema.md`.

**Known baseline quirks**

- `posts.post_type` became `VARCHAR(50)` in **V40**, which dropped the native enum. Do not describe it as an enum.
- `notification_type` remains a native PostgreSQL enum; V50 added `ANSWER` and `ANSWER_ACCEPT`.
- The `updated_at` trigger helper is `update_updated_at_column()` from V1.
- `post_anonymous_map` exists for isolation; it is never part of a public query plan.

## 3. Gaps and how we handle them in code

| Gap | Handling |
|---|---|
| `docs/database-schema.md` is the quick reference | It now lists all 33 tables; `DATABASE.md` + migrations remain canonical for columns |
| No seed/fixture dataset | Tests use Testcontainers + per-test SQL/Java fixtures (A-10); local users register manually |
| No ordering/cursor pagination | Page/size only; noted as a future API change, not a schema change |
| DM bodies are plaintext | Accepted for this phase (A-11); E2EE would add ciphertext columns or reuse `body` with a version marker |
| Soft-deleted messages retain rows | `messages.is_deleted = true`; queries filter or display `[deleted]` |
| Anonymous author resolution | Author-only path reads `post_anonymous_map`; public responses never join it |
| Media lifecycle | Deleting a post/profile does not garbage-collect MinIO objects today; H-03 documents the manual cleanup |

## 4. Setup and test data

- **Local:** `docker compose up -d` starts PostgreSQL 16 on **5434** and MinIO on 9000/9001. Flyway applies V1–V53 on backend start; `ddl-auto: validate` must pass.
- **Migrations:** run from `backend/src/main/resources/db/migration/`; never edit an applied file. W1-01's `MigrationSmokeTest` applies all of them to an empty database.
- **Tests:** Testcontainers PostgreSQL 16, Flyway from empty, fixtures scoped to the test class. The isolation suite (W1-05) owns anonymous, DM-participant and cross-user cases.
- **Reset:** stop the stack, remove the Postgres volume, `docker compose up -d`, restart the backend. There is no seed reload because there is no seed.
- **Backup:** `scripts/db-backup.sh` → `pg_dump` to a local file + MinIO; restore is verified in H-03.
