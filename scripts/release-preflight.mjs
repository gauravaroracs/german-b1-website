import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
export const requiredChecks = ["Focused story and Talk tests", "Full Node test suite", "Production build", "Git whitespace check"];

// These user-owned files are excluded from publication, never deleted or staged.
export function isExcludedUntracked(path) {
  return path === "Short Stories in German for Beginners Book.pdf" || path === "supabase/.temp/" || path.startsWith("supabase/.temp/");
}

export function readGitIdentity(cwd = root) {
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd, encoding: "utf8", timeout: 10_000 });
    if (result.status !== 0) throw new Error(`Git identity unavailable: ${args[0]}`);
    return result.stdout;
  };
  const entries = git("status", "--porcelain=v1", "-z", "--untracked-files=all").split("\0").filter(Boolean);
  const changed = [];
  const excluded = [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const status = entry.slice(0, 2);
    const path = entry.slice(3);
    if (status === "??" && isExcludedUntracked(path)) excluded.push(path);
    else changed.push({ status, path });
    if (/[RC]/.test(status)) index += 1; // Porcelain -z includes the rename/copy source next.
  }
  return { commit: git("rev-parse", "HEAD").trim(), branch: git("branch", "--show-current").trim(), changed, excluded };
}

export function releaseBlockers(report, current, now = Date.now()) {
  const blockers = [];
  if (current.changed.length) blockers.push("Candidate has tracked changes or unexpected untracked files. Prepare a scoped, committed candidate first.");
  if (!report || report.schemaVersion !== 1) return [...blockers, "A current machine-readable daily-check report is required."];
  const age = now - Date.parse(report.finishedAt);
  if (!Number.isFinite(age) || age < 0 || age > 24 * 60 * 60 * 1000) blockers.push("Daily-check evidence is missing a valid timestamp or is older than 24 hours.");
  for (const snapshot of [report.before, report.after]) {
    if (!snapshot || snapshot.commit !== current.commit || snapshot.changed?.length !== 0) {
      blockers.push("Daily checks must start and finish on this exact clean commit.");
      break;
    }
  }
  for (const label of requiredChecks) {
    const check = report.results?.find((result) => result.label === label);
    if (!check || check.attempts?.length !== 1 || check.attempts[0].status !== 0) blockers.push(`${label} must pass on its first attempt; rerun after investigating failures.`);
  }
  return blockers;
}

async function main() {
  let report;
  try { report = JSON.parse(await readFile(join(root, "reports/daily/latest.json"), "utf8")); } catch { /* Report absence is a blocker below. */ }
  const current = readGitIdentity();
  const blockers = releaseBlockers(report, current);
  console.log(`Release candidate: ${current.commit} (${current.branch || "detached HEAD"})`);
  console.log(`Excluded user files: ${current.excluded.length}; these must never be staged or uploaded.`);
  for (const reason of blockers) console.log(`BLOCKED: ${reason}`);
  console.log(blockers.length ? "Local release preflight: BLOCKED" : "Local release preflight: PASS");
  console.log("Read-only evidence check only. No push, deployment, production verification or rollback was performed. A verified previous deployment and isolated smoke check are still required by the release procedure.");
  if (blockers.length) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
