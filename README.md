# eve-pstack

[pstack](https://github.com/cursor/plugins/tree/main/pstack) as an [eve extension](https://eve.dev/docs/extensions). Mount it in an eve agent that writes code. The agent gets every pstack skill, the `poteto-agent` and `comment-sicko` subagents, and instructions that map pstack's Cursor names to eve.

A script generates the skills and the subagents from cursor/plugins. A nightly workflow runs the script and opens a pull request when pstack changes.

## Use it in a worker subagent

1. Install the `release` branch in the project of the agent. The agent needs eve 1.12.0 or later.

	```bash
	npm install github:agadzik/eve-pstack#release
	```

	With pnpm, run `pnpm add github:agadzik/eve-pstack#release`. The `release` branch holds the built package, so the install runs no build script. To get a newer build, run the same command again.

2. Mount the extension in the subagent. The file name is the prefix of every pstack skill and subagent, and the instructions assume `pstack`.

	```ts
	// agent/subagents/worker/extensions/pstack.ts
	export { default } from "eve-pstack";
	```

3. Tell the worker when to use pstack. The extension describes pstack to the worker, but the worker's own instructions decide when it applies. To run every task in poteto mode, add this line to `agent/subagents/worker/instructions.md`:

	```md
	Before any other work, load the `pstack__poteto-mode` skill with `eve__skill` and follow it.
	```

4. Give the worker its own [sandbox](https://eve.dev/docs/sandbox), one that runs real processes. pstack reads its playbooks from the sandbox and runs `git`. Do not share the parent's sandbox with `defineParentSandbox()`: eve rejects a subagent that has skill files and shares its parent's sandbox.

To mount the extension in a root agent instead, put the same file in `agent/extensions/pstack.ts`.

The worker's instructions stay in charge. The extension tells the worker that pstack grants no permission, so a pstack playbook that says to push or to open a pull request does so only when the worker's instructions or the task allow it.

## What the extension adds

| Contribution | Names in the agent | Generated from |
| --- | --- | --- |
| Skills | `pstack__<name>`, such as `pstack__poteto-mode` and `pstack__architect` | `pstack/skills/` |
| Subagents | `pstack__poteto-agent`, `pstack__comment-sicko` | `pstack/agents/` |
| Instructions | One system fragment | [`extension/instructions.md`](extension/instructions.md), written by hand |

Every skill is deferred. eve keeps a deferred skill out of the agent's context until the agent loads it by name, which is how pstack works in Cursor: `poteto-mode` names the skill that each step needs. The files of a skill, such as the playbooks of `poteto-mode`, are in the sandbox at `$HOME/.agents/skills/pstack__<name>/`. In a host sandbox, they are under `$EVE_SKILLS_DIR` instead.

Each subagent shares the sandbox of the agent that calls it, so it works in the same checkout. A subagent has no skills of its own. It reads pstack's skill files from the shared sandbox. It also has none of the caller's instructions or tools, so the caller puts its limits in the message.

A declared eve subagent has no built-in `agent` tool, so a worker subagent delegates to `pstack__poteto-agent`. Every delegate then runs on one model, and a pstack skill that asks for a panel of different models, such as `arena` or `interrogate`, runs its panel on that one model. A root agent delegates to copies of itself with `agent`, and can offer other models with [`agent({ models })`](https://eve.dev/docs/concepts/built-in-tools#agent).

### Change a delegate

The delegates run on `anthropic/claude-opus-5.5`. To change one, use a [directory mount](https://eve.dev/docs/extensions#override-a-contribution) and add a subagent with the same name. Your subagent replaces the whole pstack subagent, so start from a copy of its folder in [`extension/subagents/`](extension/subagents).

## How the script changes pstack

`scripts/sync.ts` fetches `pstack/` from cursor/plugins and writes `extension/skills/`, `extension/subagents/`, and `upstream/`. Do not edit those folders by hand.

- **Skills.** The script keeps `name` and `description` in the frontmatter of each `SKILL.md`, drops the Cursor-only fields, and adds `deferred: true`. It copies every other file of the skill as it is, except tests.
- **Tests.** The script leaves out the tests of a skill's scripts: a `test` folder under `scripts/`, and each `*.test.*` and `*.test-helper.*` file. They are most of pstack's files, and no skill tells an agent to run them. If a script that ships imports one of them, the sync stops.
- **Links.** A relative link to a pstack file that the extension leaves out, such as the guide, becomes a link to that file on GitHub, at the synced commit.
- **Agents.** Each file in `pstack/agents/` becomes a subagent. `agent.ts` holds the description and the model, mapped from the Cursor slug to an AI Gateway model. `instructions.md` holds a line that tells the subagent it is a pstack delegate, then the body of the agent, then `extension/instructions.md`. `sandbox.ts` shares the sandbox of the parent.
- **Reference files.** `upstream/LICENSE` is pstack's license. `upstream/claude-code-adapter.md` is pstack's own map of Cursor names to Claude Code.
- **Version.** The script writes pstack's version to `package.json` and `package-lock.json`, so the package has the version of the pstack that it holds.

The script does not rewrite the body of a skill. pstack skills use Cursor names, such as `Task` and `subagent_type: generalPurpose`, and `extension/instructions.md` tells the agent what each name means in eve. pstack supports Claude Code the same way, with one adapter file, so a change to a skill upstream needs no change here.

## Keep it in sync with pstack

`pstack.lock.json` records the last cursor/plugins commit that changed `pstack/`, the git tree of `pstack/` at that commit, and the pstack version. A commit to another plugin in cursor/plugins does not change the lock.

| Command | Result |
| --- | --- |
| `npm run sync` | Regenerates the files from `main`, and updates the lock and the package version. They change only when `pstack/` changed. |
| `npm run sync -- --ref <ref>` | Regenerates the files from a branch, a tag, or a full commit SHA. |
| `npm run check` | Fails when the committed files differ from a new render of the locked commit. CI runs it. |

The [Sync pstack](.github/workflows/sync.yml) workflow runs `npm run sync` every night, and when you start it by hand. When pstack changed, the workflow runs `npm run verify`, then opens a pull request from the `sync/pstack` branch. GitHub holds the CI of that pull request until you select **Approve workflows to run**. Merging the pull request releases the new pstack version; see [Publish to npm](#publish-to-npm).

The workflow rewrites the `sync/pstack` branch when pstack or `main` changes. While the pull request is open, it leaves the branch alone if the last commit on the branch is yours, so you can push a fix to the pull request.

When a sync changes `upstream/claude-code-adapter.md`, pstack uses a Cursor name in a new way. Update `extension/instructions.md` to match, then run `npm run sync -- --ref <commit>` with the commit in the lock, because each subagent holds a copy of those instructions.

After a push to `main` passes CI, the [CI](.github/workflows/ci.yml) workflow builds the package and commits it to the `release` branch.

Two repository settings matter:

- The workflow can open a pull request only when **Allow GitHub Actions to create and approve pull requests** is on, under **Settings**, **Actions**, **General**.
- GitHub turns off a scheduled workflow after 60 days without activity in the repository. Turn it on again from the **Actions** tab.

## Publish to npm

The [Publish](.github/workflows/publish.yml) workflow runs on every push to `main` and compares the `version` in `package.json` with npm.

- When npm does not have that version, the workflow runs `npm run verify` and `npm run check`, then publishes `main` as that version, with provenance.
- When the version has no GitHub release, the workflow creates the `v<version>` tag and the release, at the commit that npm published.
- When npm has the version and the release exists, the workflow does nothing.

The version of the package is pstack's version. `npm run sync` writes it, so a sync pull request that brings a new pstack version releases that version when you merge it. Do not change the version by hand: `npm run check` fails when it differs from pstack's.

A change that pstack did not cause, such as a fix to `extension/instructions.md`, has no version of its own. The `release` branch has the change at once, and npm has it with the next pstack version.

`npm run sync` stops when pstack's version is not a release version such as `1.2.3`, because the workflow publishes under the `latest` tag and npm refuses that tag for a prerelease.

If a release fails, fix the cause, then run the workflow again with `gh workflow run publish.yml`. A version that is still unpublished goes out with the next push to `main`, whatever that push changes.

### Set up npm once

The workflow publishes through npm [trusted publishing](https://docs.npmjs.com/trusted-publishers), so the repository holds no npm token. npm trusts a workflow only for a package that exists, so the first version goes to npm by hand. Until then, the workflow publishes nothing and says so in a notice.

1. Publish the first version from a clean checkout of `main`, at a commit that is on GitHub. `publishConfig` in `package.json` sends the package to the public registry.

	```bash
	npm ci
	npm publish
	```

	The next run of the workflow creates the GitHub release for that version, at the commit that you published. To create the release at once, run `gh workflow run publish.yml`.

2. Trust the workflow when you are ready to release the next version. A new trusted publisher expires unless its first publish happens within 2 days. If it expires, delete it and add it again.

	```bash
	npm trust github eve-pstack --file publish.yml --repo agadzik/eve-pstack --allow-publish
	```

	`npm trust` needs npm 11.15 or later, and two-factor authentication on your npm account. On npmjs.com, the same setting is under the package's **Settings**, **Trusted publishing**: choose GitHub Actions, enter `agadzik`, `eve-pstack`, and `publish.yml`, and allow `npm publish`.

To send the first real version through the workflow too, publish a placeholder in step 1. Run `npm version 0.0.0 --no-git-tag-version` before `npm publish`, then discard that change with `git restore package.json package-lock.json`. After step 2, `gh workflow run publish.yml` publishes the version on `main`, with provenance.

If the publish step fails with `ENEEDAUTH`, npm got no credentials from the workflow. Check that the trusted publisher names `publish.yml`, allows `npm publish`, and has not expired.

After the first version is on npm, an agent can run `npm install eve-pstack` instead of installing the `release` branch. The `release` branch still holds the latest build of `main`, which can be newer than the last version on npm.

## Develop

```bash
npm install
npm run verify
```

`npm run verify` runs the type check, the tests of the script, the extension build, and a smoke test. The smoke test mounts the built extension in a throwaway agent, at the root and in a `worker` subagent, and checks the names that eve compiles.

## License

MIT. The skills and the agents come from pstack, which is MIT licensed. See [`upstream/LICENSE`](upstream/LICENSE).
