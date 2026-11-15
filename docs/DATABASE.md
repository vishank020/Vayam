# Database Schema

PostgreSQL 16, Flyway-managed. **53 migrations (V1–V53, no gaps)** create **33 application tables**. Hibernate runs with `ddl-auto: validate`; migrations are the only source of schema truth. `MigrationSmokeTest` pins the baseline.

- `pgcrypto` supplies `gen_random_uuid()`.
- `update_updated_at_column()` is created in V1 and attached to tables that have `updated_at`.
- Tables without `updated_at` are append-only rows (votes, saves, logs, messages, tokens).

## Entity relationship diagram

```mermaid
erDiagram
    users ||--|| user_profiles : has
    users ||--o{ user_settings : has
    users ||--o{ community_members : joins
    users ||--o{ community_invites : sends
    users ||--o{ posts : authors
    users ||--o{ comments : writes
    users ||--o{ comment_votes : casts
    users ||--o{ post_votes : casts
    users ||--o{ post_saves : saves
    users ||--o{ follows : follows
    users ||--o{ blocks : blocks
    users ||--o{ mutes : mutes
    users ||--o{ reports : reports
    users ||--o{ notifications : receives
    users ||--o{ questions : asks
    users ||--o{ answers : writes
    users ||--o{ qna_votes : casts
    users ||--o{ conversation_participants : joins
    users ||--o{ messages : sends
    users ||--o{ projects : creates
    users ||--o{ email_verification_tokens : owns
    users ||--o{ post_anonymous_map : "maps to"

    communities ||--o{ community_members : contains
    communities ||--o{ community_invites : has
    communities ||--o{ community_rules : has
    communities ||--o{ community_join_requests : receives
    communities ||--o{ community_invite_links : has
    communities ||--o{ community_bans : enforces
    communities ||--o{ community_tags : has
    communities ||--o{ moderation_log : logs
    communities ||--o{ posts : contains

    posts ||--o{ comments : has
    posts ||--o| post_anonymous_map : "has if anonymous"
    posts ||--o{ post_votes : votes
    posts ||--o{ post_saves : saves
    posts ||--o{ reports : "reported post"

    comments ||--o{ comments : "parent/reply"
    comments ||--o{ comment_votes : votes

    questions ||--o{ answers : has

    conversations ||--o{ conversation_participants : has
    conversations ||--o{ messages : contains

    users {
        uuid id PK
        varchar username UK
        varchar email_hash UK
        text email "V49, nullable"
        boolean email_verified
        varchar password_hash
        varchar role "USER | MOD | ADMIN"
        varchar totp_secret
        boolean is_totp_enabled
        timestamptz created_at
        timestamptz updated_at
    }

    user_profiles {
        uuid id PK
        uuid user_id FK UK
        varchar display_name
        text bio
        varchar avatar_url
        varchar cover_url
        text public_key
        varchar website
        varchar location
    }

    communities {
        uuid id PK
        varchar name
        varchar slug UK
        text description
        varchar visibility "PUBLIC | PRIVATE"
        uuid owner_id FK
        integer member_count
        text avatar_url
        text banner_url
    }

    posts {
        uuid id PK
        varchar title
        text content
        varchar post_type "VARCHAR(50)"
        uuid user_id FK
        uuid community_id FK
        boolean is_anonymous
        text_array media_urls
        timestamptz scheduled_at
        varchar status "PUBLISHED | DRAFT | SCHEDULED"
        boolean is_pinned
        timestamptz pinned_at
        uuid tag_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    post_anonymous_map {
        uuid post_id PK FK
        uuid user_id FK
        timestamptz created_at
    }

    comments {
        uuid id PK
        uuid post_id FK
        uuid user_id FK
        text content
        boolean is_anonymous
        uuid parent_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    notifications {
        uuid id PK
        uuid user_id FK
        notification_type type
        uuid actor_id FK
        uuid reference_id
        varchar reference_type
        text message
        boolean is_read
        timestamptz created_at
    }

    questions {
        uuid id PK
        varchar title
        text body
        uuid author_id FK
        integer answer_count
        timestamptz created_at
        timestamptz updated_at
    }

    answers {
        uuid id PK
        uuid question_id FK
        text body
        uuid author_id FK
        boolean is_accepted
        varchar status "PUBLISHED | DRAFT"
        timestamptz created_at
        timestamptz updated_at
    }

    messages {
        uuid id PK
        uuid conversation_id FK
        uuid sender_id FK
        text body
        timestamptz sent_at
        timestamptz read_at
        boolean is_deleted
        boolean is_edited
    }
```

## Tables

### Identity and safety

