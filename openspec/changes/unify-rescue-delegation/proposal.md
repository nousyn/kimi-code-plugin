# Proposal

## Why

Claude Code 同时提供可隐式调用的 rescue Skill 和只负责转发的子代理，Codex 又在宿主指令中维护一份委派规则。把决策集中到共享 Skill，能让两端按同一约定启动和收取 Kimi 任务，也让后续宿主接入无需具备原生子代理能力。

## What Changes

- **BREAKING** 移除 Claude 插件注册的 `kimi-code:kimi-rescue` 子代理及其定义。按名称指定该代理的调用方改用现有 `/kimi-code:rescue` Skill，七个 Skill 入口均保留。
- 由两端主会话直接调用共享 rescue Skill。补全可发现的适用场景，统一可写权限边界、模式选择、会话续接、参数转发和结果回传。
- 保留两种返回约定。用户直接要求后台启动时默认返回 job ID。用户同时要求收取最终结果，或主会话主动选择后台代办时，主会话负责等待并取回同一任务的结果。
- 保留现有 companion、CLI 参数、job 存储及后台运行机制。无需新增通知服务、任务管理脚本或其他宿主适配。

## Capabilities

### New Capabilities

- `rescue-delegation` 规定 Claude Code 和 Codex 主会话如何发现、调用和完成 Kimi rescue 委派。

### Modified Capabilities

## Impact

涉及 Claude 清单与子代理文件、共享 rescue Skill、两端 harness、插件布局测试及安装、架构与验证说明。Claude 主会话将承担原先由子代理执行的等待和结果收集，失去该代理独立的上下文及完成通知。既有 Kimi 会话和 job 无需迁移，其他六个 Skill 的调用策略不变。
