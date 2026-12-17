# Tasks

## 1. 控制参数与正文分界

- [ ] 1.1 在 `tests/args.test.mjs` 增加普通模式和 flags-first 的分隔符用例。用 `node --test tests/args.test.mjs` 确认旧实现误收空旗标，并覆盖正文中间及重复的 `--`、尾部分隔符、前置带值旗标、缺值和原有无分隔符调用。
- [ ] 1.2 修改 `runtime/lib/args.mjs` 的旗标分支及说明，复跑解析器测试，确认只消费控制区的独立分隔符，此后位置参数逐个保留，其他模式和缺值报错符合预期。
- [ ] 1.3 更新 companion 文件头、CLI 帮助与 rescue 用法提示。运行无参数命令和 `rescue --`，核对可选分隔符、可选焦点与必需任务的用法，以及空任务非零退出。

## 2. 实际提示词与执行参数

- [ ] 2.1 复用 `tests/plugin-layout.test.mjs` 的临时仓库和模拟 Kimi，准备有实际差异的 base、工作区变更和可续接会话。对两个命令捕获实际 argv，先复现首尾空白丢失与 Schema 错位，分别核对焦点段、完整报告代码块和 rescue 的整个 `-p` 值。
- [ ] 2.2 修改 `runtime/kimi-companion.mjs` 的判空及模板填充。运行对应集成测试，逐字符比对含缩进、多行、末尾换行、引号、反斜杠、反引号、`$()`、`$&`、`$1` 及重复三种占位符的正文。确认无正文、空字符串、纯空白时保留默认焦点或拒绝 rescue 且无新 job。
- [ ] 2.3 补齐并运行命令级回归，覆盖普通审查、旧式普通焦点、分隔符后以 `--base`、`--model`、`--background` 开头的单参数、工作区与指定 base、显式模型和前后台。核对 diff 指令、模型、退出行为及后台 job ID，按本次 ID 等待模拟输出并检查 `stream-json`。
- [ ] 2.4 用历史 rescue 会话验证正文中的 `--resume` 不触发续接、正文中的 `--fresh` 不取消显式续接。断言模拟 CLI 的任务原文、模型和 `--session`，并确认控制区同时指定 `--fresh` 与 `--resume` 仍新开会话。
- [ ] 2.5 在 `runtime/README.md` 和根 README 写明单参数保真、多参数拼接、空内容规则及 shell 命令替换丢失末尾换行的限制。在临时仓库用模拟 Kimi 跑工作区、指定 base 和 rescue 示例，核对带末尾换行的完整变量及直接 argv 调用。

## 3. 两端 Skill 与集成验收

- [ ] 3.1 更新 `skills/adversarial-review/SKILL.md`、`skills/rescue/SKILL.md` 的参数提示、模式判断、范围与会话选择规则及前后台示例。逐例确认补充参数位于正文边界前，已有分隔符不重复，空任务在宿主侧询问且不启动。
- [ ] 3.2 更新 `harnesses/claude/runtime.md` 和 `harnesses/codex/runtime.md` 的安全引用说明。从独立插件副本的两份 Skill 沿链接核对可找到精确传参示例，运行 `npm test` 确认布局和全部旧、新回归通过。
- [ ] 3.3 在 Claude Code 加载待验插件，经对应 Skill 调用模拟 Kimi，记录宿主传给 companion 的 argv 和模拟 Kimi 收到的参数。按下列样例核对模式、范围、正文和续接行为。
  - 对抗审查覆盖显式前台加字面 `--background`、自动补后台加字面 `--base`、多行特殊正文。旧式 `adversarial-review 检查 --background` 在可估算、可询问时应询问一次，选择等待后前台执行，保留完整焦点。
  - 有历史会话时，直接调用覆盖分隔符后的 `--resume --background --model other`、显式续接加字面 `--fresh`，以及无分隔符的 `rescue --wait 修复 --resume`。最后一例应前台新开会话，任务为 `修复 --resume`。
  - 按 rescue 规格的主动委派场景续接历史会话 S，核对自动补充的 `--resume` 位于唯一分隔符之前，模拟 Kimi 收到 `--session S` 和逐字符不变的 `--fresh` 开头任务。
- [ ] 3.4 在 Codex 经对应 Skill 重跑 3.3 全部样例，含两条无分隔符旧调用和主动补 `--resume`，逐项与规格和 Claude Code 记录比对。任一宿主不可用时保留相应任务未完成并注明缺口，不以直接运行 companion 代替宿主验收。
