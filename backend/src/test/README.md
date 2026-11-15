# Backend tests

JUnit 5 + Spring Boot Test + MockMvc + Testcontainers PostgreSQL 16. There is no
in-memory database: every integration test runs Flyway V1–V53 and Hibernate's
`ddl-auto: validate` against the same PostgreSQL major version as production.

## Run

```bash
cd backend
mvnw.cmd test          # Windows
./mvnw test            # macOS / Linux / CI
```

Docker must be running. The first run pulls `postgres:16-alpine` (about 250 MB);
later runs reuse the local image. CI (`.github/workflows/build.yml`) runs
`./mvnw verify --batch-mode` on `ubuntu-latest`, where Docker and the image pull
are available; the surefire `api.version` workaround covers Docker Engine 29 both
locally and on newer runners.

## Layout

| Path | Purpose |
|---|---|
| `AbstractIntegrationTest` | `@SpringBootTest` + `test` profile + the shared container. Extend this for any test that needs the database. |
| `TestcontainersConfiguration` | One `postgres:16-alpine` container per Spring context, exposed through `@ServiceConnection`. |
| `TestEmailConfiguration` | Registers `RecordingEmailService` as the primary `EmailService`, so mail is recorded instead of sent to Brevo. |
| `ApplicationContextTest` | Context-load smoke test: fails if any bean, migration or entity mapping is broken. |
| `MigrationSmokeTest` | Pins the schema baseline: 53 applied migrations, nothing pending, exactly the 33 application tables. |
| `auth/SessionRevocationContractTest` | H-01d (SEC-19, SEC-24): single-use refresh tokens and reuse detection; logout revokes its refresh token; password change ends other sessions and keeps this one; password reset and log-out-everywhere end every session; API security headers. |
| `auth/RateLimitContractTest` | H-01d (SEC-20): login per address with Retry-After, failed logins per username across addresses, reset requests and 2FA codes. Has its own context (`@TestPropertySource` with small limits). |
| `isolation/CrossSiteRequestContractTest` | SEC-21: a cross-site form POST (or `Origin: null`) carrying the session cookie is refused by the CORS filter; the app's own origin works. |
| `isolation/VisibilityContractTest` | H-01b (SEC-08…16): private-community posts, comments, feed, members, rules, tags and search for members only; drafts and scheduled posts for the author only; email for its owner; saved/upvoted lists private; media URLs limited to our uploads; no storage delete/presigned/debug endpoints; known upload prefixes; bans hold until they expire (and the ban endpoint works); only owner/admin change visibility. |
| `config/StompSecurityTest` | H-01c (SEC-17): unit tests for the STOMP handshake cookie (valid, 2FA challenge, garbage, none) and the inbound rules for CONNECT, SUBSCRIBE (own queues, own conversations) and SEND (`/app/**` only). `AuthSecurityContractTest` also pins `GET /api/auth/token` → 404 (AUTH-06). |
| `storage/StoredMediaTest` | Unit: stored-URL pattern, the 4-attachment limit and server-made object keys. |
| `isolation/AnonymityLeakContractTest` | H-01a (SEC-01…07): someone else's profile post and comment lists, public counts, comments on anonymous posts (the author's own included, and as seen by the post author), notifications for anonymous comments and mute/block filtering never reveal an anonymous author; V52 repairs stored rows. |
| `support/ApiTestSupport` | HTTP fixtures shared by every contract suite: unique verified users, cookies, JSON helpers, email-token lookup and direct `JdbcTemplate` access. Extend this rather than duplicating registration. |
| `auth/AuthTestSupport` | Adds TOTP helpers (`newTotpSecret`, `totpCode`, `wrongTotpCode`, `enableTwoFactor`) on top of `ApiTestSupport`. |
| `auth/AuthFlowContractTest` | Register, login, refresh, logout, verification, reset and email-change contracts, including cookie attributes and single-use tokens. |
| `auth/AuthSecurityContractTest` | Session boundary: `TEMP_2FA` is not a session (AUTH-01) and garbage tokens do not break public reads (AUTH-03). |
| `auth/TwoFactorContractTest` | TOTP enrollment and the two-step login, including no cookies until the code is verified. |
| `isolation/IsolationTestSupport` | `ApiTestSupport` plus post, comment and conversation fixtures created over HTTP, and the JSON navigation those assertions need. |
| `isolation/PostIsolationContractTest` | Only the author edits/deletes a post or comment; anonymous posts and comments hide author fields from everyone except the people involved; block and mute filter one feed only. |
| `isolation/ConversationIsolationContractTest` | Only participants read/write a conversation; only the sender edits/deletes a message; delete is a soft delete both participants still see. |
| `isolation/WriteGuardContractTest` | AUTH-11: unauthenticated writes under the public prefixes are 401 (not 400/500), and the public GETs stay anonymous. |
| `isolation/AnonymityLockContractTest` | W5-01 (A-20): a published or scheduled post cannot change between signed and anonymous; a draft can, and the map row follows. |
| `isolation/DraftLifecycleContractTest` | W5-05: saving a draft twice keeps one row; publishing or scheduling a draft uses that row, with its community and media; membership is checked on a move. |
| `isolation/PostValidationContractTest` | W5-14: blank or over-long titles, a blank body on publish (a draft may be empty), and past or malformed schedules are 400s with the composer's messages, on create and on edit. |
| `isolation/AccountDeletionContractTest` | W2-05: wrong password cannot delete; a successful delete clears both cookies and the owned rows; the seven non-cascading references are removed; another user's content and session survive. |
| `resources/application-test.yml` | Test-only secrets and placeholders. The datasource is overridden by Testcontainers. |

