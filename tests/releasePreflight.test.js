import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { isExcludedUntracked, readGitIdentity, releaseBlockers, requiredChecks } from "../scripts/release-preflight.mjs";

const now = Date.parse("2026-11-27T10:00:00Z");
const current = { commit: "abc123", branch: "main", changed: [], excluded: [] };
const report = () => ({ schemaVersion: 1, finishedAt: new Date(now).toISOString(), before: current, after: current, results: requiredChecks.map((label) => ({ label, attempts: [{ status: 0 }] })) });

test("preflight accepts exact clean commit evidence and rejects stale, missing or changed evidence", () => {
  assert.deepEqual(releaseBlockers(report(), current, now), []);
  assert.ok(releaseBlockers(null, current, now).length);
  assert.ok(releaseBlockers(report(), { ...current, commit: "different" }, now).some((reason) => reason.includes("exact clean commit")));
  assert.ok(releaseBlockers(report(), { ...current, changed: [{ path: "src/file.js" }] }, now).length);
  assert.ok(releaseBlockers(report(), current, now + 25 * 60 * 60 * 1000).length);
  assert.ok(releaseBlockers(report(), current, now - 1).length);
  const changed = report();
  changed.after = { ...current, changed: [{ path: "late-edit.js" }] };
  assert.ok(releaseBlockers(changed, current, now).length);
});

test("preflight rejects retries, failures and missing required checks", () => {
  for (const attempts of [[{ status: 1 }], [{ status: 1 }, { status: 0 }], [{ status: null }], []]) {
    const evidence = report();
    evidence.results[0].attempts = attempts;
    assert.ok(releaseBlockers(evidence, current, now).some((reason) => reason.includes("first attempt")));
  }
  const evidence = report();
  evidence.results.pop();
  assert.ok(releaseBlockers(evidence, current, now).some((reason) => reason.includes("Git whitespace")));
});

test("only the two named user paths are excluded, and tracked files there still block", async () => {
  assert.equal(isExcludedUntracked("supabase/.temp/file"), true);
  assert.equal(isExcludedUntracked("supabase/.temporary/file"), false);
  assert.equal(isExcludedUntracked("other.pdf"), false);
  const cwd = await mkdtemp(join(tmpdir(), "deutsch-preflight-"));
  const git = (...args) => execFileSync("git", args, { cwd, stdio: "pipe" });
  try {
    git("init");
    git("-c", "user.name=Synthetic Test", "-c", "user.email=test@example.invalid", "commit", "--allow-empty", "-m", "fixture");
    await mkdir(join(cwd, "supabase/.temp"), { recursive: true });
    await writeFile(join(cwd, "supabase/.temp/fixture"), "synthetic");
    await writeFile(join(cwd, "Short Stories in German for Beginners Book.pdf"), "synthetic");
    assert.equal(readGitIdentity(cwd).changed.length, 0);
    assert.equal(readGitIdentity(cwd).excluded.length, 2);
    await writeFile(join(cwd, "new file.js"), "synthetic");
    assert.deepEqual(readGitIdentity(cwd).changed.map((entry) => entry.path), ["new file.js"]);
    git("add", "supabase/.temp/fixture");
    assert.ok(readGitIdentity(cwd).changed.some((entry) => entry.path === "supabase/.temp/fixture"));
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
