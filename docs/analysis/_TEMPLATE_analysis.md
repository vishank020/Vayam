# [Letter] — Analysis: [area]

**Project:** Vayam
**Phase:** UNDERSTAND. This file feeds the development plan, so downstream agents can rely on it without re-reading the sources.
**Scope of this file:** [which modules, routes, migrations or docs]
**Date of analysis:** yyyy-mm-dd

---

## 0. Conventions, sources and coverage

### 0.1 Citation keys

| Key | Source |
|---|---|
| `PLAN §x` | `docs/PLAN.md` section x |
| `API §x` | `docs/API.md` section x |
| `AUTH §x` | `docs/AUTH.md` section x |
| `DB §x` | `docs/DATABASE.md` section x |
| `migration V<n>` | `backend/src/main/resources/db/migration/V<n>__*.sql` |
| `code <path>` | Source file under `backend/src/main/java/com/community/` or `frontend/src/app/` |
| `AGENTS §x` | `AGENTS.md` section x |

- **derived** marks an inference of mine, not something the source states.
- **NOT IN SOURCE** marks a needed fact the docs/code do not provide.
- Where a doc contradicts the code or migrations, record both and mark which one wins under `PLAN §2 F1/A-07`.

### 0.2 Source coverage (answering "did you read everything?")

| Source | Coverage |
|---|---|
| [docs read] | [read in full / sections read] |
| [code read] | [packages/controllers/services read] |
| [migrations] | [range checked] |
| [what does NOT exist] | [e.g. no settings audit report; no tests] |

---

## 1. [Topic]

<!-- Findings, numbered, specific, each with a citation. Quote exact paths, statuses,
     permissions, table/column names and thresholds — never paraphrase data that matters. -->

---

## n. Findings summary

| # | Finding | Why it matters for the build |
|---|---|---|
| 1 | [...] | [...] |

## n+1. Gaps — what the sources do NOT provide

<!-- Every gap becomes an assumption in PLAN.md §3 or a new numbered question.
     Never silently fill a gap. -->

## n+2. Open questions

<!-- Contradictions, unspecified behaviour, decisions needed. Each must be resolved
     as an assumption before the plan is final. Number them Q-## and never reuse an ID. -->
