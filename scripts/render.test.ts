import assert from "node:assert/strict";
import { test } from "node:test";
import { render, type Tree, type Upstream } from "./render.ts";

const ADAPTER = "# pstack in eve\n";
const COMMIT = "0123abc";

function pstack(files: Record<string, string>): Upstream {
  const all = { LICENSE: "MIT", "docs/harness/claude-code.md": "# pstack in Claude Code\n", ...files };
  return {
    commit: COMMIT,
    files: new Map(Object.entries(all).map(([path, text]) => [path, { bytes: Buffer.from(text), executable: false }])),
  };
}

function read(tree: Tree, path: string): string {
  const file = tree.get(path);
  assert.ok(file, `${path} was not rendered`);
  return file.bytes.toString("utf8");
}

test("a skill becomes a deferred eve skill with the same body", () => {
  const skill = `---
name: how
description: >-
  Explain how
  the code works.
disable-model-invocation: true
paths: ["**/*.ts"]
---

# How
`;
  const out = render(pstack({ "skills/how/SKILL.md": skill }), ADAPTER);
  assert.equal(
    read(out, "extension/skills/how/SKILL.md"),
    '---\nname: how\ndescription: "Explain how the code works."\ndeferred: true\n---\n\n# How\n',
  );
});

test("a link to a pstack file that the extension leaves out points at that file in the synced commit", () => {
  const body = "[guide](../../docs/guide/01-setup.md#install) [why](../why/SKILL.md) [notes](references/notes.md) [site](https://example.com)\n";
  const out = render(
    pstack({
      "skills/how/SKILL.md": `---\nname: how\ndescription: How.\n---\n${body}`,
      "skills/how/references/notes.md": "notes\n",
      "skills/why/SKILL.md": "---\nname: why\ndescription: Why.\n---\n",
      "docs/guide/01-setup.md": "# Setup\n",
    }),
    ADAPTER,
  );
  assert.ok(
    read(out, "extension/skills/how/SKILL.md").endsWith(
      `[guide](https://github.com/cursor/plugins/blob/${COMMIT}/pstack/docs/guide/01-setup.md#install) [why](../why/SKILL.md) [notes](references/notes.md) [site](https://example.com)\n`,
    ),
  );
});

test("a supporting file keeps its bytes and its executable bit", () => {
  const script = { bytes: Buffer.from([0x23, 0x21, 0xff]), executable: true };
  const { commit, files } = pstack({});
  const out = render({ commit, files: new Map([...files, ["skills/how/scripts/run", script]]) }, ADAPTER);
  assert.deepEqual(out.get("extension/skills/how/scripts/run"), script);
});

test("an agent becomes a subagent that shares its parent's sandbox", () => {
  const out = render(
    pstack({
      "agents/poteto-agent.md": "---\nname: poteto-agent\ndescription: Writes code.\nmodel: claude-opus-5-5-xhigh-fast\n---\n\n# Poteto subagent\n",
      "agents/comment-sicko.md": "---\nname: comment-sicko\ndescription: Hates comments.\n---\n\n# Comment Sicko\n",
    }),
    ADAPTER,
  );
  const agent = read(out, "extension/subagents/poteto-agent/agent.ts");
  assert.match(agent, /description: "Writes code\.",\n  model: "anthropic\/claude-opus-5\.5",\n  reasoning: "xhigh",/);
  assert.match(read(out, "extension/subagents/comment-sicko/agent.ts"), /model: "anthropic\/claude-opus-5\.5",\n  reasoning: "medium",/);
  assert.match(
    read(out, "extension/subagents/poteto-agent/instructions.md"),
    /^You run in eve as a pstack delegate\..*\n\n# Poteto subagent\n\n# pstack in eve\n$/,
  );
  assert.match(read(out, "extension/subagents/poteto-agent/sandbox.ts"), /defineParentSandbox\(\)/);
});

test("a model slug with no eve mapping stops the sync", () => {
  const agent = "---\nname: reviewer\ndescription: Reviews.\nmodel: gemini-4-neon-xhigh\n---\n";
  assert.throws(() => render(pstack({ "agents/reviewer.md": agent }), ADAPTER), /agents\/reviewer\.md has model "gemini-4-neon-xhigh"/);
});
