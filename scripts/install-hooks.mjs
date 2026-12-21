// Installs the pre-commit hook of the repository, scripts/pre-commit.mjs, on `pnpm install` (the prepare script). It
// writes into the hooks folder that Git uses, as `git rev-parse --git-path hooks` names it, without changing any setting
// of Git, and leaves a pre-commit hook of another tool in place with a note.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const marker = "# kentos-components: scripts/pre-commit.mjs";
let hooks;
try {
  hooks = execFileSync("git", ["rev-parse", "--git-path", "hooks"], { encoding: "utf8" }).trim();
} catch {
  // Not a clone of the repository, such as an unpacked copy.
  process.exit(0);
}

const hook = resolve(hooks, "pre-commit");
if (existsSync(hook) && !readFileSync(hook, "utf8").includes(marker)) {
  console.warn(
    `${hook} belongs to another tool: add "node scripts/pre-commit.mjs" to it to check each commit.`,
  );
  process.exit(0);
}
mkdirSync(hooks, { recursive: true });
// Git starts a hook in the root of the working tree.
writeFileSync(hook, `#!/bin/sh\n${marker}\nexec node scripts/pre-commit.mjs\n`);
chmodSync(hook, 0o755);
