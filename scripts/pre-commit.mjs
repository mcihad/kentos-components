// The pre-commit hook, which scripts/install-hooks.mjs installs on `pnpm install`: the fast part of `pnpm check` over
// what the commit carries. Biome and kit-lint read the staged files and docs-check the documents, each in well under a
// second, so a commit cannot carry what `pnpm lint` or `pnpm docs:check` rejects. Typecheck, tests, and the build stay
// in `pnpm check`. Never skip it with --no-verify: fix what it reports, or run `pnpm format`, and commit again.
import { execFileSync, spawnSync } from "node:child_process";

const staged = execFileSync("git", ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"], {
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);
if (staged.length === 0) process.exit(0);

const steps = [
  ["Biome", "pnpm", ["exec", "biome", "check", "--staged", "--no-errors-on-unmatched"]],
  ["kit-lint", "node", ["scripts/kit-lint.mjs", ...staged]],
  ["docs-check", "node", ["scripts/docs-check.mjs"]],
];
for (const [name, command, args] of steps) {
  const run = spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (run.status !== 0) {
    console.error(
      `\nThe commit stopped: ${name} found a problem. Fix it, or run pnpm format, and commit again.`,
    );
    process.exit(1);
  }
}
