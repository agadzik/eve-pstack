# eve-pstack

[pstack](https://github.com/cursor/plugins/tree/main/pstack) as an [eve extension](https://eve.dev/docs/extensions). Mount it in an eve agent that writes code. The agent gets every pstack skill, the `poteto-agent` and `comment-sicko` subagents, and instructions that map pstack's Cursor names to eve.

A script generates the skills and the subagents from cursor/plugins. A nightly workflow runs the script and opens a pull request when pstack changes.

## Use it in a worker subagent

1. Install the package in the project of the agent. The agent needs eve 1.12.0 or later. npm builds the extension when it installs from GitHub.

	```bash
	npm install github:agadzik/eve-pstack
	```

2. Mount the extension in the subagent. The file name is the prefix of every pstack skill and subagent, and the instructions assume `pstack`.

	```ts
	// agent/subagents/worker/extensions/pstack.ts
	export { default } from "eve-pstack";
	```

3. Tell the worker when to use pstack. The extension describes pstack to the worker, but the worker's own instructions decide when it applies. To run every task in poteto mode, add this line to `agent/subagents/worker/instructions.md`:

	```md
	Before any other work, load the `pstack__poteto-mode` skill with `eve__skill` and follow it.
	```

The worker needs a [sandbox](https://eve.dev/docs/sandbox) that runs real processes, because pstack reads its playbooks from the sandbox and runs `git`.

To mount the extension in a root agent instead, put the same file in `agent/extensions/pstack.ts`.

## What the extension adds

| Contribution | Names in the agent | Generated from |
| --- | --- | --- |
| Skills | `pstack__<name>`, such as `pstack__poteto-mode` and `pstack__architect` | `pstack/skills/` |
| Subagents | `pstack__poteto-agent`, `pstack__comment-sicko` | `pstack/agents/` |
| Instructions | One system fragment | [`extension/instructions.md`](extension/instructions.md), written by hand |

Every skill is deferred. eve keeps a deferred skill out of the agent's context until the agent loads it by name, which is how pstack works in Cursor: `poteto-mode` names the skill that each step needs. The files of a skill, such as the playbooks of `poteto-mode`, are in the sandbox at `$HOME/.agents/skills/pstack__<name>/`.

Each subagent shares the sandbox of the agent that calls it, so it works in the same checkout. A subagent has no skills of its own. It reads pstack's skill files from the shared sandbox.

A declared eve subagent has no built-in `agent` tool, so a worker subagent delegates to `pstack__poteto-agent`. A root agent delegates to copies of itself with `agent`.

### Change a delegate

The delegates run on `anthropic/claude-opus-5.5`. To change one, use a [directory mount](https://eve.dev/docs/extensions#override-a-contribution) and add a subagent with the same name. Your subagent replaces the whole pstack subagent, so start from a copy of its folder in [`extension/subagents/`](extension/subagents).

## How the script changes pstack

`scripts/sync.ts` fetches `pstack/` from cursor/plugins and writes `extension/skills/`, `extension/subagents/`, and `upstream/`. Do not edit those folders by hand.

- **Skills.** The script keeps `name` and `description` in the frontmatter of each `SKILL.md`, drops the Cursor-only fields, and adds `deferred: true`. It copies every other file of the skill as it is.
- **Links.** A relative link to a pstack file that the extension leaves out, such as the guide, becomes a link to that file on GitHub.
- **Agents.** Each file in `pstack/agents/` becomes a subagent. `agent.ts` holds the description and the model, mapped from the Cursor slug to an AI Gateway model. `instructions.md` holds the body of the agent, then `extension/instructions.md`. `sandbox.ts` shares the sandbox of the parent.
- **Reference files.** `upstream/LICENSE` is pstack's license. `upstream/claude-code-adapter.md` is pstack's own map of Cursor names to Claude Code.

The script does not rewrite the body of a skill. pstack skills use Cursor names, such as `Task` and `subagent_type: generalPurpose`, and `extension/instructions.md` tells the agent what each name means in eve. pstack supports Claude Code the same way, with one adapter file, so a change to a skill upstream needs no change here.

## Keep it in sync with pstack

`pstack.lock.json` records the cursor/plugins commit that the generated files come from, the git tree of `pstack/` at that commit, and the pstack version.

| Command | Result |
| --- | --- |
| `npm run sync` | Regenerates the files from `main` and updates the lock. The lock changes only when `pstack/` changed. |
| `npm run sync -- --ref <ref>` | Regenerates the files from a branch, a tag, or a full commit SHA. |
| `npm run check` | Fails when the committed files differ from a new render of the locked commit. CI runs it. |

The [Sync pstack](.github/workflows/sync.yml) workflow runs `npm run sync` every night, and when you start it by hand. When pstack changed, the workflow runs `npm run verify`, then opens a pull request from the `sync/pstack` branch. A later change to pstack replaces that branch, so put your own commits on another branch.

When a sync changes `upstream/claude-code-adapter.md`, pstack uses a Cursor name in a new way. Update `extension/instructions.md` to match, then run `npm run sync -- --ref <commit>` with the commit in the lock, because each subagent holds a copy of those instructions.

GitHub turns off a scheduled workflow after 60 days without a commit to the repository. Turn it on again from the **Actions** tab.

## Develop

```bash
npm install
npm run verify
```

`npm run verify` runs the type check, the tests of the script, the extension build, and a smoke test. The smoke test mounts the built extension in a throwaway agent, at the root and in a `worker` subagent, and checks the names that eve compiles.

## License

MIT. The skills and the agents come from pstack, which is MIT licensed. See [`upstream/LICENSE`](upstream/LICENSE).
