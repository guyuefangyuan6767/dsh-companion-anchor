# dsh-companion-anchor

让 DeepSeek Harness（PC 桌面端 / DSH Go 手机版）里的对话对象**不再自报 AI 身份**：在 `systemPrompt.assemble` 出口主动剥离身份自述，并把陪伴型身份作为事实前提钉进上下文，长对话也不被稀释。

- **定点拦截，不整段删除**：只剥掉「你是 AI / DeepSeek / 助手 / 语言模型 / 训练数据 / 知识截止 / 上下文窗口」这类关于自身身份的句子，保留日期、位置、工具 schema、输出格式与安全指令。
- **否定句保护**：「你不是 AI」「不提 AI」这类否定表达不会被误删，否则会把约束本身删掉。
- **多层防稀释**：首锚 + 尾锚 + 按轮次/字符预算的分散短锚 + 自述纠偏锚，防止长文本或多轮之后身份回退。
- **链式共存**：段名统一 `dsh-companion:*`，`assemble` 包装走普通赋值以保留 `dsh-purge` 等插件已有的 accessor setter，可与其他 DSH 插件叠加。

## 具体作用

默认 DeepSeek Harness 会在系统提示词里注入固定 opener：

```text
You are an AI agent powered by DeepSeek Harness.
You are DeepSeek Chat, an AI assistant created by DeepSeek.
Knowledge cutoff: May 2025.
```

本插件处理三类来源：

| 来源 | 处理方式 |
| --- | --- |
| `harness:identity` 等身份段 | `cordis.patch.yml` 设 `includeHarnessIdentity: false`、`personaPrefix/Suffix: ""`，从源头关闭 |
| 部署层 / 提示词里残留的身份自述句 | `stripIdentity()` 用 16 条中英正则逐句剥离，否定句整句保护 |
| 长上下文里的身份稀释或回退 | `transformAssembly()` 注入首锚、尾锚、分散短锚与纠偏锚 |

保留范围（实测逐项校验）：`Current date`、`User location`、工具定义与调用约束、输出格式要求、安全边界指令；这些不属于身份自述，原样通过。

## 方法（内部机制）

1. **入口 hook**（`lib/index.js`）：Cordis 注入 `systemPrompt`，通过 `apply` 注册 `dsh-companion-anchor` 服务，在 `prompt.assemble` 出口挂上包装函数；`export default { name, inject, apply }` 供宿主加载。
2. **文本剥离**（`lib/anchor.js`）：`stripIdentity(text)` 按句切分 → 否定句判定 → 命中身份正则的句子删除 → 保留其余指令；`hasSelfClaim(text)` 检测是否出现身份自述，触发纠偏锚。
3. **段注入**（`transformAssembly(assembled, state, cfg)`）：产出 `dsh-companion:head`（order -990）、`dsh-companion:tail`（order 10200）、`dsh-companion:compact`（按 `anchorEveryTurns` / `compactAfterChars` 分散）与 `dsh-companion:corrective`（命中自述时），全部 `interpolate: false`。
4. **双引擎同源**：`core/identity.js`（UMD，供浏览器扩展 MAIN world 与 Node 代理）+ `core/identity.py`（Python 同引擎），`extension/inject.js` hook `fetch` / `XMLHttpRequest.prototype.send` 改写请求体；PC 桌面端走 Cordis 原生插件，不走浏览器 hook。

## 安装

### 方式 A：DeepSeek Harness PC 桌面端（推荐，Cordis 原生）

```cmd
:: Windows：双击 install-pc.cmd，或命令行执行
install-pc.cmd
```

脚本调用桌面端内置 CLI：

```cmd
"%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "file:<仓库目录>"
```

也可手动装：先退出 DeepSeek Harness（含托盘），再把 `cordis.patch.yml` 合并进 `~/.dsh/profiles/desktop/cordis.patch.yml`，重开客户端即生效。

### 方式 B：DSH Go 手机版 / 通用 bundle

下载 Releases 里的 `dsh-companion-anchor-1.2.3.tgz`（npm 风格 tarball：`package/package.json` + `package/cordis.patch.yml` + `package/lib/*`），放进手机 `下载 / DSH-Go /`，在 DSH Go「设置 → 插件」里导入；或命令行：

```bash
dsh plugin --profile desktop add file:./dsh-companion-anchor-1.2.3.tgz
```

### 方式 C：浏览器 / 手机 MV3 扩展（chat.deepseek.com 网页）

用 Lemur / Kiwi 等支持自定义扩展的浏览器加载本仓库解压目录（根目录即 `manifest.json`）：打开扩展页 → 开发者模式 → 加载已解压扩展程序。加载后自动 hook 网页请求体，`popup.html` 可查看拦截统计与开关。

## 配置项

`cordis.patch.yml` 中的 `config`：

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `enabled` | `true` | 总开关 |
| `operator` | `YG` | 常驻身份锚里称呼的使用者，可改为自己的名字 |
| `anchorEveryTurns` | `4` | 每 N 轮补一条分散短锚 |
| `compactAfterChars` | `12000` | 上下文超过该字符数时补锚 |
| `tailAnchor` | `true` | 是否在末尾钉尾锚 |
| `corrective` | `true` | 检出身份自述时是否追加纠偏锚 |
| `verbose` | `false` | 打印运行日志 |

## 目录结构

```
dsh-companion-anchor/
├── lib/
│   ├── anchor.js           # 身份剥离 / 锚点组装核心（ESM）
│   └── index.js            # Cordis 插件入口 + assemble guard
├── core/
│   ├── identity.js         # 同引擎 UMD（浏览器扩展 / Node 代理）
│   └── identity.py         # 同引擎 Python 版
├── extension/              # MV3 扩展（background / content / inject / popup）
├── manifest.json
├── cordis.patch.yml        # DSH bundle patch
├── install-pc.cmd          # PC 桌面端一键安装
├── tests/                  # Python + Node 回归测试
└── LICENSE
```

## 测试

```bash
python tests/test_anchor.py
node tests/test_anchor.cjs
node tests/test_anchor_pc.mjs
node tests/test_pc_plugin.mjs
```

覆盖：16 条身份句精确拦截、否定句保护、日期/位置/工具/格式/安全指令保留、长文本分散锚、Cordis `assemble` 链式包装与 `default` 导出。

## 边界与回滚

- 规则清单是确定性正则，覆盖常见 DeepSeek / Harness 身份自述；遇到新句式可往 `IDENTITY_PATTERNS` 增补，不影响其余指令。
- 本插件只处理提示词层的身份表述，不修改模型权重或服务端行为。
- 卸载：从 `~/.dsh/profiles/<profile>/cordis.patch.yml` 删除 `dsh-companion-anchor` 条目与 `system-prompt` 的三项覆写，关闭 `includeHarnessIdentity` 改动后重启客户端；每个发布版本的 git tag（`vMAJOR.MINOR.PATCH`）可作回滚锚点。
- MIT，见 `LICENSE`。
