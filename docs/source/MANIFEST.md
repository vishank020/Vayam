# Source manifest

**Snapshot:** `75406ea2f02d4b60de0053a89e986ce0b7789ffa` (2026-06-19)
**Frozen on:** 2026-10-27
**Rule:** this table is append-only. Never change an existing row's snapshot.

| File / path | What it is | Snapshot | Agent-readable | Known drift / notes |
|---|---|---|---|---|
| `README.md` | Project overview, feature tables, quick start, known issues | `75406ea` | Yes | Says V1–V36; actual V1–V51 and 32 tables. It does not claim a table count; `docs/database-schema.md` is the 15-table source. Links `PROGRESS.md`, which is absent. |
| `DEVELOPMENT_PLAN.md` (removed from the working tree 2026-11-16; read it with `git show 75406ea:DEVELOPMENT_PLAN.md`) | Original 9-phase build roadmap and future work | `75406ea` | Yes | Stops at Phase 9; admin/drafts/legal/email verification are not listed |
| `AGENTS.md` | Code conventions, API gotchas, commands, production notes | `75406ea` | Yes | Migration count stale; cites `scripts/deploy-oci.sh`, `scripts/nginx-ssl.conf`, `.github/workflows/deploy.yml` and a settings audit report that do not exist |
| `FRONTEND_AUDIT_REPORT.md` (removed from the working tree 2026-11-16; read it with `git show 75406ea:FRONTEND_AUDIT_REPORT.md`) | Static frontend audit (2026-06-17) | `75406ea` | Yes | Audit is historical; not a current test result |
| `docs/ARCHITECTURE.md` | System context, module dependencies, three data flows | `75406ea` | Yes | Does not cover admin, drafts, email verification, 2FA, mutes |
| `docs/API.md` | REST + WebSocket endpoint reference | `75406ea` | Yes | Lags newer endpoints (email verification, reset, username/email change, admin, drafts, QnA votes/edits, DM deletion) |
| `docs/AUTH.md` | JWT cookie flow, register/login/refresh | `75406ea` | Yes | May predate 2FA, email verification and password reset |
| `docs/DATABASE.md` | ERD and migration details | `75406ea` | Yes | Ends before the V37–V51 additions |
| `docs/database-schema.md` | Quick table/enum reference | `75406ea` | Yes | Lists ~15 of 32 tables; says `post_type` is an enum, but V40 converted it to `VARCHAR(50)` |
| `docs/SETUP.md` | Local environment setup | `75406ea` | Yes | Ports and env vars match the current compose files |
| `docs/CONTRIBUTING.md` | Branch, commit, PR and docs-update process | `75406ea` | Yes | Commit style is conventional; tracked stories additionally use `W<wave>-<nn>` (PLAN A-04) |
| `backend/src/main/resources/db/migration/V1–V51` | The authoritative schema history | `75406ea` | Yes | 51 files, 32 `CREATE TABLE` statements; V40 drops the `post_type` enum |
| `backend/src/main/java/com/community/dm/README.md` | DM module notes | `75406ea` | Yes | States messages are plaintext and E2EE is planned |
| Backend + frontend source | The implementation itself | `75406ea` | Yes | 21 controllers; 17 frontend feature folders; zero tests |
| `frontend-audit.md` | Frontend design audit (2026-10-27): 18 findings, 40/100, P0–P2 remediation, “Margin” direction | working tree 2026-10-27 | Yes | Post-dates the `75406ea` snapshot; basis for PLAN §7.4, Phase 0 P0-05…P0-08 and Waves 3–4 |
| `.claude/skills/frontend-design/SKILL.md` | Design benchmark (typography, color, layout, quality floor) used by the audit | working tree 2026-10-27 | Yes | Post-dates the snapshot; reference only, not product code |

## Not in the snapshot (referenced elsewhere)

| Path | Referenced by | Status |
|---|---|---|
| `PROGRESS.md` | `README.md` | Missing |
| `frontend/audit/SETTINGS_AUDIT_REPORT.md` | `AGENTS.md` | Missing |
| `scripts/deploy-oci.sh` | `AGENTS.md` | Missing |
| `scripts/nginx-ssl.conf` | `AGENTS.md` | Missing |
| `.github/workflows/deploy.yml` | `AGENTS.md` | Missing (only `build.yml` exists) |
| Seed/fixture dataset | — | Never existed; tests use Testcontainers fixtures (PLAN A-10) |
| Automated tests | — | Zero specs/tests at snapshot |
