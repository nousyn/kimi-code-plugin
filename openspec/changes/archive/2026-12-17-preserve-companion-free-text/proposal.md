# Proposal

## Why

1.0.1 即使收到单个完整焦点，也可能把开头的 `--background` 当作执行指令，裁掉首尾空白，或把报告 Schema 填到焦点里的 `{{SCHEMA}}` 处。共用解析器的 `rescue` 还可能误续接历史会话，两个宿主及 atelier 等调用方需要一套可以从安装副本查到、能保留正文的传参约定。

## What Changes

- 在旗标解析阶段支持独立的 `--`，保留两种自由文本命令原有的 flags-first 用法和正文中的字面 `--`。
- 原样传递单个参数中的非空白焦点和任务，继续支持多参数拼接、缺省焦点和空任务拒绝。
- 审查模板只替换原始模板里的占位符，确保范围、焦点和结构化报告定义各就各位。
- 统一 Claude Code 与 Codex 的控制参数判定，补齐安装副本中的 Skill、宿主执行说明、CLI 帮助和示例。用模拟 Kimi 验证实际调用参数，另行验证两个宿主的调用行为。

## Capabilities

### New Capabilities

- `companion-free-text` 定义 companion 的参数分隔、正文保留、审查模板填充和两端可查的调用约定。

### Modified Capabilities

- `rescue-delegation` 明确两端识别显式模式、模型和会话参数的边界，防止正文改变委派方式或续接选择。

## Impact

涉及 `runtime/lib/args.mjs`、`runtime/kimi-companion.mjs`、两份自由文本 Skill、两端 harness、运行说明、README 和测试。现有正常调用继续有效。需要精确保留正文的调用方应在支持新约定的安装副本上使用独立分隔符和一个正文参数。无新增依赖，不改 Kimi CLI、atelier、Git 范围规则、任务存储或结果交付流程。
