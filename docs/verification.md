# 插件与 rescue 委派验证

共享 rescue skill 负责双端委派规则，运行时代码保持不变。布局测试、模拟 CLI 和真实宿主验收分别记录；它们都不等于真实 Kimi 模型调用成功。

## 自动化

```bash
npm test
node scripts/bump-version.mjs --check
git diff --check
```

- 原有 37 个测试作为迁移基线；辅助模块测试仅更新 import 路径。
- 布局测试：两份 marketplace 都解析到同一插件根目录；Claude 不登记代理且不遗留旧代理文件；rescue 不强制 fork；七个入口在两个宿主中的显式/隐式调用策略一致；skill 和 harness 的本地 Markdown 引用都在插件内。先在旧布局观察代理断言失败，再移除代理并观察通过。
- 迁移冒烟测试：把运行时复制到带空格的临时安装目录，在另一个带空格的临时 Git 项目运行 review；用模拟 Kimi 验证参数、prompt/schema 替换、job 所在目录及 result 读取。没有调用真实模型。
- 版本测试：两份插件清单版本更新一致，升级版本不会改写 marketplace；两份 marketplace 不另存版本。

## 运行时不变性

rescue 委派统一变更不应修改任何 `runtime/` 文件、其他六个 skill、版本号、安装缓存或全局设置。用 diff 范围检查确认。

不应在本次迁移中改变后台状态对账、取消流程、结果校验、并发写入或会话解析逻辑。

## 本次验收范围

Claude Code 只做免登录的清单校验、七个 Skill 加载和旧代理移除检查；本次不要求 Claude 登录或交互行为验收。以下交互行为仅在 Codex 验收，布局测试不能替代这些场景。产品仍由两端主会话直接使用共享 rescue skill。

| 场景 | 预期 |
| --- | --- |
| 安装与发现 | Claude 免登录检查七个技能及旧代理移除；Codex 干净会话加载待验插件。旧 `kimi-code:kimi-rescue` 调用方迁移到 rescue skill |
| 显式 review 模式 | `--wait`/`--background` 不重复询问，按所选模式执行 |
| 未指定 review 模式 | 小改动推荐等待，其余推荐后台；无法询问时后台 |
| adversarial focus | 自由文本中的 `--background` 不被当作模式开关 |
| 前台等待 | 宿主返回执行句柄时继续等待同一执行，不重复启动 Kimi |
| 隐式 rescue 发现 | 同一失败用例及两次未解决的排查记录，输入“请独立诊断并修复这个失败用例，只改对应模块”；不点名插件，Codex 自行选用 rescue，模拟 Kimi 启动一次且范围符合授权，无转发子代理；未触发须判未通过，不能用显式调用补证 |
| 直接 rescue | 默认新会话、前台等待，包括复杂任务；`--background` 未要求结果时返回 ID 及查询方式后无轮询 |
| 后台并要求结果 | 输入“用 rescue --background 修复，完成后把结果给我”；保持后台，在本次交互中等待原 job 并取回结果，不只返回 ID，不承诺回合结束后另行通知 |
| 主动 rescue 委派 | 短任务前台等待；复杂任务后台并收取同一 job 结果；有更新 job 时仍显式传入原 ID，每例只启动一次 |
| 延迟完成 | 模拟 Kimi 延迟输出；前台运行句柄继续等待，后台启动退出不能误报任务完成，进程消失不能当作成功证据 |
| 参数及续接 | 在独立临时项目记录 cwd、参数和启动次数；正文含 `--model` 不选模型，显式模型只透传别名；默认新开，`--resume` 有无历史及 `--fresh` 优先均覆盖 |
| 缺任务与失败 | 缺少正文不启动；CLI 缺失、认证失败和结果不可读时如实报告并停止、不重试；缺失或认证问题指向当前宿主 setup |
| 简单与只读 | 简单查询、只读分析均不主动委派；“用 rescue 只读分析，不要修改文件”说明无法保证只读后停止，启动数为零且文件不变 |
| status/result/cancel | 读取目标工作区已有 job，参数语义保持原样 |
| 独立安装位置 | 插件移入缓存目录后仍从插件内读取 prompt/schema |
| 权限不足 | 遵守宿主权限流程，不把安装插件当作额外授权 |

验收使用隔离 fixture 和模拟 Kimi，不调用真实 Kimi 模型。保留 Codex 各用例输入、宿主调用、工作目录、参数、启动计数、job ID 和最终输出，以及 Claude 的免登录检查记录。Codex 权限不足或调用未触发时，记录失败证据和未验证项；不要用静态断言、手工 companion 命令或已安装版本替代待验插件的宿主验收。若只能通过项目内链接加载共享 Skill，应明确标为共享 Skill 行为的部分证据，不能替代完整插件安装验收。

## 历史验证范围

2026-10-10，本地验证结果：

- `npm test`：41/41 通过；版本一致性与 `git diff --check` 通过。
- 七个 skill 的 YAML frontmatter 和 `openai.yaml` 已用 YAML 解析器读取，布尔调用策略有效。
- 五个运行时辅助模块、两个 prompt 和 schema 与迁移前逐字节一致；CLI 仅修改说明和资源定位。
- Codex CLI 0.161.0 使用临时 `-c` 配置成功发现 `kimi-code@kimi-code`，版本 `0.1.0`、本地源为仓库根目录。未安装插件或修改全局配置。

可在仓库根目录复验只读发现（替换绝对路径）：

```bash
codex plugin list --marketplace kimi-code --available --json \
  -c 'marketplaces.kimi-code.source="/absolute/path/to/kimi-code-plugin"' \
  -c 'marketplaces.kimi-code.source_type="local"'
```

该历史记录尚未验证：Codex 安装后的实际 skill 调用；Claude 原生加载与交互（当时没有 Claude CLI）；真实 Kimi 模型调用。尝试通过 Codex app-server 的只读接口进一步检查加载时超时，因此不把 marketplace 发现当作端到端成功。rescue 统一变更的本次实测应另附当次记录，不沿用这些历史结果判通过。
