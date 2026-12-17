# eve-pstack

This package is an eve extension that packages pstack, from `pstack/` in cursor/plugins, for eve agents. The README explains what the extension adds and how the sync works.

## Generated files

`scripts/sync.ts` writes `extension/skills/`, `extension/subagents/`, `upstream/`, `pstack.lock.json`, and the `version` in `package.json` and `package-lock.json`. Never edit them by hand. `npm run check` fails when they differ from a render of the locked pstack commit.

- To change how a skill or an agent becomes an eve file, or which files of a skill ship, edit `scripts/render.ts`.
- To change what a Cursor name means in eve, edit `extension/instructions.md`.
- After either change, run `npm run sync -- --ref <commit>` with the commit in `pstack.lock.json`, and commit the result.

## Commands

- `npm run verify` runs the type check, the tests, the build, and the smoke test. Run it before you commit.
- `npm run check` compares the generated files with the locked pstack commit. It needs network access.
- `npm run sync` pulls the latest pstack. The `Sync pstack` workflow does this every night, so run it by hand only to test a change.

Agents install the `release` branch, which the CI workflow builds from `main`. Never commit to `release` by hand.

The `Publish` workflow publishes to npm when the `version` in `package.json` changes on `main`. `npm run sync` sets that version to pstack's version, so merging a sync pull request releases it. Never change the version by hand.

## eve extension rules

Before you write extension code, read the Extensions guide in the installed eve package, at `node_modules/eve/docs/extensions/index.md`. If the package docs are missing, use https://eve.dev/docs/extensions.

- `extension/extension.ts` declares the extension with `defineExtension` from `eve/extension`.
- Names come from file paths, and the mount supplies the prefix. Name a tool for what it does: `search`, not `pstack_search`.
- The extension root cannot declare `agent.ts`, a sandbox, or nested `extensions/`. A subagent under `extension/subagents/` owns its agent configuration and its sandbox.
- `eve extension build`, which the `build` and `prepare` scripts run, writes `dist/`. Ship `dist/` only.
- Keep `eve` as a wildcard peer dependency, and pin the `eve` development dependency to an exact version. The pinned version is the oldest eve that can mount the extension.
