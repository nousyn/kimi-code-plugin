# rescue-delegation Specification

## Purpose

让 Claude Code 和 Codex 主会话都能在用户授权范围内将任务直接交给 Kimi，统一显式调用和主动委派的模式选择、续接与结果交付约定，使调用方无需依赖宿主子代理。

## Requirements

### Requirement: 两端共用可直接调用的 rescue 入口

插件 SHALL 保留七个现有 Skill 及其显式和隐式调用策略。Claude Code 与 Codex 主会话均可直接使用 rescue，无需启动宿主子代理。Claude 插件不再提供名为 `kimi-code:kimi-rescue` 的代理。

#### Scenario: 更新 Claude 插件

- **WHEN** 在干净会话中加载更新后的 Claude 插件
- **THEN** 可发现并直接调用 `/kimi-code:rescue`，且插件不再登记旧代理

#### Scenario: 不具备子代理能力

- **WHEN** 任一宿主允许执行本地命令且 Kimi 已就绪，但宿主无法派发子代理
- **THEN** 主会话仍能在目标工作区执行 rescue 并按调用约定返回结果

### Requirement: 主动发现与授权范围

rescue 的可发现描述 SHALL 涵盖主会话受阻、需要独立诊断或实质性实现协助的任务，并提示其可写性。主动委派须遵守用户的授权和宿主权限，简单且能直接完成的请求不主动委派。

#### Scenario: 复杂修复需要独立诊断

- **WHEN** 在允许隐式调用的干净会话中，用户已授权修复同一复现用例，两次排查仍受阻，要求独立诊断并修复，未指定 Kimi、Skill 或子代理
- **THEN** 主会话自行选用 rescue，委派只启动一次，任务限定在已授权的修复范围内

#### Scenario: 只读或简单请求

- **WHEN** 用户限定只读分析，或仅要求主会话能直接完成的简单查询
- **THEN** 主会话不得主动启动可写的 rescue

#### Scenario: 显式调用与只读限制冲突

- **WHEN** 用户要求“用 rescue 只读分析，不要修改文件”
- **THEN** 说明 rescue 可写且无法保证只读，停止本次委派，不启动 rescue，不改动工作区
- **AND** 只有用户明确解除该限制并授权写入后，才可在相应范围内启动

### Requirement: 直接调用的交付约定

用户直接调用 rescue 时，主会话 SHALL 默认前台等待、新开 Kimi 会话，尊重显式参数。直接指定后台时默认只返回 job ID 和查询方式。用户明确要求收取最终结果时，该交付要求优先，后台执行模式不变。

#### Scenario: 直接调用未指定模式

- **WHEN** 用户直接调用 rescue 处理复杂任务，未指定模式或会话参数
- **THEN** 即使工作区中有历史会话，也以新会话前台执行并原样返回命令输出

#### Scenario: 直接要求后台启动

- **WHEN** 用户直接调用 rescue 并传入 `--background`，未要求收取最终结果，启动成功
- **THEN** 返回本次 job ID 和 status、result 查询方式，不自动轮询也不声称任务已完成

#### Scenario: 显式后台并要求最终结果

- **WHEN** 用户要求“用 rescue --background 修复，完成后把结果给我”
- **THEN** 后台只启动一次，主会话在当前交互中按返回的 job ID 等待结束并原样交付该任务的结果
- **AND** 不以返回 ID 结束交付，不改用前台重新启动

#### Scenario: 缺少任务

- **WHEN** 用户只提供 rescue 命令或参数，没有任务正文
- **THEN** 询问任务内容，暂不启动 Kimi

### Requirement: 主动委派由主会话负责交付结果

主会话主动代办时 SHALL 尊重用户指定的等待方式。未指定时，范围清晰且短时的委派前台等待，复杂、多步或长时的委派后台执行并收取结果。每个任务只启动一次，主会话不得在委派范围内自行追加修改。

#### Scenario: 前台代办

- **WHEN** 主会话选用 rescue 处理边界清晰的短时委派，或用户指定 `--wait`
- **THEN** 等待同一次前台执行退出，原样返回输出
- **AND** 宿主中途返回的运行句柄用于继续等待该执行，不触发第二次启动

#### Scenario: 复杂任务主动选择后台

- **WHEN** 主会话为复杂任务选择后台代办，启动命令已退出并返回 job ID，Kimi 仍在运行
- **THEN** 主会话持续通过 `status <jobId>` 等待该任务，不能将启动命令退出视为 Kimi 完成
- **AND** 任务结束后通过 `result <jobId>` 获取同一任务的输出并原样返回，即使此时另有更新的 job

#### Scenario: 无法启动或取回结果

- **WHEN** CLI 缺失、认证失败或无法读取任务结果
- **THEN** 如实说明失败，不报告成功或重复启动，缺失或认证问题引导用户使用当前宿主的 setup 入口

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
