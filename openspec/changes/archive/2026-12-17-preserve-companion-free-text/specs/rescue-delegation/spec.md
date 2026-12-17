# Spec Delta

## MODIFIED Requirements

### Requirement: 任务参数及会话续接

两端 SHALL 将控制参数置于任务正文前，保留任务原意及原文，不自行选择 Kimi 模型。主动委派明确延续先前 Kimi 工作时自动续接，用户明确指定的新会话优先。只有在独立分隔符或首个任务位置参数之前的旗标才算显式控制参数。两端补充的模式和会话参数也必须放在该边界之前。

#### Scenario: 区分模型参数和任务文本

- **WHEN** 用户要求修复“解析 --model 参数失败”的问题，却未指定运行模型
- **THEN** 保留正文中的 `--model`，不给 Kimi 指定模型
- **AND** 若用户另行在正文前提供模型别名，仅透传该别名作为模型选择

#### Scenario: 明确延续上次工作

- **WHEN** 主会话主动代办“继续上次 Kimi 的修复”，或用户直接提供 `--resume`
- **THEN** 使用当前工作区最近可用的 rescue 会话，找不到时沿用现有提示并新开会话

#### Scenario: 强制新开

- **WHEN** 用户传入 `--fresh`，即使正文表示继续或同时提供 `--resume`
- **THEN** 新开会话，不复用历史会话

#### Scenario: 任务开头的旗标不触发续接或后台

- **WHEN** 工作区已有可续接的 rescue 会话，在任一宿主直接调用 `rescue --wait -- --resume --background --model other`
- **THEN** 前台新开会话，不指定模型，Kimi 收到完整任务 `--resume --background --model other`

#### Scenario: 任务中的新会话旗标不覆盖显式续接

- **WHEN** 工作区已有可续接的 rescue 会话，在任一宿主直接调用 `rescue --resume --model selected -- --fresh 检查参数`
- **THEN** 续接最近的 rescue 会话，使用模型 `selected`，任务为 `--fresh 检查参数`

#### Scenario: 旧式任务中的续接字样不触发续接

- **WHEN** 工作区已有可续接的 rescue 会话，在任一宿主直接调用未带分隔符的 `rescue --wait 修复 --resume`
- **THEN** 前台新开会话，Kimi 不接收会话参数，任务为 `修复 --resume`

#### Scenario: 主动委派为带分隔符的任务补充续接参数

- **WHEN** 用户已授权继续上次 Kimi 修复，当前工作区最近可续接的 rescue 会话为 S，任一宿主主动委派，已有独立分隔符和单个任务参数 `--fresh 参数仍解析失败，请继续修复并验证`，控制区未指定会话参数
- **THEN** 宿主自动将 `--resume` 放在已有分隔符之前，保留该分隔符且不重复添加
- **AND** Kimi 实际收到 `--session S`，任务与原参数逐字符一致，开头的 `--fresh` 仍为正文
