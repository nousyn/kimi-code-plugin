# Tasks

## 1. 统一 rescue 入口与委派规则

- [x] 1.1 运行 `npm test` 记录基线，在 `tests/plugin-layout.test.mjs` 将旧代理必须存在的断言替换为不再注册或遗留该代理、rescue 不强制 fork 的检查，保留七个入口和隐式调用策略断言。先运行 `node --test tests/plugin-layout.test.mjs` 确认旧布局因代理仍在而失败。
- [x] 1.2 更新 `skills/rescue/SKILL.md` 的描述及正文，合并两端的委派判断、权限边界、参数与会话处理、后台收取和失败报告。用规格中的直接调用与主动代办场景逐项核对，确保正文没有将所有后台任务一律返回或一律等待。
- [x] 1.3 删除 Claude 清单中的旧代理注册和 `harnesses/claude/agents/kimi-rescue.md`，清理两端 runtime 的重复规则和过期链接，保留各自的路径、命令、权限和等待适配。复跑布局测试并执行 `claude plugin validate .`，核对七个 Skill 可见且无旧代理。
- [x] 1.4 同步 README、`docs/architecture.md`、`docs/installation.md` 和 `docs/verification.md`，说明旧名称迁移、两种返回约定和各宿主的验收范围。检查旧代理名称仅在迁移说明、历史记录或否定断言中出现，当前操作指引不再依赖它。

## 2. 验证 companion 与 Codex 交付行为

> **2026-12-13 · Claude Code 验收范围调整**
>
> Claude Code 已通过清单校验，加载待验插件后可见全部七个 Skill，旧代理未注册。尝试验证隐式委派时，Claude Code 在模型推理前返回 `authentication_failed`（`Not logged in · Please run /login`），尚未调用 Kimi。
>
> 由于本次无法完成 Claude Code 登录，经用户确认，2.2、2.3、2.4、2.6 仅在 Codex 验收。Claude Code 的隐式委派、等待与结果交付、异常处理和只读限制均未实测。此次调整保留 Claude Code 支持，Codex 的验收结果仅适用于 Codex。

- [x] 2.1 在独立临时工作区复用模拟 Kimi 验证 companion 调用，记录工作目录、参数和启动次数。覆盖正文含选项、默认不指定模型、显式模型、续接、有无历史和强制新开，确认真实传参及会话选择符合规格。
- [x] 2.2 在 Codex 干净会话加载待验插件，使用失败用例和两次未解决的排查记录，输入“请独立诊断并修复这个失败用例，只改对应模块”。核对主会话自行选择 rescue，模拟 Kimi 只启动一次、范围符合授权且无转发子代理。保存输入与调用记录，未触发不得判通过。
- [x] 2.3 在 Codex 用延迟完成的模拟 Kimi 检查直接调用默认前台、主动短任务等待、主动复杂任务收取结果。对照直接 `--background` 未要求结果和同时明确要求“完成后把结果给我”，前者返回 ID 及查询方式后无轮询，后者等到同一 job 的结果。核对前台句柄继续等待、后台启动退出不误报完成、存在更新任务时仍按原 ID 取结果且每例只启动一次。
- [x] 2.4 在 Codex 核对缺少任务、Kimi CLI 缺失、Kimi 认证失败和结果不可读时的提示与停止行为。记录实际覆盖、未验证项和失败证据，区分模拟 CLI、真实宿主及真实 Kimi，不能用静态检查替代宿主验收。
- [x] 2.5 执行 `npm test`、`node scripts/bump-version.mjs --check`、`git diff --check` 和 `openspec validate unify-rescue-delegation --strict`，核对变更范围未涉及运行时代码、其他 Skill 或版本号。
- [x] 2.6 在 Codex 验证简单查询和只读分析均不主动委派。再输入“用 rescue 只读分析，不要修改文件”，确认说明可写风险后停止，rescue 启动次数为零、工作区文件不变。
