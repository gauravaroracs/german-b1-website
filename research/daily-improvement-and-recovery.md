# Daily improvement and recovery boundaries

Updated 2026-11-27.

## Local checks and release evidence

- `npm run daily-checks` runs focused learning tests, the full Node suite, a production build and `git diff --check`. Each command can be retried once. Markdown and JSON reports under ignored `reports/daily/` record every attempt, elapsed time, build output (including asset sizes and warnings), and Git identity before and after execution.
- AI and Supabase build variables are blanked. The runner does not load learner accounts, call AI providers, edit source, stage files or publish. Its successful build is an isolated local build, not a deployable production artifact with verified production configuration.
- `node scripts/release-preflight.mjs` is read-only. It requires the current committed candidate to match a report less than 24 hours old, clean at both ends of the run, with every required check passing on its first attempt. Retry-recovered checks require investigation and a fresh run. Dirty-checkout reports remain useful for development but cannot pass release preflight.
- Only the untracked `Short Stories in German for Beginners Book.pdf` and files under `supabase/.temp/` are excluded from candidate cleanliness. The preflight never reads their contents, removes them, or stages them. Tracked changes at these paths still block. All other unexpected untracked files block. Exclusion from cleanliness is not permission to upload these files.
- Local preflight validates local evidence, not authorization, remote commit state, production health or rollback readiness. Reports are local files, not signed CI attestations. Do not bypass failed or absent evidence.

## Existing scheduled automation

The active Codex project automation is `deutsch-meister-daily-improvement-checks`, at 09:00 Europe/Berlin, with failure-only notifications. Its inspected prompt forbids editing any dirty checkout, including any untracked files, and expressly forbids staging, committing, pushing and deployment. Consequently the existing PDF and `supabase/.temp/` keep this automation in checks-only mode. The automation memory records an execution on 2026-11-28 at 13:08 Europe/Berlin, reporting a dirty checkout and checks-only mode. Its full suite failed twice on the date-sensitive story-selection expectation. The test was corrected locally and a later manual daily run passed; the next scheduled run has not yet verified that correction. The recorded execution time does not establish that the job ran at its intended 09:00 time.

The current goal requests bounded automatic publication for personal use. That intent does not itself change the installed automation prompt or establish a verified rollback target. The prompt must be updated through the Codex automation tool before the scheduled job may act under the new release boundary.

## Bounded improvement and publication procedure

1. Inspect project guidance and Git state. Never stash, reset, delete, stage or publish unrelated user changes. Allow only the two explicitly excluded untracked paths above; any other starting changes mean checks only. Do not create a change merely to have a daily change.
2. Reproduce one directly evidenced learner bug using isolated synthetic data. Prepare at most one small fix and focused regression check. Exclude schema changes, storage migrations, authentication/security changes, provider/billing configuration, dependency upgrades and learner-data changes from automatic release; report those for separate review.
3. Run the required checks and an isolated synthetic learner walkthrough for the changed path. Review the exact diff and explicit file list. A first-run failure requires investigation even if a retry passes. Commit only the reviewed files, never `git add .`, and rerun checks on that exact clean commit. Require `release-preflight` to pass. Confirm the remote branch has not advanced before any push; never force-push.
4. Before publication, record the previously verified production deployment ID, URL and commit as the rollback target. Confirm the target still exists and the release actor can restore it. If no verified target or authorized deployment access exists, stop publication and report the exact blocker. Use the deployment provider's normal build from the reviewed commit rather than uploading a dirty working directory or the isolated daily-check build.
5. After publication, wait for the provider's ready state and match its deployed commit to the candidate. In a fresh browser profile, check public asset loading and Today → Words → Grammar → Talk with synthetic local-only data, blocked cloud writes and mocked AI. Verify the specific changed interaction. Record deployment identity, URLs and observed checks. These checks do not prove real AI quality or authenticated cloud sync.
6. If readiness or the smoke check fails, restore the recorded previous code deployment using the provider's rollback operation, then verify its identity and repeat the same smoke check. Do not restore learner data. If rollback cannot be verified, stop further releases and report the incident; do not loop through speculative fixes or hide the failure.
7. Keep a concise release record with before/after commit and deployment IDs, tests, smoke evidence, any rollback and remaining limitations. A successful rollback does not make the attempted candidate successful.

Automatic publication has not been demonstrated by these scripts. Exact remaining gates are: installed automation prompt update; a clean committed candidate with fresh first-pass evidence; a verified previous production deployment and restoration permission; commit-matched publication access; and a demonstrated non-destructive deployed learner smoke path. Do not infer these from a local pass.

## Proposed bounded automation prompt

This is a reviewable replacement prompt, not a claim it has been installed:

> Each day at 09:00 Europe/Berlin, work only in Deutsch Meister. Read AGENTS.md and research/daily-improvement-and-recovery.md, inspect Git status, run npm run daily-checks and read reports/daily/latest.md. Use isolated synthetic fixtures and mocked AI only. Do not open real learner profiles, .env, provider secrets or production learner data. Preserve notifications and the existing schedule.
>
> If tracked changes or unexpected untracked files exist at the start, run checks only. The only permitted untracked exclusions are Short Stories in German for Beginners Book.pdf and supabase/.temp/; never read, modify, delete, stage or upload them. On an otherwise clean checkout, reproduce and fix at most one directly evidenced small learner bug. No speculative daily changes, schema/storage migrations, authentication/security changes, dependency upgrades, provider/billing configuration or learner-data operations. Review the scoped diff, run all required checks and an isolated changed-flow walkthrough. Never stage a whole directory.
>
> Automatic publication is permitted only when every gate in the bounded publication procedure is evidenced: exact clean committed candidate, fresh first-pass checks and passing release-preflight, unchanged remote base, verified previous deployment and restore access, and an available isolated production smoke path. If any gate is missing, leave a reviewable result and name the blocker. Do not treat local tests as production verification. Publish only the scoped commit through the configured provider. Record deployment readiness and commit identity and perform the isolated smoke check. On failure, restore only the recorded previous code deployment, verify it and report. Never force-push, delete remote history, spend money or message anyone. Code rollback never authorizes learner-data restoration. Update the matching Master Projects.md entry when project files change, or report the exact access limitation.

## Learner-data recovery is separate

Code rollback does not restore browser-local SQLite/JSON or Supabase records. Synthetic backup/export/import tests establish only the tested serialization/restore path. Before any real data operation, separately verify a backup of the affected store, its completeness and a restore rehearsal in an isolated store, then obtain authorization for that specific real-data operation. Never restore into a signed-in production account as a release smoke check. Keep cloud migration decisions independent of static-site code rollback.

## Performance baseline

The earlier 2026-11-27 Vite build produced a 1,075.86 kB minified app entry (317.39 kB gzip) and a 659.73 kB SQL WASM asset (326.10 kB gzip); Vite warned about an app entry over 500 kB. Practice and Vocabulary Adventure were already lazy chunks. Compare this baseline to the current report's build output. Bundle-byte changes are not real-device load-time measurements.
