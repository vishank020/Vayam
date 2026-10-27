# Backend tests

JUnit 5 + Spring Boot Test + MockMvc + Testcontainers PostgreSQL 16. There is no
in-memory database: every integration test runs Flyway V1–V51 and Hibernate's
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
| `MigrationSmokeTest` | Pins the schema baseline: 51 applied migrations, nothing pending, exactly the 32 application tables. |
| `auth/AuthTestSupport` | Unique-user registration, login, response-cookie helpers, TOTP code generation and email-token lookup. |
| `auth/AuthFlowContractTest` | Register, login, refresh, logout, verification, reset and email-change contracts, including cookie attributes and single-use tokens. |
| `auth/AuthSecurityContractTest` | Session boundary: `TEMP_2FA` is not a session (AUTH-01) and garbage tokens do not break public reads (AUTH-03). |
| `auth/TwoFactorContractTest` | TOTP enrollment and the two-step login, including no cookies until the code is verified. |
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
user would have received — use `emailToken(type, email)` from `AuthTestSupport`,
which waits for the asynchronous send. Never call Brevo from a test.

## Auth tests

`auth/AuthTestSupport` is the base class for the auth suite. It registers a
unique user per test (`unique(prefix)`), so tests are independent without
truncating tables, and provides `register`, `login`, `accessCookie`,
`refreshCookie`, `newTotpSecret`, `totpCode`, `wrongTotpCode` and
`enableTwoFactor`. The targets and their expected statuses are listed in
[`docs/analysis/A_auth.md`](../../../docs/analysis/A_auth.md) §14; the findings
those tests pin are AUTH-01, AUTH-03, AUTH-09 and AUTH-15.

## Docker Engine 29

Testcontainers 1.21.3 still asks docker-java for Docker API 1.32. Docker Engine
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
