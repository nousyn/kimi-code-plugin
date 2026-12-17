---
name: rescue
description: Delegate the entire authorized task and its required verification to Kimi for blocked repairs, independent diagnosis especially after failed investigation, or substantial implementation; may modify files; main session only delivers the agreed job ID or verbatim output
argument-hint: "[--background|--wait] [--model <alias>] [--fresh|--resume] [--] <task text>"
allowed-tools: Read, Bash(node:*)
---

## Host execution

Use the current host's execution instructions: [Claude Code](../../harnesses/claude/runtime.md) or [Codex](../../harnesses/codex/runtime.md). Read only the current host's file. Both manifests exist; their presence does not identify the host.

Resolve `<plugin-root>` from this installed skill's location. Use the current invocation's arguments, as described by the host instructions. Keep the target project's working directory when running the companion. For CLI and output details, see the [runtime reference](../../runtime/README.md).

## When to delegate

Hand the whole authorized task, including its required verification, directly to Kimi without a forwarding subagent. Select rescue for blocked repairs, requested independent diagnosis (especially after unsuccessful investigation), or substantial implementation. Plan only the agreed delivery of a job ID or verbatim output; do not plan your own verification, follow-up fixes, or summary. Do not delegate ordinary simple requests the main session can finish quickly.

`rescue` is write-capable: Kimi runs in `-p` mode with auto-approved ordinary tool calls and may modify files. Stay within the user's authorized scope and the host's permissions. Do not proactively delegate read-only analysis. If the user explicitly asks for rescue while forbidding changes, explain that rescue cannot guarantee read-only execution and stop without calling the companion. Proceed only after the user explicitly lifts that restriction and authorizes the relevant writes. An already authorized repair needs no repeated confirmation.

Use the argument boundary below to identify the task. If the task is missing, empty, or whitespace-only, ask what Kimi should do and do not start it.

## Choose execution and delivery

Honor `--wait` and `--background` in the control arguments. If both are supplied, the companion gives background precedence. Without an explicit mode, use this table:

| Request | Mode | Delivery |
| --- | --- | --- |
| User directly invokes rescue | Foreground (`--wait`, the default), even for complex tasks | Await exit and return stdout verbatim |
| User asks only to start a task | Background | Return job ID and query instructions, then stop |
| Main session proactively delegates a short, bounded task | Foreground | Await exit and return stdout verbatim |
| Main session proactively delegates a complex, multi-step, or long task | Background | Wait for and collect the same job's result |

Delivery follows the user's explicit request first. Direct `--background` without a request for the final result returns the job ID and query instructions without polling. If the user also says “完成后把结果给我” (or otherwise requests the final result), keep background mode and collect that job's result in this interaction. Do not promise a later notification after the interaction ends.

## Arguments and sessions

- Scan control arguments from the start. `--model` consumes the following value, which cannot start with `--`. A standalone `--` or the first positional argument that is not a flag value ends the control arguments. Only a standalone `--` at that boundary is a separator. Later `--` and flag-like words belong to the task.
- Keep supplied control flags and their values separate. Prepend any mode or session flag you add. Keep an existing separator once, and when you have the complete task as a string, pass it as one argument after that separator or add a separator before it. With separately supplied task arguments, preserve their order and boundaries. Keep the user's text as supplied and within the authorized repair scope.
- Leave `--model` unset unless the user explicitly supplies a model alias; then pass only that alias as the model selection.
- Direct invocation defaults to a new session, even when this workspace has history. Explicit `--resume` uses the most recent available rescue session in the target workspace. If none exists, the companion starts fresh; report its routing notice as described below.
- For proactive delegation that clearly continues earlier Kimi work, prepend `--resume` when the control arguments contain neither `--resume` nor `--fresh`. An explicit control `--fresh` takes precedence over both `--resume` and continuation language. For example, `rescue --wait 修复 --resume` starts a new session with task `修复 --resume`.

## Capturing companion output

Use the execution tool's separate stdout/stderr fields when available. If it merges the streams, run the companion once through an inline Node child with separate pipes, capture both in memory, and return an envelope containing its exit code, signal, stdout, and stderr. For example, replace the command and arguments with this invocation's actual tokens:

