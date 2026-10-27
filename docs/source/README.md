# docs/source — frozen inputs

**Manifest version:** 2026-10-27 · snapshot `75406ea` · post-snapshot design inputs: `frontend-audit.md`, `.claude/skills/frontend-design/SKILL.md`

Everything that feeds the project's documentation lives here **by reference**, frozen at a known git commit. Vayam predates this kit, so the inputs are the existing repo docs and the codebase, not a copied client pack.

**Snapshot:** commit `75406ea2f02d4b60de0053a89e986ce0b7789ffa` · 2026-06-19 · see [`MANIFEST.md`](MANIFEST.md).

## Rules

1. **The snapshot is immutable.** Do not rewrite the commit hash or the manifest's "Snapshot" column. If a live doc is corrected later (W2-01), that is a new state recorded in `TRACKER.md` §4 — the analysis can still cite the original snapshot.
2. **Cite precisely.** Use `snapshot 75406ea:docs/API.md §Authentication` or `migration V40`; never cite a doc you did not open.
3. **Docs are not truth by default.** README/AGENTS/DATABASE are known to lag the code (PLAN §2 F1–F4). Where they disagree, the migration/controller wins until W2-01.
4. **No binary conversion needed today.** All inputs are Markdown or source code. If a docx/xlsx/pdf is added, convert it to Markdown **next to the original** and add both rows to the manifest.
5. **New material gets a new row.** Add file, purpose, snapshot/date and whether it is agent-readable. Never edit an existing row's snapshot.
6. **One home per fact.** This folder lists sources; it does not duplicate their content.

## What this folder does *not* contain

- No `idea.md` or generated `spec.md`: Vayam did not start from an idea-only discovery run. Its specification is the code + `DEVELOPMENT_PLAN.md` + the reference docs.
- No copied docs: duplicating 1,400+ lines would drift. The git snapshot is the freeze.

## Missing sources (recorded as findings)

The docs reference files that do not exist in the snapshot: `PROGRESS.md`, `frontend/audit/SETTINGS_AUDIT_REPORT.md`, `scripts/deploy-oci.sh`, `scripts/nginx-ssl.conf` and `.github/workflows/deploy.yml`. See `docs/PLAN.md` §2 F3/F7 and `TRACKER.md` §6. Do not invent their content; recreate or remove the references in W2-01/H-03.
