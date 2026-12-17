# Kimi CLI runtime

The plugin's entry point is the companion script. Everything goes through it:

```bash
node "<plugin-root>/runtime/kimi-companion.mjs" <cmd> [args]
```

## Commands

- `setup` — verify `kimi` is installed (`kimi --version`) and healthy (`kimi doctor`).
- `review [--base <ref>] [--background|--wait] [--model <alias>]` — read-only review of `git diff HEAD` (or `<base>...HEAD`). Empty diff exits cleanly.
- `adversarial-review [same flags] [--] [focus text...]` — read-only design-challenging review with optional focus text.
- `rescue [--background|--wait] [--model <alias>] [--fresh|--resume] [--] <task...>` — write-capable task delegation. `--resume` continues the last rescue session in this repo via `kimi --session <id>` and starts fresh when none exists.
- `status [jobId]` — job table (id, command, status, pid, started, duration). Reconciles dead pids.
- `result [jobId]` — final assistant text of a finished job (default: latest finished). Prints a `kimi --session <id>` continuation hint when a session id is known.
- `cancel [jobId]` — SIGTERM a running job (default: latest running) and mark it cancelled.

## Passing focus and task text

For `adversarial-review` and `rescue`, put control flags and their values first. A standalone `--` ends flag parsing. The first positional argument that is not a flag value also starts the text, so existing flags-first calls still work. After that boundary, `--` and flag-like words are part of the text.

For exact text, pass a standalone `--` followed by one complete argument. A single non-whitespace argument keeps all its characters, including surrounding whitespace and trailing newlines. Multiple text arguments are joined with one space between them. Missing, empty, or whitespace-only text selects the default review focus or causes `rescue` to exit nonzero with usage before starting a job.

Run these from the target project when `companion` holds the absolute script path and `focus`, `task`, and `ref` already hold their full values:

```bash
node "$companion" adversarial-review --wait -- "$focus"
node "$companion" adversarial-review --wait --base "$ref" -- "$focus"
node "$companion" rescue --wait -- "$task"
```

Shell command substitution such as `$(cat file)` removes trailing newlines before the script receives the value. If a file holds the text, read it directly (for example, `readFileSync(file, 'utf8')`) and pass it as a string in the child process argument array. With `companion` and `repoRoot` set to the absolute script and project paths, choose the corresponding array:

```js
import { spawnSync } from 'node:child_process';

const workingTree = ['adversarial-review', '--wait', '--', focus];
const comparison = ['adversarial-review', '--wait', '--base', ref, '--', focus];
const delegation = ['rescue', '--wait', '--', task];
const result = spawnSync(process.execPath, [companion, ...workingTree], {
  cwd: repoRoot,
  stdio: 'inherit',
});
```

## Execution model

- Foreground (`--wait`, default): kimi stdout streams live to the terminal in plain text and is tee'd into the job's output file; stderr (thinking/progress, and the "resume this session" hint) streams live too and is tee'd into a separate `stderr.log`. Exit status becomes the job status.
- Background (`--background`): detached child (its own process group, so `cancel` signals the whole group), stdout/stderr redirected to separate files, always with `--output-format stream-json` on stdout so `result` can parse it. The command returns a job id immediately.

State lives in `<repoRoot>/.kimi-plugin/`: `jobs.json` plus `jobs/<id>/{output.jsonl,stderr.log}`. Job ids look like `task-<base36-timestamp>-<4 random chars>`. Finished jobs are pruned beyond the newest 50 (running jobs are never pruned).

## Kimi CLI flags that matter

- `kimi -p "<prompt>"` — non-interactive run. Assistant text on stdout, thinking/progress on stderr.
- `-p` mode defaults to auto permission: ordinary tool calls are auto-approved. Read-only reviews are enforced at the prompt level, not by the CLI.
- `--output-format stream-json` — one JSON object per line on stdout (assistant messages, tool calls, tool results).
- `--session <id>` — resume a previous session; combines with `-p`.
- `-m <alias>` — select a model alias.
- `kimi --version`, `kimi doctor`, `kimi login` — install/health/auth.

## Parsing stream-json results

The stream-json schema is not documented field-by-field, so parse defensively (this is what `result` does):

1. Parse each line independently; skip lines that fail `JSON.parse`.
2. Look for assistant text in common shapes: `type === "assistant"`, `role === "assistant"`, `message.content`, or a `content` array of blocks with `text` fields.
3. Take the last non-empty assistant text as the final answer.
4. If no assistant text is found, fall back to the raw output as-is (foreground runs record plain text, not JSON).
5. Session ids, when present, appear as `session_id` / `sessionId` / `session.id` on some stream-json line; in plain-text output, kimi prints a `To resume this session: kimi -r <id>` hint (usually on stderr). Grab the first match.