```bash
node --input-type=module - "<plugin-root>/runtime/kimi-companion.mjs" <command> <arguments> <<'JS'
import { spawn } from 'node:child_process';
const child = spawn(process.execPath, process.argv.slice(2), { stdio: ['ignore', 'pipe', 'pipe'] });
let stdout = '', stderr = '';
child.stdout.setEncoding('utf8');
child.stderr.setEncoding('utf8');
child.stdout.on('data', chunk => { stdout += chunk; });
child.stderr.on('data', chunk => { stderr += chunk; });
child.on('close', (code, signal) => {
  console.log(JSON.stringify({ code, signal, stdout, stderr }));
  process.exitCode = code ?? 1;
});
JS
```

Await the same execution handle and preserve that invocation's exit status. Do not infer streams from their text, relaunch to capture output, or use a latest-job file. In-memory capture leaves no files. If temporary resources are used, remove only that capture's newly created resources in its own `finally`, on success or failure, before returning the captured data and exit status. Never remove job logs or project files, or perform cleanup after delivery.

When effective `--resume` (explicit or automatically added, without `--fresh`) produces the companion's exact stderr notice `No previous rescue session found for this repository; starting fresh.`, relay that notice once in a separate progress message before the final output or start-only reply. This applies to foreground and background launches. Do not mix it into stdout, forward other Kimi progress/session hints, or claim a fallback when `--fresh` or a normal new session was used.

## Start once, wait, and report

Examples with the full task already in `task`. Keep any supplied model or session controls before the separator. For a proactive continuation, prepend `--resume` in the control arguments even when the task string starts with a literal `--fresh`.

```bash
node "<plugin-root>/runtime/kimi-companion.mjs" rescue --wait -- "$task"
node "<plugin-root>/runtime/kimi-companion.mjs" rescue --background -- "$task"
node "<plugin-root>/runtime/kimi-companion.mjs" rescue --wait --resume -- '--fresh 参数仍解析失败，请继续修复并验证'
```

Start rescue exactly once per task. A host execution handle means that command is still running: wait on the same handle until it exits, without starting another rescue. Use the host's existing execution and waiting tools; the plugin already detaches background jobs, so no extra host background layer is needed.

- Foreground: await that execution's exit, handle any routing notice above, and return only its stdout verbatim.
- Background, start-only delivery: the startup command's exit and job ID mean “started,” not “finished.” Return that ID and show the current host's `status <jobId>` and `result <jobId>` query instructions, then stop without polling.
- Background, final-result delivery: save the returned job ID. Use `status <jobId>` below, waiting with the host's tools between checks until that job is no longer running. Check that original job's evidence below before collecting its result for delivery. Do not implicitly invoke the manual-only status/result skills. Always include the original ID, even if newer jobs exist.

```bash
node "<plugin-root>/runtime/kimi-companion.mjs" status <jobId>
node "<plugin-root>/runtime/kimi-companion.mjs" result <jobId>
```

### Before delivering a background result

`status` changing to completed proves only that the process ended; `result` exiting zero does not prove that Kimi produced an answer. For the original saved ID, locate its record in the target repository root's `.kimi-plugin/jobs.json` and inspect its `outputFile` and `stderrFile` (normally `.kimi-plugin/jobs/<jobId>/output.jsonl` and `stderr.log`). Use the companion's target repoRoot, not the installed plugin directory or a newer job. The `result` command's stderr diagnoses that read command, not the original Kimi execution.

- Look for an actual task answer in the original output and clear failure evidence in that job's stderr. Whitespace, session metadata, and a continuation hint alone are not an answer.
- If the original job clearly failed, report the relevant diagnostic briefly and stop; for authentication failure, point to the current host's setup entry. Do not blindly print whole logs or restart rescue.
- If no answer is available and there is no clear cause, report that the outcome cannot be confirmed from the available evidence. Do not invent success or a specific failure reason.
- With a genuine answer and no clear execution failure, ordinary progress and session hints in stderr are not errors. Collect `result <originalJobId>` and preserve its stdout, including its own continuation hint; do not append the original stderr. These checks do not apply to start-only delivery.

After the required routing notice and background evidence checks, successful foreground execution or result collection ends the workflow: immediately return that invocation's stdout verbatim. Do not add a preface, code fence, summary, verification, cleanup, or other follow-up. Any capture resources must already be cleaned within the capture operation.

If a companion command fails, report its actual captured diagnostic and stop without relaunching. For a missing or unauthenticated CLI, direct the user to the current host's setup entry. Do not report an unreadable result as success.