The container is a bean rather than a `@Container` field so that its lifetime
matches the Spring context cache: classes that share the context share the
running database. Do not add `@Testcontainers`/`@Container` fields to new test
classes; extend `AbstractIntegrationTest` instead.

## Adding a test

```java
class MyTest extends AbstractIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void doesTheThing() throws Exception {
        // ...
    }
}
```

`@SpringBootTest(webEnvironment = RANDOM_PORT)` is only needed for a real HTTP
server (STOMP, cookies over the wire). MockMvc is faster and sufficient for
status/body/cookie-header assertions.

The `test` profile sets `brevo.api-key` to an empty string, which makes
`EmailConfigurationChecker` skip its startup network call. `RecordingEmailService`
records `{to, token, type}` and always succeeds, so a test can click the link the
user would have received — use `emailToken(type, email)` from `ApiTestSupport`,
which waits for the asynchronous send. Never call Brevo from a test.

## Auth tests

`auth/AuthTestSupport` is the base class for the auth suite. It builds on
`support/ApiTestSupport`, which registers a unique user per test
(`unique(prefix)`), so tests are independent without truncating tables, and
provides `register`, `login`, `accessCookie`, `refreshCookie` and
`emailToken`. The TOTP helpers (`newTotpSecret`, `totpCode`, `wrongTotpCode`,
`enableTwoFactor`) stay in `AuthTestSupport`. The targets and their expected
statuses are listed in [`docs/analysis/A_auth.md`](../../../docs/analysis/A_auth.md)
§14; the findings those tests pin are AUTH-01, AUTH-03, AUTH-09, AUTH-11 and
AUTH-15.

## Isolation tests

The permission boundary has two distinct failures and the tests distinguish
them:

| Situation | Status | Where |
|---|---|---|
| No session on a protected route | **401** | `SecurityConfig` entry point |
| Signed in but not the owner/participant | **403** | `AccessDeniedException` from the service |
| Anonymous but on a public GET | 200 | `GET`-only `permitAll` matchers |

The suite is **62 tests** in total: 31 auth, 28 isolation (including the
five W5-01 anonymity-lock cases and the five W5-05 draft-lifecycle cases) and 3
context/migration smoke checks (1 + 2). Any change to `SecurityConfig`, the
anonymous mapping or the block/mute filters must keep these green; the
red-check (removing the guards) fails 5 isolation tests and 2 write-guard
tests.

## Docker Engine 29

Testcontainers (1.21 then, 2.0 since H-01f) can still ask docker-java for Docker API 1.32. Docker Engine
29 (Docker Desktop 4.52+) rejects anything below 1.44 with a bare `400`, which
Testcontainers reports as:

```
Could not find a valid Docker environment ... BadRequestException (Status 400: {...})
```

`surefire` sets `-Dapi.version=1.44` for the test JVM, which fixes this without
a machine-level `~/.docker-java.properties`. 1.44 is the minimum Engine 29
accepts and is supported by Engine 25+. Remove the workaround when Testcontainers
2.x (or a release that negotiates the API version) is adopted.

## Conventions

- One story, one commit: tests for `W1-04` land in the `W1-04` commit.
- A test may pin current behaviour (a contract) or desired behaviour (a bug fix
  that fails first). Name the finding it covers, e.g. `auth01TempTokenIsRejected`.
- Never weaken or delete an assertion to get a green build; fix the code or
  record the deviation in `TRACKER.md`.
- Auth targets live in [`docs/analysis/A_auth.md`](../../../docs/analysis/A_auth.md) §14.
