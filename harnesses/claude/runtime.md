# Claude Code execution

These instructions apply only when Claude Code is the current host. Shared skills define the workflow; this file maps it to Claude tools.

- The plugin root is `${CLAUDE_PLUGIN_ROOT}`. The companion is `runtime/kimi-companion.mjs` under that root. The root also contains this file and the shared `skills/` directory.
- Run the companion through `Bash`, with the target project as the working directory. Do not change into the plugin directory to find the script.
- Use the slash-command arguments that Claude Code supplies with the current skill invocation. Preserve their token boundaries and the original task or focus. Find the control boundary as specified in the shared skill before choosing mode, scope, or session. Prepend any added controls and keep the user's separator if it already marks that boundary.
- In `Bash`, quote the companion path and each literal argument independently. With the complete text already held in a variable, use `-- "$focus"` or `-- "$task"`. For literal shell arguments, use single-quote encoding and represent an embedded single quote by closing the quote, adding `"'"`, and reopening the single quote. Pass a multiline body as one argument, including any trailing newlines. Avoid shell command substitution for text read from a file. Passing text through a child process argument array avoids shell parsing. See the [exact text examples](../../runtime/README.md#passing-focus-and-task-text).
- When a shared skill asks for a choice, use `AskUserQuestion`. Use the skill's fallback when the tool is unavailable.
- A foreground run must be awaited through the host's execution tools until the companion exits. A tool timeout or background execution handle is not completion and is not permission to start another job. The plugin's explicit `--background` mode returns a job ID instead.
- If the current execution tool merges stdout and stderr, use the shared rescue skill's [capture procedure](../../skills/rescue/SKILL.md#capturing-companion-output) for rescue and its result collection; use separate tool fields directly when available.
- Preserve the skill frontmatter's `disable-model-invocation` and `allowed-tools` settings. User instructions and host permissions take precedence over plugin guidance.
- Show continuation commands as `/kimi-code:setup`, `/kimi-code:status`, `/kimi-code:result`, etc.

Example (replace the arguments with the user's actual tokens):

```bash
node "${CLAUDE_PLUGIN_ROOT}/runtime/kimi-companion.mjs" review --base main --background
```
