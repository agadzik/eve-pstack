// Mounts the built extension in a throwaway agent, at its root and in its `worker` subagent,
// then checks the names that eve compiles. Run `npm run build` first.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const MOUNT = `export { default } from "eve-pstack";\n`;
const FILES = {
  "package.json": JSON.stringify({
    name: "eve-pstack-smoke",
    private: true,
    type: "module",
    dependencies: { eve: "*", "eve-pstack": "*" },
  }),
  "agent/instructions.md": "Give code changes to `worker`.\n",
  "agent/extensions/pstack.ts": MOUNT,
  "agent/subagents/worker/agent.ts": `import { defineAgent } from "eve";

export default defineAgent({ description: "Writes code.", model: "anthropic/claude-opus-5.5" });
`,
  "agent/subagents/worker/extensions/pstack.ts": MOUNT,
};

interface Info {
  readonly status: string;
  readonly diagnostics: { readonly errors: number } | null;
  readonly instructions: string | null;
  readonly skills: readonly string[];
  readonly toolInputSchemas: { readonly subagents: Readonly<Record<string, unknown>> };
}

const app = mkdtempSync(join(tmpdir(), "eve-pstack-smoke-"));
try {
  for (const [path, text] of Object.entries(FILES)) {
    mkdirSync(dirname(join(app, path)), { recursive: true });
    writeFileSync(join(app, path), text);
  }
  mkdirSync(join(app, "node_modules"));
  symlinkSync(join(ROOT, "node_modules/eve"), join(app, "node_modules/eve"));
  symlinkSync(ROOT, join(app, "node_modules/eve-pstack"));

  const info = JSON.parse(
    execFileSync(join(ROOT, "node_modules/.bin/eve"), ["info", "--json"], { cwd: app, encoding: "utf8" }),
  ) as Info;
  const skills = readdirSync(join(ROOT, "extension/skills")).sort();
  const subagents = readdirSync(join(ROOT, "extension/subagents")).sort();

  assert.equal(info.status, "ready");
  assert.equal(info.diagnostics?.errors, 0);
  assert.match(info.instructions ?? "", /instructions\/pstack\.md \(system\)/);
  assert.deepEqual([...info.skills].sort(), skills.map((name) => `pstack__${name}`));
  for (const name of subagents) {
    assert.ok(`pstack__${name}` in info.toolInputSchemas.subagents, `the root agent has no pstack__${name}`);
    assert.ok(`worker/pstack__${name}` in info.toolInputSchemas.subagents, `worker has no pstack__${name}`);
  }
  console.log(`eve compiles ${skills.length} skills at the root, and ${subagents.length} subagents at the root and in a worker subagent.`);
} finally {
  rmSync(app, { recursive: true, force: true });
}
