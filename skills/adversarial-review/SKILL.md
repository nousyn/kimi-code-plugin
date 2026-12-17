---
name: adversarial-review
description: Run a read-only adversarial Kimi review that challenges the design of local git changes
argument-hint: "[--base <ref>] [--background|--wait] [--model <alias>] [--] [focus text]"
disable-model-invocation: true
allowed-tools: Read, Bash(node:*), Bash(git:*), Bash(wc:*), AskUserQuestion
---

## Host execution

Use the current host's execution instructions: [Claude Code](../../harnesses/claude/runtime.md) or [Codex](../../harnesses/codex/runtime.md). Read only the current host's file. Both manifests exist; their presence does not identify the host.

Resolve `<plugin-root>` from this installed skill's location. Use the current invocation's arguments, as described by the host instructions. Keep the target project's working directory when running the companion. For CLI and output details, see the [runtime reference](../../runtime/README.md).

Run an adversarial Kimi review through the companion script. Unlike the `review` skill, this review challenges assumptions, tradeoffs, and failure modes instead of listing bugs.

Core constraint:
- This command is review-only. The review runs against the Kimi Code CLI in `-p` mode, which auto-approves ordinary tool calls, so the read-only constraint is enforced at the prompt level.
- Do not fix issues or apply patches. Your only job is to run the review and return Kimi's output verbatim.

## Arguments and scope

- Scan control arguments from the start. `--base` and `--model` each consume the following value, which cannot start with `--`. A standalone `--` or the first positional argument that is not a flag value ends the control arguments. Only a standalone `--` at that boundary is a separator. Later `--` and flag-like words belong to the focus.
- Use `--base` and `--model` from the control arguments only. Estimate the working tree when there is no control `--base`.
- Keep supplied control flags and their values separate. Prepend any mode flag you add. Keep an existing separator once, and when you have the complete focus as a string, pass it as one argument after that separator or add a separator before it. With separately supplied focus arguments, preserve their order and boundaries. Missing, empty, or whitespace-only focus uses the companion's default.

Execution mode rules:
- Use `--wait` and `--background` from the control arguments only. For example, `adversarial-review --wait -- --background` waits without asking, and `adversarial-review 检查 --background` follows the unspecified-mode flow with focus `检查 --background`.
- If the arguments include the `--background` mode flag, do not ask. Run the background flow. (If both flags are given, `--background` wins — that is also how the companion resolves it.)
- If the arguments include the `--wait` mode flag, do not ask. Run the foreground flow.
- Otherwise, estimate the review size before asking:
  - For a working-tree review, run `git status --short --untracked-files=all` and `git diff --shortstat HEAD`. Untracked files count as reviewable work — and their size is invisible to `--shortstat`, so `wc -l` any untracked files before judging the review tiny. Ignore anything under `.kimi-plugin/` — it is the plugin's own job state, excluded from review.
  - For a base-branch review, run `git diff --shortstat <base>...HEAD`.
  - Recommend waiting only when the review is clearly tiny — roughly 1-2 files and no sign of a broader directory-sized change. In every other case, including unclear size, recommend background: a foreground run blocks this conversation for the whole review (often minutes).
  - If an estimate command fails (e.g. a repository with no commits yet) or the question cannot be asked, skip the estimate/question and use the background flow — it is non-blocking and recoverable via the plugin’s `result` skill.
- Then use the host question mechanism exactly once with two options, putting the recommended option first and suffixing its label with `(Recommended)`:
  - `Wait for results`
  - `Run in background`

Foreground flow with complete focus text in `focus`:

```bash
node "<plugin-root>/runtime/kimi-companion.mjs" adversarial-review --wait -- "$focus"
```

- Return the command stdout verbatim, exactly as-is. Do not paraphrase or add commentary.
- Do not fix any issues mentioned in the review output.

Background flow:
- Prepend `--background` if it is absent from the control arguments. For an automatic background run with literal focus `--base other --wait`, the resulting command is:

```bash
node "<plugin-root>/runtime/kimi-companion.mjs" adversarial-review --background -- '--base other --wait'
```

- Relay the job id, then tell the user: "Kimi adversarial review started in the background. Check the plugin’s `status` skill for progress and `result` for the findings."
- Do not poll for completion in this turn.
