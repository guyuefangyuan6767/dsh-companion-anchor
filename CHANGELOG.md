# Changelog

本项目遵循 [语义版本](https://semver.org/lang/zh-CN/)（`MAJOR.MINOR.PATCH`）与 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

每个发布版本都打对应的 git tag（`vMAJOR.MINOR.PATCH`），可作为回滚锚点。

## [1.2.3] - 2026-12-25

首个公开发布版本。

### 功能

- **身份自述定点剥离**：16 条中英正则，重点覆盖「你是 AI / DeepSeek / 助手 / 语言模型」「训练数据 / 知识截止 / 上下文窗口」；否定句整句保护，避免误删「你不是 AI」这类约束。
- **非身份指令保留**：`Current date`、`User location`、工具 schema、输出格式与安全指令原样通过。
- **多层防稀释锚**：首锚 + 尾锚 + 按轮次（`anchorEveryTurns`）与字符预算（`compactAfterChars`）触发的分散短锚 + 自述纠偏锚；全部 `interpolate: false`。
- **双端实现**：DeepSeek Harness PC 桌面端 Cordis 原生插件（`lib/`），以及浏览器 / 手机端 MV3 扩展与 Python/JS 同源引擎（`core/`、`extension/`）。
- **链式共存**：段名 `dsh-companion:*` 与 `dsh-heart:*` / `dsh-purge:*` 隔离；`prompt.assemble = wrapped` 优先普通赋值，保留已有 accessor setter 链。

### 关键修复沿革

- v1.2.1：补 `export default { name, inject, apply }`，解决 Cordis 只读 `mod.default` 导致插件未启动。
- v1.2.2：`installGuard` 改为普通赋值优先，避免覆盖 `dsh-purge` 的 accessor setter。
- v1.2.3：与 v1.2.3 恋爱养成插件同步，段序与共存校验稳定。

### 测试与打包

- 4 套离线回归测试（Python + Node）全过；提供 PC 一键安装脚本与手机版 `.tgz` bundle。
