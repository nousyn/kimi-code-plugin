# companion-free-text Specification

## Purpose

让 Claude Code、Codex 和直接调用 companion 的程序都能明确区分控制参数与用户正文，完整传输对抗审查焦点和委派任务，避免正文干扰执行方式、审查范围和结构化报告要求。

## Requirements

### Requirement: 控制参数与正文分界

companion SHALL 在仍解析旗标时消费独立的 `--`，其后的每个参数均作为位置参数。对 `adversarial-review` 和 `rescue`，第一个未被旗标消费的普通位置参数也会开始正文，此后不得再解释任何旗标或分隔符。

#### Scenario: 前台焦点以旗标开头

- **WHEN** 有工作区变更，调用 `adversarial-review --wait --`，末尾追加一个焦点参数，分别为 `--base beats --scope`、`--base`、`--model`、`--model=other`、`--background`
- **THEN** 每次都在前台审查工作区，不指定模型，焦点与该参数完全相同

#### Scenario: 真正的控制参数位于分隔符前

- **WHEN** main 与 HEAD 有差异，调用 `adversarial-review --background --base main --model selected -- --wait --base other --model ignored`
- **THEN** 后台审查 `main...HEAD`，使用模型 `selected`，返回本次 job ID，焦点为 `--wait --base other --model ignored`

#### Scenario: 保留正文中的分隔符

- **WHEN** 对任一自由文本命令传入 `检查 -- --background` 或 `-- -- --background`
- **THEN** 正文分别为 `检查 -- --background` 和 `-- --background`，均不触发后台模式

#### Scenario: 分隔符不能补足旗标值

- **WHEN** 审查参数为 `--base -- text` 或任一自由文本命令的参数为 `--model -- text`
- **THEN** 报告对应旗标缺值并非零退出，不启动 Kimi

### Requirement: 保留有效正文和原有空内容行为

companion SHALL 原样保留单个非空白正文参数。多个正文参数按顺序用一个空格连接，保留各参数内部及两端的字符。缺失、空字符串及纯空白正文沿用各命令原有的空内容行为。

#### Scenario: 缩进和特殊字符

- **WHEN** 焦点或任务由单个参数传入，含前导空格、制表符、多行文本、单双引号、反斜杠、反引号、`$()`、`$&`、`$1`、尾随空格及两个末尾换行
- **THEN** Kimi 收到的焦点段或整个 rescue 提示词与原参数逐字符相等，无论是否使用分隔符，只要该参数已进入正文

#### Scenario: 缺少有效焦点

- **WHEN** 工作区有变更，对抗审查未传焦点、只传分隔符、传空字符串或纯空白
- **THEN** 使用已有的默认焦点，仍执行对抗审查

#### Scenario: 缺少有效任务

- **WHEN** 直接调用 companion 的 `rescue` 未传任务、只传分隔符、传空字符串或纯空白
- **THEN** 返回非零退出码和用法提示，不创建任务，不启动 Kimi

### Requirement: 用户文本与模板占位符隔离

审查提示词 SHALL 仅填充原始模板中定义的审查命令、焦点和报告格式，插入的内容均按字面保留。

#### Scenario: 焦点重复引用模板标记

- **WHEN** 对抗审查焦点为 `检查 {{SCHEMA}} {{FOCUS}} {{DIFF_COMMAND}} {{SCHEMA}} 原文`
- **THEN** 焦点段保留全部标记和原文，结构化报告段的指定代码块包含插件定义的完整 JSON Schema
- **AND** 范围指令在工作区模式为 `git diff HEAD`，指定有效基准时为 `git diff <ref>...HEAD`

#### Scenario: 普通审查与原有对抗审查调用

- **WHEN** 对存在差异的目标分别执行 `review --wait` 和 `adversarial-review --wait 检查重试`
- **THEN** 两者均获得正确的范围指令和完整报告 Schema，普通审查不增加焦点段，对抗审查焦点为 `检查重试`

### Requirement: 两端使用一致的正文边界

Claude Code 与 Codex 的 Skill SHALL 在选择执行模式、估算审查范围和组织命令前识别相同的参数边界。安装副本中的 Skill 和引用的运行说明 SHALL 说明如何分开传递控制参数、独立分隔符及单个完整正文参数。

#### Scenario: 两端判断审查模式

- **WHEN** 任一宿主收到 `adversarial-review --wait -- --background`
- **THEN** 前台等待，不询问模式，不改为后台，实际焦点为 `--background`

#### Scenario: 旧式焦点中的后台字样不指定模式

- **WHEN** 工作区有变更，范围估算和询问均可用，任一宿主收到未带分隔符的 `adversarial-review 检查 --background`
- **THEN** 宿主按未指定模式的流程询问一次，用户选择等待后前台执行，焦点原样为 `检查 --background`

#### Scenario: 宿主补充控制参数

- **WHEN** 宿主收到 `adversarial-review -- --base other --wait` 并按原有规则选择后台
- **THEN** 依据工作区估算范围，将后台旗标放在分隔符前，完整保留焦点 `--base other --wait`

#### Scenario: 外部调用方查阅已安装插件

- **WHEN** 调用方只读取安装副本中的相应 Skill 和其引用说明
- **THEN** 可找到工作区与指定 base 的前台对抗审查、rescue 任务的精确传参示例，并可区分单参数保留原文与多参数拼接的效果
