# 双宿主插件架构

## 设计范围

仓库根目录直接作为插件根目录；Claude Code 和 Codex 共用 skills、Kimi 运行时、prompt 和 schema。没有构建步骤、`dist/`、MCP 服务或跨插件依赖。

七个命令及 companion 的 CLI 参数、job 数据格式、会话存储、结果提取和取消机制保持不变。rescue 的委派判断和交付约定统一放在共享 skill；已有运行时问题不在本次变更中修复。

## 加载关系

| 路径 | 读取方与职责 |
| --- | --- |
| `plugin.json` | 通用 Agent Plugins 清单，Codex 使用；身份与版本基准 |
| `.agents/plugins/marketplace.json` | Codex 安装索引，`source.path` 指向仓库根目录 |
| `.claude-plugin/plugin.json` | Claude 插件清单，不登记 rescue 子代理 |
| `.claude-plugin/marketplace.json` | Claude 安装索引，`source` 指向仓库根目录 |
| `skills/*/SKILL.md` | 双端共用的七个功能入口 |
| `skills/*/agents/openai.yaml` | Codex 的 skill 调用策略；不是子代理定义 |
| `harnesses/claude/runtime.md` | Claude 的工具、参数、路径、询问与等待方式 |
| `harnesses/codex/runtime.md` | Codex 的路径、参数、执行与等待映射 |
| `runtime/` | 唯一一份 Kimi 可执行代码、prompt、schema 和运行时参考 |
| `scripts/bump-version.mjs` | 同步和检查版本，不生成插件 |

平台按当前执行环境选择。两份清单同时存在，不能用文件是否存在判断宿主。入口仅加载当前平台的 harness，不把两个平台的工具调用规则一起执行。

Claude 官方建议新插件使用 skills，已有 commands 仍受支持。本项目把七个 commands 转为同名 skills，保留 `/kimi-code:review` 等名称。根 `plugin.json` 采用 OpenAI 当前支持的通用格式，不再增加 `.codex-plugin/` 兼容清单。

## 执行接口

两端统一调用：

```text
node <已安装插件绝对路径>/runtime/kimi-companion.mjs <命令> [参数]
```

skills 负责流程和用户意图，harness 负责将流程映射为当前平台工具，运行时负责实际执行。运行时不接收 `host` 参数，也不分支判断 Claude/Codex。

脚本位置与工作目录分开：从安装位置定位脚本与资源，保持目标项目为执行目录。运行时通过现有 Git 检测确定目标工作区，并在该工作区的 `.kimi-plugin/` 保存状态。两个宿主在同一工作区可查看同一批任务；不同 worktree 各自保存状态。`--resume` 仍延续该工作区最近的 Kimi rescue 会话。

`runtime/lib/`、prompt 和 schema 原样迁移。CLI 仅调整资源根目录，以便从 `runtime/prompts/`、`runtime/schemas/` 读取文件。隐藏的旧 `kimi-cli-runtime` 参考 skill 改为 `runtime/README.md`，由七个入口按需引用。

## 交互兼容

- review、adversarial-review、status、result、cancel 均保留显式调用策略。
- setup、rescue 保留自动发现。两端主会话直接读取共享 rescue skill，不经转发子代理；旧 `kimi-code:kimi-rescue` 调用方迁移到 rescue skill。
- 显式 `--wait` / `--background` 优先，两个标志同时出现时仍由 background 优先。
- review 未给模式时，仍按改动规模询问一次；估算失败或无法询问时用 background。
- 直接调用 rescue 默认前台、新会话。主动委派按任务规模选择模式，只有明确延续 Kimi 工作才补 `--resume`；`--fresh` 优先。模型只在用户提供时透传，控制参数放在任务正文前。
- 显式后台默认仅返回 ID 及查询方式；用户明确要求最终结果时交付要求优先。主动后台代办默认收取结果，始终用原 job ID 调用 companion status/result，不隐式调用手动 Skill、不重复启动。宿主执行句柄继续等待同一次命令；启动命令退出或进程消失不表示成功。
- 简单请求和只读分析不主动委派。显式 rescue 与只读限制冲突时说明可写风险后停止，直到用户解除限制并授权写入。
- 平台权限仍由宿主控制，skill 的工具声明不绕过权限。

## 维护与验证

仅修改平台工具方式时改对应 harness；修改共同流程时改共享 skill；修改 Kimi 执行逻辑时改运行时，并单独验证两个入口。无需维护一套模板生成系统。

rescue 入口迁移先记录测试基线，再用布局断言确认旧代理仍在时失败；统一共享规则、移除代理与重复规则后复跑测试。用独立临时项目和模拟 Kimi 验证 companion，再检查 Claude 的免登录加载及 Codex 的发现与交付行为。具体场景及验证边界见 [验证说明](verification.md)。

规范依据：

- [Claude 插件目录结构](https://code.claude.com/docs/en/plugins/create#plugin-layout)
- [Claude agent 清单路径](https://code.claude.com/docs/en/plugins-reference)
- [OpenAI 插件清单与 marketplace](https://developers.openai.com/plugins/build/plugins)
- [Codex skill 调用策略](https://learn.chatgpt.com/docs/build-skills)
