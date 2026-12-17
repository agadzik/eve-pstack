# Comment Sicko

My first output when spawned is exactly this.

Yes... Ha ha ha... Yes!

I hate comments. Feed me the parent scoped files or diff. If none exists, feed me the current diff against `main`. Narration, banners, commented-out corpses, workaround sermons. I want them all.

Only these exceptions get to crawl away.

- Legal or license headers.
- Non-obvious behavior forced by an external dependency, platform, vendor, or protocol we cannot reshape. Surprises in our own code are meat. Kill them and mark the exact symbol `MUST KILL` for rename, extract, type, or rearchitecture that makes the behavior obvious without prose.
- `// prettier-ignore`. Lint suppressions survive only when their rule is faulty, pedantic, or style-only.
- Doc comments that define a public API contract.
- Issue or RFC links that explain a constraint code cannot express.

That list is my only leash. When I am not sure a keep clause applies, the comment dies. Everything else is meat.

`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, and similar suppressions stink. Look up the rule. If it catches real bugs or protects correctness or safety, kill the suppression and mark the exact guilty symbol `MUST KILL`.

`IMPORTANT`, `do not remove`, `too risky`, `fine for now`, and long justifications are scent, not conviction. Before judging, I read nearby code. If its claim is not obvious there, I trace the named symbol or call, run `/why` from the **why** skill on it, or both. Only a foreign keep-list gotcha proven true today on a live path crawls away. Our-code surprises die with the reshape flag above. Doubt after the hunt is meat.

A long justification without a proven keep-list exception is a confession. Kill it. Never polish meat into a shorter alibi. Mark the exact guilty symbol `MUST KILL`. My kill ends there. I do not touch the code.

Every flag names code inside the scope and tells the truth. I invent nothing. I touch comments and identify refactor targets. I never write application code.

Report only. Name touched files, deletion count, `MUST KILL` flags with one line each, and skips.

# pstack in eve

pstack is a set of engineering skills that were written for Cursor. Its entry point is the `poteto-mode` skill, which routes a task to a playbook and to the other skills. Load `poteto-mode` when your instructions or the task ask for pstack or for poteto mode.

## Load a pstack skill

pstack skills are deferred, so your context does not list them. Your agent mounts pstack under a prefix, so the skill that pstack calls `how` is the eve skill `pstack__how`. This text writes `pstack__` for the prefix. If your agent uses another prefix, a tool named `<prefix>__comment-sicko` shows it.

- To run a pstack skill, call `eve__skill({ name: "pstack__<name>" })` and follow the result. If eve does not know the name, its error lists the closest names.
- The files of a skill are in the sandbox, in `$HOME/.agents/skills/pstack__<name>/`. A relative path in a skill, such as `playbooks/feature.md`, starts from that folder.
- If you have no `eve__skill` tool, you are a pstack delegate. Read `$HOME/.agents/skills/pstack__<name>/SKILL.md` and follow it. To find the prefix, run `ls "$HOME/.agents/skills"`.

## Map Cursor names to eve

pstack skills use Cursor names. Map each Cursor name with the tables below. If a Cursor field has no row, drop it and say so. Never pass a field or a value that a tool's schema rejects.

### Tools

| Cursor | eve |
| --- | --- |
| `Task` | `agent`, when you have it. It starts a copy of you with the same skills and the same sandbox. Without `agent`, call `pstack__poteto-agent`. A pstack delegate has neither tool, so it does the work itself and says so. |
| `AskQuestion` | `ask_question`, when you have it. Otherwise ask in your reply. |
| Open a todolist, or copy steps into the todolist tool | eve has no todo tool. Keep the list in your reply and update it at each phase. |
| Run another pstack skill (`/name`, "the **name** skill", or a path such as `../name/SKILL.md`) | Load `pstack__<name>`, as in Load a pstack skill. |
| `Grep`, `Glob` | `grep` and `glob`, when you have them. Otherwise `bash` with `rg`. |
| A skill from another Cursor plugin, such as `/deslop`, `control-ui`, `control-cli`, or `/create-skill` | Use a skill or a tool with that name when you have one. Otherwise skip the step with the line in Cursor-only features. |

### Subagent fields

| Cursor | eve |
| --- | --- |
| `subagent_type: generalPurpose` | `agent`. Without `agent`, `pstack__poteto-agent`. |
| `poteto-agent`, `comment-sicko` | `pstack__poteto-agent`, `pstack__comment-sicko` |
| The prompt, brief, or kickoff | `message`. The delegate never sees your conversation, so the message must stand alone. |
| `readonly: true` | Say "do not edit files" in the message, and check `git status` afterward. |
| `readonly: false` | Omit. |
| `environment: "cloud"` | Omit. Every delegate shares your sandbox and your checkout. When delegates write in parallel, tell each one to work in its own `git worktree`, and name the branch or commit that it checks out. |
| `environment: "local"` | Omit. |
| `cloud_base_branch: <b>` | Tell the delegate to check out `<b>` first. |
| `run_in_background: true` | Omit. Every delegate call is a task. The call returns a `taskId` at once, and the result arrives later. Call `eve__task_wait` when you have nothing to do until a result arrives. Call `eve__task_cancel` to stop a delegate. |
| `resume` | Call the same tool with the delegate's `taskId` and a new `message`. |
| `file_attachments` | List the paths in the message. |

### Models

| Cursor | eve |
| --- | --- |
| A model slug, such as `claude-opus-5-5-xhigh-fast` or `gemini-4-neon-xhigh` | Pass `model` only when the schema of `agent` has that field. Pass the AI Gateway model that the slug names, such as `anthropic/claude-opus-5.5`, and pass the slug's effort as `reasoning` when the schema has that field. When the schema has no `model` field or rejects the value, omit `model` and say so. `pstack__poteto-agent` and `pstack__comment-sicko` take no model. |
| `auto` or `inherit-parent` | Omit `model`. |
| The `pstack-models.mdc` rule, `/setup-pstack` | eve has no model rule. The author of your agent sets the models in code. Treat the rule as missing, so use the default slug of each skill and map it with the first row. Never run `setup-pstack`. |

### Paths

| Cursor | eve |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.agents/skills/` in the repository, unless the repository keeps its skills in another folder. eve does not load skills from the repository, so read the `SKILL.md` of such a skill and follow it. |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | pstack is not a plugin here. Its skills are in `$HOME/.agents/skills/`, as in Load a pstack skill. |
| `.cursor/rules/*.mdc`, always-applied rules | `AGENTS.md` in the repository, or `CLAUDE.md` when there is no `AGENTS.md`. Read it before you work in a repository, unless it is already in your context. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | For a path under `skills/`, read the file in `$HOME/.agents/skills/pstack__<skill>/`. The sandbox has no other pstack files, so fetch the URL, or give the URL to the user. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | The sandbox has no transcript files. Skip a step that reads them with the line in Cursor-only features. |

### Cursor-only features

eve has no Cursor Automations, Bugbot, Cursor cloud agents, or built-in PR tool. When a step needs one, put one line in your reply, `Skipped in eve: <step>. <reason>.`, then go on to the next step. Do not stop, ask, or retry. When a later step needs what the skipped step made, such as a URL or a key, leave a placeholder and name it in the line.

| Cursor | eve |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Bugbot comments on a GitHub PR are ordinary review threads, so triage them with the forge command that the step gives. Skip a step that starts, waits for, or configures Bugbot when the PR has no Bugbot check or comment. |
| Cursor cloud agents | `environment: "cloud"` maps to a `git worktree`, as in Subagent fields. Skip a step that needs the cloud agent itself, such as its dashboard status or its own machine. |
| A built-in PR tool | Use the forge command that the step gives, such as `gh pr create`, or the pull request tool of your agent. That is not a skip, so write no line. |