| Table | Columns | Notes |
|---|---|---|
| `users` | `id`, `username`, `email_hash`, `email`, `email_verified`, `password_hash`, `role`, `totp_secret`, `is_totp_enabled`, `token_version`, `created_at`, `updated_at` | `username` and `email_hash` are unique. `email` (V49) is the raw address used to send mail; `email_hash` is SHA-256 hex for lookup/uniqueness. `role` is `USER`, `MOD` or `ADMIN`. `token_version` (V53) is carried in every token; bumping it revokes all of them. |
| `refresh_tokens` | `id` (the token's `jti`), `user_id`, `expires_at`, `revoked_at`, `created_at` | V53. One row per issued refresh token. A refresh revokes its row and issues a new one; a revoked current-version token presented again revokes the account's sessions. Cascades with the user. |
| `user_profiles` | `id`, `user_id`, `display_name`, `bio`, `avatar_url`, `cover_url`, `public_key`, `website`, `location`, `created_at`, `updated_at` | One row per user (`user_id` unique, `ON DELETE CASCADE`). `public_key` is E2EE scaffolding. |
| `user_settings` | `id`, `user_id`, `theme`, `accent_color`, `notify_comments`, `notify_replies`, `notify_mentions`, `notify_follows`, `notify_system`, `show_email`, `show_website`, `show_location`, `allow_discovery`, `allow_follow_requests`, `anonymous_browsing`, `updated_at` | One row per user. Defaults are `theme='system'`, `accent_color='#4a6cf7'`, notifications `true`, `show_email=false`, `anonymous_browsing=false`. |
| `email_verification_tokens` | `id`, `user_id`, `email`, `token`, `type`, `expires_at`, `used`, `created_at` | `token` unique. `type` is `VERIFY_EMAIL`, `CHANGE_EMAIL` or `RESET_PASSWORD`. Single use; a new token deletes the user's previous ones. |
| `follows` | `id`, `follower_id`, `followed_id`, `created_at` | Unique pair; `CHECK (follower_id <> followed_id)`. |
| `blocks` | `id`, `blocker_id`, `blocked_id`, `created_at` | Unique pair; no self-block. One-directional filter on the feed. |
| `mutes` | `id`, `muter_id`, `muted_id`, `created_at` | Unique pair. **Column names are `muter_id`/`muted_id`**, not `user_id`/`muted_user_id`. Suppresses notifications and feed rows. |
| `reports` | `id`, `reporter_id`, `reported_user_id`, `reported_post_id`, `reason`, `status`, `created_at` | `reason` is `VARCHAR(1000)`. `status` defaults to `OPEN`. `reported_post_id` was added in V37. |
| `anonymous_identities` | `id`, `session_token_hash`, `display_name`, `created_at`, `last_active_at` | Scaffold for standalone anonymous sessions; no FK to `users`. Not used by anonymous posts. |

### Communities

| Table | Columns | Notes |
|---|---|---|
| `communities` | `id`, `name`, `slug`, `description`, `visibility`, `owner_id`, `member_count`, `avatar_url`, `banner_url`, `created_at`, `updated_at` | `slug` (V42) is unique and NOT NULL. `visibility` is `PUBLIC`/`PRIVATE`. Assets added in V28; slug in V42. |
| `community_members` | `id`, `community_id`, `user_id`, `role`, `joined_at` | Unique `(community_id, user_id)`; `role` is `OWNER`, `ADMIN`, `MOD` or `MEMBER`. Indexed by `user_id` in V45. |
| `community_invites` | `id`, `community_id`, `inviter_id`, `invitee_id`, `status`, `created_at`, `expires_at` | Direct invites; default expiry 7 days; `status` `PENDING`/`ACCEPTED`/`DECLINED`/`EXPIRED`. |
| `community_invite_links` | `id`, `community_id`, `code`, `created_by`, `expires_at`, `max_uses`, `use_count`, `active`, `created_at` | `code` unique; `use_count` increments on join. |
| `community_join_requests` | `id`, `community_id`, `user_id`, `status`, `created_at` | One row per user/community; `PENDING`/`APPROVED`/`REJECTED`. |
| `community_rules` | `id`, `community_id`, `title`, `description`, `position`, `created_at` | Ordered by `position`. |
| `community_bans` | `id`, `community_id`, `user_id`, `banned_by`, `reason`, `duration`, `expires_at`, `created_at` | Unique `(community_id, user_id)`; `duration` is a label such as `PERMANENT`. |
| `community_tags` | `id`, `community_id`, `name`, `color`, `created_at` | Unique `(community_id, lower(name))`; `color` defaults to `#3B82F6`. Referenced by `posts.tag_id`. |
| `moderation_log` | `id`, `community_id`, `actor_id`, `action`, `target_id`, `target_type`, `details`, `created_at` | Append-only; indexed by `(community_id, created_at DESC)`. |

### Content

| Table | Columns | Notes |
|---|---|---|
| `posts` | `id`, `title`, `content`, `post_type`, `user_id`, `community_id`, `is_anonymous`, `media_urls`, `scheduled_at`, `status`, `is_pinned`, `pinned_at`, `tag_id`, `created_at`, `updated_at` | `post_type` is **VARCHAR(50)** since V40 (native enum dropped); values `GENERAL`, `ACHIEVEMENT`, `PROJECT`, `JOB`. `media_urls` is `TEXT[]`. `status` defaults to `PUBLISHED`. |
| `post_anonymous_map` | `post_id`, `user_id`, `created_at` | Primary key on `post_id`. Maps an anonymous post to its author. Never joined in public feed/detail queries. |
| `comments` | `id`, `post_id`, `user_id`, `content`, `is_anonymous`, `parent_id`, `created_at`, `updated_at` | `parent_id` (V23) self-references a parent comment; cascade delete. |
| `post_votes` | `id`, `post_id`, `user_id`, `direction`, `created_at` | Unique `(post_id, user_id)`; `direction` in `(1, -1)`. |
| `comment_votes` | `id`, `comment_id`, `user_id`, `direction`, `created_at` | Unique `(comment_id, user_id)`; `direction` in `(1, -1)`. |
| `post_saves` | `id`, `post_id`, `user_id`, `created_at` | Unique `(post_id, user_id)`. |
| `notifications` | `id`, `user_id`, `type`, `actor_id`, `reference_id`, `reference_type`, `message`, `is_read`, `created_at` | `type` is the native `notification_type` enum: `FOLLOW`, `COMMENT`, `LIKE`, `MENTION`, `INVITE`, `ANSWER`, `ANSWER_ACCEPT`. `actor_id` replaced `actor_username` in V24. |

### Q&A

| Table | Columns | Notes |
|---|---|---|
| `questions` | `id`, `title`, `body`, `author_id`, `answer_count`, `created_at`, `updated_at` | `body`, not `content`. GIN full-text index on `title || ' ' || body` (V46). |
| `answers` | `id`, `question_id`, `body`, `author_id`, `is_accepted`, `status`, `created_at`, `updated_at` | `status` (V41) is `PUBLISHED`/`DRAFT`; draft answers are excluded from counts. |
| `qna_votes` | `id`, `user_id`, `target_id`, `target_type`, `value`, `created_at` | Unique `(user_id, target_id, target_type)`; `target_type` is `QUESTION`/`ANSWER`; `value` in `(-1, 1)`. No FK on `target_id` (polymorphic). |

### Direct messages

| Table | Columns | Notes |
|---|---|---|
| `conversations` | `id`, `created_at` | No title; the UI derives the other participant. |
| `conversation_participants` | `id`, `conversation_id`, `user_id`, `joined_at` | Unique `(conversation_id, user_id)`. |
| `messages` | `id`, `conversation_id`, `sender_id`, `body`, `sent_at`, `read_at`, `is_deleted`, `is_edited` | `read_at` powers bulk read receipts. `is_deleted`/`is_edited` added in V51; deletion is soft and keeps the row. |

### Projects

| Table | Columns | Notes |
|---|---|---|
| `projects` | `id`, `user_id`, `title`, `description`, `tech_stack`, `repo_url`, `live_url`, `start_date`, `end_date`, `created_at`, `updated_at` | Per-user portfolio entries; `start_date`/`end_date` are `DATE`. |

## Key design decisions

### Email storage (V49)

The original design stored only `email_hash`. Since V49 both values exist:

- `email` (raw, `TEXT`) is required to send verification, email-change and password-reset mail.
- `email_hash` (SHA-256 hex, unique) remains the lookup and uniqueness key, so the raw address is never used in a `WHERE` clause.

The V1 comment claiming "the raw email is never stored" is historical. `docs/AUTH.md` documents the current flow.

### Anonymous post isolation

`post_anonymous_map` has a primary key on `post_id` and a FK to `users`. Public feed, detail and search queries **never** join it. `PostService` touches it only to insert on anonymous creation, delete/insert when `isAnonymous` is toggled on edit, and read the author for the author's own view. Anonymous **comments** are different: they store `comments.is_anonymous` inline and hide `user_id` in the response for non-authors.

### `post_type` is not an enum

V7 created the native `post_type` enum and V9 added an implicit VARCHAR cast. V40 reversed that: the column is now `VARCHAR(50)` with default `'GENERAL'` and both the cast and the type are dropped. Send the string value from JDBC/Hibernate; no `PGobject`.

### `notification_type` is a native enum

`notification_type` remains a PostgreSQL enum. V13 adds the implicit VARCHAR cast so `@Enumerated(EnumType.STRING)` works. Values: `FOLLOW`, `COMMENT`, `LIKE`, `MENTION` (V12), `INVITE` (V31), `ANSWER`, `ANSWER_ACCEPT` (V50).

### Timestamps

`created_at` and `updated_at` are `TIMESTAMPTZ` and map to `java.time.Instant`. Tables with `updated_at` use the `update_updated_at_column()` trigger. Append-only tables (votes, saves, logs, messages, token rows) deliberately have no `updated_at`.

### Vote toggling

`post_votes`, `comment_votes` and `qna_votes` each enforce one row per user/target. Application logic implements the three-state toggle: same direction → delete the row, opposite direction → update `direction`, none → insert.

### Block vs mute

Both are one-directional and idempotent. Both exclude the other user's posts from **the global feed and the community feed**, and both stop notification creation in `NotificationService`. Block additionally prevents the blocked user from following the blocker and is used by the profile/view guards. `blocks` and `mutes` use different column naming (`blocker_id`/`blocked_id` vs `muter_id`/`muted_id`).

## Migration history

| Version | What it does |
|---|---|
| V1 | `users`, `pgcrypto`, `update_updated_at_column()` |
| V2 | `anonymous_identities` (session-token-hash scaffold, no FK) |
| V3 | `user_profiles` (display data split from auth) |
| V4 | `communities`, `community_members`, `community_invites` |
| V5 | `questions`, `answers` |
| V6 | Drop legacy profile columns from `users` |
| V7 | `posts` with native `post_type` enum |
| V8 | `post_anonymous_map` |
| V9 | Implicit VARCHAR→`post_type` cast |
| V10 | `comments` |
| V11 | `follows` (unique pair, no self-follow) |
| V12 | `notifications` + native `notification_type` enum |
| V13 | Implicit VARCHAR→`notification_type` cast |
| V14 | `conversations`, `conversation_participants`, `messages` |
| V15 | `blocks` (unique pair, no self-block) |
| V16 | `reports` with `reported_user_id` and `reason VARCHAR(1000)` |
| V17 | `projects` |
| V18 | GIN full-text indexes: posts, communities, users, profiles |
| V19 | `comment_votes` |
| V20 | `notifications.actor_username` |
| V21 | `post_votes` |
| V22 | `posts.media_urls TEXT[]` |
| V23 | `comments.parent_id` (nested replies) |
| V24 | Replace `actor_username` with `actor_id` FK |
| V25 | `user_profiles.website`, `location` |
| V26 | `post_saves` |
| V27 | `user_settings` |
| V28 | `community_rules`, `community_join_requests`, `community_invite_links`, community assets |
| V29 | `user_profiles.cover_url` |
| V30 | `community_bans` |
| V31 | `notification_type += INVITE` |
| V32 | `moderation_log` |
| V33 | `posts.scheduled_at`, `status`, `is_pinned`, `pinned_at` |
| V34 | `users.totp_secret`, `is_totp_enabled` |
| V35 | `mutes` (`muter_id`, `muted_id`) |
| V36 | `user_settings.accent_color` |
| V37 | `reports.reported_post_id` |
| V38 | Seed `the_og` as `ADMIN` (data only) |
| V39 | `reports.status` (`OPEN` default) |
| V40 | Drop the `post_type` enum; column becomes `VARCHAR(50)` |
| V41 | `answers.status` (draft support) |
| V42 | `communities.slug` (unique, backfilled) |
| V43 | `community_tags`, `posts.tag_id` |
| V44 | `community_tags.color` |
| V45 | Feed indexes: `community_members.user_id`, `post_votes`, `post_saves` |
| V46 | `questions` full-text GIN index |
| V47 | `qna_votes` |
| V48 | `user_settings.anonymous_browsing` |
| V49 | `users.email`, `users.email_verified`, `email_verification_tokens` |
| V50 | `notification_type += ANSWER, ANSWER_ACCEPT` |
| V51 | `messages.is_deleted`, `messages.is_edited` |
| V52 | Data only (H-01a): `comments.is_anonymous = true` for every comment on an anonymous post; `notifications.actor_id = NULL` and a "Someone …" message for notifications about anonymous comments |
| V53 | `users.token_version`; `refresh_tokens` (one row per issued refresh token, by `jti`) for rotation, reuse detection and revocation (H-01d) |

Never edit an applied migration. Add a new `V{n}__{description}.sql`; the smoke test and Flyway `validate` both fail on drift.
