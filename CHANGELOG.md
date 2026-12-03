# Changelog

## 0.5.9 (2026-12-03)

- 修复「产物只给文件名也能过门」的两类漏判（用户 2026-12-03 报，实测复现率 6/8）：
  - **行内代码里的路径对判定核不可见**：`maskCode()` 为了抹掉代码块，把行内代码 `...` 也一并抹成空白，
    而模型最常用的写法恰恰是「反引号包路径」→ 一律漏判。新增 `findDeliveryLeaks()` 改用
    `maskCode().text`（只抹围栏块、保留行内代码），并把每段反引号内容整体当一个 token（否则
    `E:\\工作 目录\\结果 表.xlsx` 会被空格切碎误判）。
  - **裸文件名永远 ignore**：`classifyToken()` 对不含 `\\` 或 `/` 的 token 直接返回 `ignore`。新增交付语境判定：
    只有清单项（`- ` / `1. ` 且带冒号）、表格行、或含交付动词的行才要求绝对路径；
    讨论性提及（「命名建议写成 `case-120rpm.cas.h5`」这类示例句）自动跳过。
- 交付动词词表补 12 个最常用说法：已创建 / 创建了 / 已写入 / 写进了 / 新建了 / 已保存 / 保存在 / 存到了 /
  放在 / 已生成 / 已导出 / 导出到 / 已落盘 / 落盘在（原来只有「产物 / 交付 / 截图 / 生成 / 导出」，
  于是「文件已创建：a.txt」这种最常见叙述句直接放行）。
- 表格行语境修正：原先只回看「上一行也是表格行」，遇到「产物清单：」这种标题行就断链 →
  改为回溯到本表格块首行、再看上方 2 行的说明文字；`filterDeliveryOnly()` 同步同一口径。
- 新增 `filterDeliveryOnly()`：回复正文专用二次过滤。仓库源码/配置类提及（`lib/x.js`、`locale/zh.json`、
  `docs/a.md`、`pnpm-workspace.yaml`）与通配符（`./locale/*.json`）不算交付物，避免汇报源码改动被误拦。
- 新增 `isRepoDoc()`：`README / CHANGELOG / LICENSE / package.json` 等仓库自带文件视为源码提及。
- 回归：19 条判据样本（10 应拦 / 9 应过）全部通过，误拦 0；8 条真实交付写法 8/8；
  最近 25 个会话 1,101 段真实回复正文 A/B —— 原版拦 2 段（0.2%），本版拦 45 段（4.1%），
  新增捕获 56 个 token，唯一「反而放过」的 3 个均为仓库文件（故意放过）。
- 附回归脚本 `test/path-gate-regress.mjs`（19 条样本，可直接 `node test/path-gate-regress.mjs` 自检）。

## 0.5.8 (2026-11-25)

- 修复「输入框里的路径文字一点就跳侧边栏」：从正文或右键菜单复制进聊天输入框的文字，鼠标划过去变手型、
  点一下被跳转、右键弹的是本插件菜单，想改字 / 定位光标全被抢走（用户 2026-11-25 报的 bug）。
- 修法：新增输入区识别闸门 `inEditZone(target)`（`editNodeOf` → `closest('textarea,input,select,[role="textbox"],[contenteditable],[data-lexical-editor],.ProseMirror')`
  + `isContentEditable` 兜底），在四条事件链上统一放行：
  - `mousemove`：进输入框当场收摊（不点节流、不变手型、清掉悬停高亮）；
  - `click`：不解析、不请求、不跳侧边栏，修饰键（Alt 复制路径 / Shift 系统打开）也不抢；
  - `contextmenu`：整条让给系统 / 宿主的原生编辑菜单（粘贴、剪切、拼写检查）；
  - 悬停延迟回调 `hoverProbe` 再读一次现场（40ms 内可能已经移入/移出），避免异步回来的高亮画在输入框上。
- 同时收紧 `findComposer()`：「添加到对话框」候选必须真的在可编辑区里（`[role="textbox"]` 之类可能只是只读渲染层）。
- 边界不变：正文（只读区）里点路径照旧跳侧边栏，芯片 / 交付卡片照旧归宿主；这次只改「可写区不做链接」这一条。

## 0.5.7 (2026-11-13)

- 修复「在浮窗中打开」点了没反应（宿主静默丢弃，不是报错）。
- 根因：拿会话 id 的写法错了两层 —— 判的是 `sidebar.mounted.get()`，而宿主 Signal 的取值方法是
  `getSnapshot()`；即便取到，读的也是 `m.sessionId`，而 `getSnapshot()` 返回的就是会话 id 字符串本身
  （宿主源码 `const sessionId = this.mounted.getSnapshot()`）。两处都落空后代码退回「会话列表里第一个带
  cwd 的会话」，那多半是历史会话；`openResourceIn` 内部 `actionsFor(sid)` 取不到就静默什么都不做。
- 修法：新增 `currentSid()`，按 `mounted.getSnapshot()` → `mounted.get()` → 字符串形态 → 列表兜底 四级取值；
  侧栏与浮窗共用。浮窗再加一次 320ms 幂等补投（宿主对已开文件是「揭示」语义，重复调用无害）。
- 侧栏一直能用是因为 `openResource(addr)` 不带 destination，走 `place()` 落到当前 pane，不查 `actionsFor`。

## 0.5.6 (2026-11-13)

- **修复：0.5.5 重启后仍然失效**。0.5.5 把 index-inject 兜底默认关掉，但实测重启这一轮
  （runId `1fc70f38`）renderer 零 error、`client fallback: ... armed` 日志也消失、
  可 `CLIENT-ALIVE ping` 仍出现两次，且右键功能依旧没绑上 —— 说明宿主 `dsh.client` 这一条
  通道在本机并不可靠，而另一条仍会投递。
- 改为从根上消除 duplicate：`client.js` 在 `__ModuleLoader__.load(...)` **之前**加脚本级
  幂等守卫 `window.__dshArtifactLinkerV1_BUNDLE__`。第二份脚本执行时直接不注册 factory。
- index-inject 兜底**恢复默认开启**（`clientFallback: false` 可显式关闭），双通道共存无害。
- 守卫改为「先确认 `window.__ModuleLoader__` 就绪、`load()` 成功返回后才置位」：若第一份脚本在 loader 尚未加载时到达，直接跳过且不置位，把机会留给后到的通道；旧写法「先置位再 load」会因一次 TypeError 把标记永久置 true，导致客户端再也不注册。
- 侧栏打开回退到 0.5.3 的老接口 `openResource(addr)`（0.5.4 改优先 `openResourceIn` 后用户实测点不开），`openResourceIn` 仅作回退；浮窗仍走 `openResourceIn(..., { destination: "float" })`。
- 升级方式：`lib/index.js` 与 `lib/client.js` 都改了 → **彻底退出 DSH 再启动**。

## 0.5.5 (2026-11-13)

- **修复：右键功能大面积失效（根因 = 客户端 bundle 被执行两次）**。宿主日志实测两次
  `Uncaught Error: client-modules: duplicate factory registration for "dsh-artifact-linker"`
  （`2026-11-13T02:53:10Z`、`2026-11-13T04:06:23Z`），客户端模块链当场中断，右键接管与
  胶囊等后续注册全部没绑上 → 用户看到「右键很多功能没反应、在侧边栏打开打不开」。
  成因：0.5.3 新增的 `webserver/index-inject` 兜底与宿主 `dsh.client` 通道同时投递同一份
  bundle；`GUARD` 幂等保护在 `apply()` 内，而 duplicate 在 `__ModuleLoader__` 注册
  factory 阶段就抛了，根本来不及生效。
- 兜底改为**默认关闭**，仅当 `cordis.patch.yml` 里显式配置 `clientFallback: true` 才注入；
  `/client.bundle.js` 路由与 `/client-alive` 探针保留，应急通道仍可用。
- 升级方式：本改动在宿主半边（`lib/index.js`）→ **需彻底退出 DSH 再启动**，之后 `Ctrl+Shift+R`。

## 0.5.4 — 2026-11-13

### 修复：「在浮窗中打开」每次都失败

- **根因**：`openFloating()` 用的是 `window.open(addr, "_blank", "width=960,height=720,noopener,noreferrer")`。
  在 Electron 宿主里这条路径**必然拿不到窗口**：①宿主对 `window.open` 有 `setWindowOpenHandler`
  管控；②`dsh-resource://` 是宿主自定义协议，独立 BrowserWindow 没有对应 protocol handler，
  即便弹出来也是白屏。所以每次点「在浮窗中打开」都只走到那句失败提示。
- **修复**：改走宿主官方浮窗通道
  `sidebarRight.openResourceIn(sessionId, address, { destination: "float" })`
  —— asar 实测宿主自己的右键菜单「在浮窗中打开」就是这么调的
  （`ctx.sidebarRight.openResourceIn(sessionId, fileAddressFor(...), { destination })`）。
  宿主没有该能力时回退 `openResource(addr, { destination: "float" })`，两者都不可用才返回失败。
- **顺带**：「在侧栏打开」也改为优先走 `openResourceIn(..., { destination: "sidebar" })`，
  落点由插件明确指定、不再靠宿主猜；老接口 `openResource` 保留为兜底。
- **失败提示**从「可能被弹窗拦截」改为「宿主未提供浮窗能力或当前会话未就绪」，因为原因已经变了。
- **生效**：客户端改动 → Ctrl+Shift+R 硬刷新即可（本次未动宿主 `lib/index.js` 的业务逻辑）。

## 0.5.3 — 2026-11-13

### 修复：右键接管整体失效（正文文件芯片只弹宿主官方菜单）

- **根因**：0.5.2 为解决「declared inject 卡住 web boot」，把 `sidebarRight` 的服务检查挪进
  `apply()` 开头，取不到就 `return`。结果该服务一旦缺失或晚到，整个客户端**一连都不挂** ——
  右键监听、浮动胶囊、点击接管全部没绑定，用户右键正文文件芯片只看到宿主官方菜单
  （在侧边栏打开 / 在浮窗中打开 / 在文件夹显示 / 使用默认应用打开 / 复制文件路径 / 另存为…），
  表现即「插件失效」。`sidebarRight` 实际只影响「在侧栏打开」这一项，`openInSidebar()`
  自己已有 `if (!sidebar || typeof sidebar.openResource !== "function") return false` 的降级。
- **修复 1**：`apply()` 不再因 `sidebarRight` 缺失而中止，直接挂载。
- **修复 2**：`chipPathAt()` 增加 `textContent` 兜底。宿主给芯片的 `title` 只在 `src` 为空时
  才写入（实测 asar：`title: src === undefined ? file.path : void 0`），宿主补上 `src` 后
  `title` 为 `undefined` → 旧版在此 `return null` → 不抢。截断文本（含 `…` / `...`）不认，
  避免拿半截路径去打开文件。
- **修复 3**：新增客户端 bundle 兜底投递 —— 宿主侧 `/dsh-artifact-linker/client.bundle.js`
  直接吐 `lib/client.js`，并通过 `webserver/index-inject` 往 `<head>` 插 `<script src>`。
  即使 DSH 的客户端 module graph 整包跳过本插件也能加载（client.js 有 GUARD 幂等保护）。
- **新增可观测性**：`/dsh-artifact-linker/client-alive` 探针，`apply()` 一到就 ping 一次；
  宿主日志出现 `dsh-artifact-linker: CLIENT-ALIVE ping received from browser` 即证明
  客户端确实加载并执行了。
- **生效**：彻底退出 DSH 再启动（宿主 `lib/index.js` 与客户端 `lib/client.js` 都改了，
  只按 Ctrl+Shift+R 不够）。

## 0.5.2
- 启动稳定性：服务从 declared inject 移除（避免 pending 卡住 web boot），改为安全取值器 __safeSvc 加最多 30s 轮询。

## 0.5.1
- 框架缓存修复：sidebarRight 改为软等待（最多 30s），不再卡住启动。

## 0.5.0 — 2026-11-10

### 强制绝对路径：从「提示词提醒」升级为「代码级硬门」（两层）

**问题**：本插件此前**只注入一段提示词**（`ctx.systemPrompt.section`）。全文件检索 `onMessage` / `messageHook` / `postProcess` / `rewrite` / `intercept` 等一律无命中 —— 也就是说模型不遵守时，插件**没有任何能力阻止**。用户实测反馈：规则每轮都在注入，但路径该给省略号还是给省略号。

**修复**（改 `lib/index.js`，新增 `lib/path-gate.js`）：

- **(1.5) 第一层 · `llm/stream` 流式改写**：正文里的相对路径与省略式路径，能 stat 到真身的就地改写成完整绝对路径；改不了的一律原样透传（宁漏改，不改错）。不含路径的块滚动放出，尽量保住打字机手感。
- **(1.6) 第二层 · 拒绝式硬门**：
  1. `tools/pre-execute` —— `write` / `edit` / `present` / `univer_export` / `univer_print_pdf` 的写盘参数出现相对或省略路径 → 返回 `{kind:"deny"}`，直接拒绝这次工具调用；
  2. `agent/turn-stopping` —— 本轮正文出现同类路径 → `agent.steer()` 要求模型重发（同 turn 最多一次，同会话累计上限 5 次）。
- 开关：`forceAbsolutePaths` / `pathGateTools` / `pathGateReply`，均默认 `true`，置 `false` 即回到旧行为。
- `inject` 由 `["webServer","systemPrompt"]` 扩为含 `"llm"` 与 `"tools"`；三个新钩子全部经 `ctx.effect` 登记，避免热重载悬挂。

**验证**：`node --check` ×3 全过；三套离线测试全绿（对抗套件 **100 PASS / 0 FAIL**、第一层回归 **47 / 0**、第二层自测 **15 / 0**）。对抗套件覆盖：含空格的绝对路径、`%VAR%` / `$env:` / `${}` / `~` 占位符、中文紧贴无分隔、围栏与行内代码、URL/UNC 放行、畸形参数不崩、跨 turn 不锁死、拿不到 `createUserMessage` 的降级路径。

**已知局限**：解析不到真身的路径一律漏改（不编造）；含路径的正文块要攒到块结束才吐，打字机体验变成「一块一块出」；宿主侧改动**必须彻底退出 DSH 客户端再启动**才生效（Node 无热重载）。

## 0.4.7 — 2026-11-09

### 打包：npm 包内补上 `screenshots.json` 与 `docs/*.png`，修复 npm 用户看不到配图

**问题**：`files` 白名单只列了 `lib` / `README` / `LICENSE` / `cordis.patch.yml` 等运行文件，未含 `docs/*.png` 与 `screenshots.json`。GitHub 页面上有图、npm 包内一张都没有，npm 用户与插件市场从 npm 侧也取不到截图清单。

**修复**：`files` 白名单补 `docs/*.png`（1 张：`docs/context-menu.png`）与 `screenshots.json`。该白名单补丁此前已提交但未随任何版本发布，本次 0.4.7 首次带上。

**验证**：`npm pack --dry-run` 包内 png 1 张、`screenshots.json` 存在；`npm view dsh-artifact-linker version` = 0.4.7 = GitHub tag `v0.4.7` = 仓库 `package.json`。

## 0.4.6 — 2026-11-07

### 修复：常驻注入第 2 条铁律要求「正文只写文件名」，导致正文产物路径被省略

**现象**：用户反馈「还是有正文不输出完整绝对路径的情况」。交付清单里多个产物共用同一长前缀时，正文被写成「三个点 + 一段路径」的省略形式——既不是完整绝对路径、也不是纯文件名，无法直接复制。

**根因**：`RULES_TEXT` 第 2 条原文「正文叙述给用户看时只写文件名，不要贴绝对路径……正文出现长串绝对路径属于违规」，与「正文要看到完整绝对路径」的需求相反；模型为兼顾该约束，把共用前缀省略成三点形式。另第 4 条「present 交付的产物正文不重复罗列路径」也会让正文看不到路径。**这与注入频率无关**——`ctx.systemPrompt.section` 注册一次即每轮自动生效（每个模型步之前组装），无需逐段注入。

**修复**：
- 第 2 条改为「正文/清单/表格列产物时，每个文件都必须给完整绝对路径；严禁用省略号（三个点 / …）或共用前缀省略任何一段路径——每行都要能直接复制粘贴使用」，并注明文件名仍会被渲染成可点芯片、写完整路径不影响点击预览。
- 第 4 条改为「用 present 交付的产物，正文清单里仍要列出其完整绝对路径（卡片供预览，正文路径供复制）」。

**验证**：`node --check lib/index.js` 通过、无 BOM；重启后实测交付清单每行为完整绝对路径。

**生效方式**：改的是宿主端 `lib/index.js` → **彻底退出 DSH 客户端再启动**（Ctrl+R / Ctrl+Shift+R 均无效，宿主是 Node 进程无热重载）。

## 0.4.5 — 2026-11-07

### 修复：宿主渲染的「文件芯片 / 交付卡片」右键只出官方菜单

**现象**：聊天里由宿主渲染的文件芯片（markdown 文件链接、present 交付卡片，例如表格里的蓝色 `追光.mp3` 芯片），右键只弹出宿主官方菜单（在侧边栏打开 / 在浮窗中打开 / 在文件夹显示 / 用 XX 打开 / 复制文件路径 / 另存为…），插件的 8 项菜单不出现；而正文里的纯文本绝对路径（如 `…\lib\client.js`）右键正常。

**根因**：宿主把文件渲染成 `<button class="…fileMention …fileLink" title="<路径>">`（markdown 文件链接）与 `<div data-presented-file><button class="cardPreview" title="<绝对路径>">`（present 卡片），右键由宿主 `ctx.contextMenus` 的官方 `open-in-app.file` provider 接管；这些节点正文里没有「含路径的纯文本节点」，`hitAt` 只能看到裸文件名、`/resolve` 失败 → 放行 → 只出官方菜单。

**修复**：在 `contextmenu` 捕获期先识别宿主文件芯片/交付卡片，从其 `title` 读取真实路径（相对路径按当前会话 cwd 补成绝对路径），随即 `preventDefault()+stopPropagation()` 拦下官方菜单并弹出插件自己的完整 8 项菜单；纯文本路径仍走原 `caretRangeFromPoint` 逻辑。同时 `click` 对芯片直接让路给宿主，避免左键双开。

**验证**：`node --check lib/client.js` 通过、无 BOM；DOM-stub 探针 `probe_chip_menu.cjs` 8/8（绝对路径芯片拦截、相对路径按 cwd 补全、普通文本放行）。

**生效方式**：本次只改客户端 bundle `lib/client.js` → **Ctrl+Shift+R 硬刷新**即可（Ctrl+R 不重新读盘）。

## 0.4.4 — 2026-11-05

### 对齐官方交付卡片：左键改为侧栏预览，右键 8 项菜单

本轮把交互收敛到「和官方一致、官方没有的才补」：

- **左键默认动作改为「在侧栏打开预览」**（对齐官方 present 交付卡片点文件名即预览的体验）。原先左键是「在资源管理器里揭示并选中」。完整绝对路径 **0 次 `/resolve` 直通**，侧栏认领不了的类型**自动退回系统默认程序打开**，不再「点了没反应」。
- **右键菜单 7 项 → 8 项**，新增**「在浮窗中打开」**（独立小窗预览，增强项）；措辞对齐官方：「在侧边栏预览」→「在侧栏打开」。分组：看（在侧栏打开 / 在浮窗中打开 / 在文件夹中显示 / 用默认程序打开）· 搬运（另存为 / 复制文件 / 复制文件路径）· 喂回（添加到对话框）。
- **修饰键语义保持并与官方一致**：`Ctrl/Shift/Cmd + 左键` = 系统默认程序打开；`Alt + 左键` = 复制绝对路径。
- **点官方 present 交付卡片自动让路**：命中 `[data-tool="present"]` 时不接管，交给官方、避免双开。
- **宿主动作单次往返**：`/open /reveal /saveas /copyfile` 新增原始文本解析（`absFromParam`：先 `cleanRaw`，绝对路径直用，否则 `resolveAcross`），客户端可直接传原始文本，无需先单独打一发 `/resolve`。`/resolve` 路由仍保留供悬停/校验使用。

**验证**：`node --check` 两文件通过；DOM-stub 逻辑探针 15/15（绝对路径左键 0 次 `/resolve`、裸名恰好 1 次、Alt 复制路径、Shift 系统打开、apply 无常驻 DOM / dispose 摘净监听）。操作体验以 `/info` 与实机为准。

## 0.4.3 — 2026-11-01

### 修复：悬停高亮慢半拍、落点不准（issue #1）

报告（@ZhJack28）：悬停芯片延迟偏高，建议把节流降到 ~40ms，并且回调用最新坐标而不是排程那一刻的坐标。核实后**两条都成立**，而且第二条比第一条更影响手感。

**根因①：间隔写死 150ms。** `onMove` 末尾写的是 `}, 150);`。150ms ≈ 9 帧，已经落在「人眼能明确察觉"慢了一拍"」的区间里：鼠标划过一行字时，手型和高亮总是追在指针后面出现。这个值还**不能配**——官方硬规则 #5 要求一切 tunable 能从 cordis.yml 改，写死本身就是违规。

**根因②：坐标在 `setTimeout` 外面就取好了。**

```js
function onMove(ev) {
  if (disposed || hoverTimer) return;
  var x = ev.clientX;      // ← 排程这一刻取值
  var y = ev.clientY;
  hoverTimer = setTimeout(function () {
    var hit = hitAt(x, y); // ← 150ms 后拿它判定
  }, 150);
}
```

于是 150ms 后判定的是「150ms 之前鼠标在哪」。鼠标已经移开 → 高亮画在已经离开的那段文字上；鼠标还没移到 → 高亮落在半路。表现就是「落点不准 / 高亮跟文字对不上」。

**修法（`lib/client.js`）**

| 位置 | 旧 | 新 |
|---|---|---|
| `onMove` | 有 timer 就直接 return（本次移动被丢弃，坐标也就丢了） | **每次移动都记账**（`hoverX`/`hoverY`），只在没有 timer 时排程 |
| 判定回调 | 匿名闭包，读排程那一刻的 `x`/`y` | 提为具名 `hoverProbe()`，从 `hoverX`/`hoverY` 读**当前**坐标 |
| 间隔 | 字面量 `150` | `hoverDelayMs`，默认 `HOVER_DELAY_DEFAULT_MS = 40`（≈2.5 帧），硬上限 1000 |
| 来源 | 客户端自己写死 | 宿主 `config.hoverDelayMs` → `/info` 下发，客户端只做上下限兜底 |

**顺手堵一个同源竞态**：`verify()` 首次解析要走 `/resolve`（异步）。等它回来时鼠标可能早就动了，原实现会拿**旧 hit 的 rect** 画高亮。现在回调里按 `hoverX/hoverY` 重算一次 `hitAt`，命中换了就 `hideHover()` 收摊——绝不把高亮留在已经离开的文字上。

**配置（`cordis.patch.yml` 新增，默认值不变行为）**

```yaml
config:
  hoverDelayMs: 40   # 0 = 不节流；上限 1000
```

**验证**

- 新增探针 `test/probe-hover.cjs`（Node 里搭最小 DOM 假环境，把 `lib/client.js` 原样加载后直接驱动 `mousemove`），**29 项断言全 PASS / 0 FAIL**，`node test/probe-hover.cjs` 一键跑。
- 断言覆盖：源码里已无 `}, 150)` 字面量、默认排程为 40ms、节流窗口内连续移动只排一次 timer、回调读到的是**最后一次**坐标（而非排程那一刻）、命中画在实测 rect 上（左-3 / 上-1）、移开恢复光标并隐藏浮层、**异步 verify 回来后鼠标已移走则不画**、鼠标停住时异步命中照样画出、不存在文件既不画也不变手型、`hoverDelayMs` 被 `/info` 覆盖后生效、越界值（负数 / 10000 / 非数字）被夹回合法区间、`dispose()` 清掉在途 timer 并摘掉监听、`VERSION` 与 `package.json` 一致。
- `node --check lib/client.js` / `lib/index.js` 均通过；`dsh-plugin-dev check .` = OK（9 passed / 0 failed）。
- 真机（Win11 / DSH 0.2.1-rc.5 / Node 24）：悬停跟手 <50ms，落点与文字对齐；左键揭示、Ctrl+左键、右键菜单三项交互无回归。

---

## 0.4.2 — 2026-10-30

### 改：识别层重写为「存在性驱动」——不再靠扩展名/排除字符集猜边界，任意绝对路径、任意文件名都能打开

病根：0.4.1 仍是「正则按扩展名 + 排除字符集猜文件边界」。而 Windows 合法文件名字符几乎覆盖所有可见字符（括号、`【】`、中文标点、含空格、无扩展名、名字里带 `.数字`），排除法必然有漏；每漏一类就得再打一次补丁，不可收敛。真正的文件边界只有**磁盘真实存在性**能裁决。

### 改（`lib/client.js` 识别层 + `lib/index.js` 解析层）

| 位置 | 旧 | 新 |
|---|---|---|
| 客户端识别（`hitAt`） | 用带扩展名+排除字符集的正则猜文件边界 | 新增绝对路径通道：`ABS_ANCHOR`（盘符 `X:\` 或 UNC `\\host\share\`）锁定起点 → 贪心截到**本行行尾**，不再猜扩展名；返回 `absStart` 供精确高亮；识别层不去尾（真实文件可能以 `)` `】` `。` 结尾） |
| 高亮（`onMove`） | 用整块 rect | 命中后用后端返回的真实文件名 `rec.abs.length` 收窄精确高亮 |
| 宿主解析（`resolveAcross`） | 整串 → 从左按空白剥 | ⓪原样整串精确 stat（救「文件名真以 (2024) 结尾」）→ 整串 tryAll → ①从右逐字符收缩 `shrinkRightAbs`（**不跨最后一个路径分隔符**、下界 `lastSep+2`、只做绝对精确 stat，避免砍成父目录/同名误报，`source:"absolute-shrunk"`）→ ②从左按空白剥兜底 |
| `VERSION` | `0.4.1` | `0.4.2` |

### 验证（探针 `probe_v042.cjs`，复刻真实 resolveAcross + shrinkRightAbs + clientHitAt）

- 24 项断言全 PASS / 0 FAIL；`node --check` 双文件 exit 0；无 BOM。
- 覆盖：上轮 146 字 `inratio1.8D` 原样命中、路径紧跟中文说明（无空格）、路径+空格+说明、文件名含 `(最终)【v2】`、无扩展名 `README`、多级 `.cas.h5`+说明、文件名真以 `(2024)` 结尾(+说明)、前置说明词、**防误报（不存在文件不退化成父目录 `D:\a`）**、正文假路径不命中、相对裸名不误判；`hitAt` 取全路径吃到行尾、`absStart` 指向盘符、行尾不跨行、无盘符不进入绝对通道、无扩展名绝对路径可识别。
- 回归：host `/resolve` 契约未变；旧版识别不到的路径变可识别，已能识别的仍可识别。

## 0.4.1 — 2026-10-30

### 修：目录名里带「.数字/字母」（如 `inratio1.8D`）时，路径芯片只识别到该级目录、后半段文件丢失

病根：`lib/client.js` 路径识别正则的中间段是**非贪婪**匹配（`{1,200}?` 后紧跟一个点），一遇到目录名里的点（`.../7-VTD-qianzhuijiao15-19-inratio1.8D/...`）就当作文件扩展名边界，把 `inratio1.8D` 里的 `.8D` 误判成扩展名 → 路径被截断在 `...inratio1.8D`（第 3 级目录），其后的 `comparison\...\*.png` 全部丢失，表现为用户所说「只能选到上几级的路径」。

### 改（`lib/client.js` 三处 + `VERSION`）

| 位置 | 旧 | 新 |
|---|---|---|
| RE 末尾前瞻 | 只排除字母数字下划线 | 增加两条排除：①扩展名后紧跟路径分隔符（斜杠/反斜杠）②扩展名后又接「点+扩展名」段。强迫正则跨过目录名里的伪扩展名，一路吃到真正的文件扩展名 |
| 中间段长度上限 | `{1,200}?` | `{1,1024}?` |
| `hitAt` 取词窗口 | 鼠标前后各 200 字 | 鼠标前后各 1024 字（长路径整体落入匹配窗口） |
| `VERSION` 常量 | `0.4.0` | `0.4.1` |

### 验证（从真实修复文件提取 RE + hitAt 窗口探针）

- 用户路径 146 字 `...inratio1.8D\comparison\...\VTD-...-静压.png` → 整段匹配；hitAt 鼠标落在偏移 0/20/74/90/120/146 均返回完整路径
- 不退化：`data.cas.h5` / `a.tar.gz` / `case.dat.h5` / 带空格中文名 `季度报告 最终版.pdf` / UNC 路径
- 多点目录 `2024.10.30\file.png`、`run.v1.3.2d\a.png` 均完整（旧版会截断）
- 不误报：散文 `版本 v1.2 已发布` → 无匹配
- `node --check` 通过；文件无 BOM

## 0.4.0 — 2026-10-30

### 改：彻底去掉扩展名白名单，所有文件类型都能识别、都能走侧边栏预览

病根：旧版有两张手写白名单——`PREVIEWABLE`（决定右键菜单里「在侧边栏预览」显不显示）和 `EXT`（决定正文里哪段文字算文件名）。两者都是**对宿主渲染能力的静态猜测**，问题一样：

1. 宿主每加一个渲染器就得回来补一次清单，漏一次就表现为「正文里明明有文件名，右键毫无反应」；
2. 用户装了 `dsh-video-preview` / `@huanlin/...-audio` 这类插件后宿主能力早变了，白名单却停在旧结论上 —— 于是 **mp4 / mp3 / wav 右键完全没有预览入口**，本次就是这条报上来的。

### 三处改动

| 位置 | 旧 | 新 |
|---|---|---|
| `PREVIEWABLE` | 正则白名单，`canPreview` 为 false 就不 push 菜单项 | **整条删除**，「在侧边栏预览」对所有类型无条件显示 |
| `EXT` | 手写约 130 项扩展名数组，拼进 `RE` | **整条删除**，改为通用扩展名匹配 + `EXEC_EXT` 可执行体黑名单 |
| 预览点击反馈 | 成功/失败无区分 | 成功 `toast("已在侧边栏打开（.xxx）")`，失败 `toast("侧边栏打不开 .xxx，可改用「用默认程序打开」")` |

新的识别规则：**任意 1–12 位扩展名都算候选**，字母开头或数字开头都收（`7z` / `3mf` / `3gp` 这类数字开头的真实格式以前被漏掉）。唯一还刻意排除的是可执行体 / 系统二进制（`EXEC_EXT`：`exe msi msp mst dll sys com scr cpl ocx drv vxd efi so dylib ko elf`）——正文里出现 `xxx.exe` 九成是命令输出或报错原文，而「用默认程序打开」对它们等于**直接运行**，误点代价太大。

### 误报怎么兜：不靠白名单，靠存在性闸门

候选片段必须先在宿主 `/resolve` 真的解析到磁盘文件，才会变成可点目标。所以散文里的 `e.g.` / `v1.2` / `Node.js` 即使被正则当成候选也没关系：解析不到就静默，用户完全看不出它曾被识别过。这比维护一张永远追不上现实的清单可靠得多。

### 验证

新增 `_verify/test-ext-regex.mjs`，36 项断言全过：
- 旧白名单已支持的（`mp4`/`mp3`/`wav`/`pdf`/`xlsx`/`md`/`py`/`cas.h5`/`dat.h5`/带空格文件名）不退化；
- 旧白名单漏掉的（`mov`/`mkv`/`webm`/`flac`/`m4a`/`7z`/`heic`/`avif`/`mcap`/`parquet`/`3mf`/`usdz`/任意未知扩展名）现在都能命中；
- 可执行体（`exe`/`msi`/`dll`/`sys`/`so`/`dylib`/`ko`/`elf`/`com`/`scr`/`ocx`/`cpl`）全部不命中。

### 顺手修

`lib/client.js` 的 `VERSION` 常量一直停在 `0.3.8`，落后 `package.json` 两个版本，现统一为 `0.4.0`。

### 已知代价（用户已明确接受）

极少数类型点「在侧边栏预览」会得到一句「打不开」。这是刻意的取舍：宁可点了没反应，也不要靠限制类型来回避未来的 bug —— 这样侧边栏以后补了什么能力，本插件零改动自动跟上。

## 0.3.9 — 2026-10-29

### 修：插件市场看不到下载量 / 版本号 / 搜不到

根因不在市场，在**本包 npm 元数据缺 `repository` 字段**。

市场目录（awesome-dsh-plugin / dsh-plugin-catalog）用 `scripts/probe-npm.mjs` 判定「这个 GitHub 仓库有没有对应的 npm 包」，判据是一行硬守卫：

```js
const linked = repoField.toLowerCase().includes(repo.toLowerCase())
if (!linked) return { npm: null, version: null, checkedAt: today }
```

而本包此前的 packument 里 `repository` 是空串，`''.includes('loyalchiiina/dsh-artifact-linker')` 恒为 false → 每次探测都被判成「没发布到 npm」→ 目录里 `npm: null, version: null, downloads: null` → 市场前端 `downloadStatsText()` 见 null 直接 `return null`，整块统计不渲染。

连带后果：
- 卡片上没有 `· ↓ N`、没有 `· v0.3.9`；
- 官方发现索引 `index.json`（只收有 npm 包+版本+发布时间的条目）里**完全搜不到**这个插件。

目录方的这条规则是**故意的防冒领**（contributing.md：「The published package's `repository` field must point back at the repository listed here, or the two are not linked.」）。

### 改：补齐 npm 元数据

`package.json` 新增三个字段：

```json
"repository": { "type": "git", "url": "git+https://github.com/loyalchiiina/dsh-artifact-linker.git" },
"homepage": "https://github.com/loyalchiiina/dsh-artifact-linker#readme",
"bugs": { "url": "https://github.com/loyalchiiina/dsh-artifact-linker/issues" }
```

发布后，目录侧 `probe-npm.mjs` 的 `RECHECK_DAYS = 1` 规则（`entry.npm === null && ageDays(entry) > 1`）会**自动重探**，无需提 PR。重探通过后 npm / version / downloads 三个字段自动回填，下载量与版本号即出现在市场卡片上，插件也会进入官方发现索引。

## 0.3.8 — 2026-10-29

### 修：「在文件夹中显示」有时不给定位

`SelectItem` 一直是能选中的，问题是它**不会把窗口带到最前**。于是结果取决于调用瞬间的窗口状态：该目录没窗口时 Explore 会新建一个、天然在前，看着正常；但如果该目录早已开着窗口（尤其同时开着好几个），选中会落在后台那个窗口上——用户眼前没有反应，观感就是「打开了但没定位」。

实测证据：日志一直写 `reveal selected via shell COM` 成功，而同一目录当时开着 7 个资源管理器窗口，选中确实落在 `hwnd=34688214`，但前台是别的程序；直接 `SetForegroundWindow` 返回 `False`（Windows 前台锁），焦点纹丝不动。

三处改动：

1. **抢焦点**：先 `AttachThreadInput` 到当前前台线程，再 `BringWindowToTop` + `SetForegroundWindow`，最后 detach；窗口最小化时先 `ShowWindow(SW_RESTORE)`。
2. **校验判据收紧**：原来只看 `SelectedItems().Count >= 1`，窗口里本来就选着别的东西就会假阳性；改为逐项比对**选中的文件名是否等于目标文件**。
3. **选窗优先前台**：同目录有多个窗口时，优先选「Explore 之前就在前台的那个」，避免把选中扔到用户没在看的窗口。

退出码也随之细化：`0` = 选中且已在前台（用户真看得见），`6` = 选中成功但没抢到前台（可 alt-tab 找到）。
## 0.3.7 — 2026-10-29

### 改：README 主文件改为中文

npm 页面和 GitHub 首页默认渲染 `README.md`，而它此前是英文版 —— 中文用户打开仓库第一眼看到的是英文介绍。现在主文件为中文，英文完整版移到 `README.en.md`，两份顶部互链；`package.json` 的 `files` 同步更新。

## 0.3.6 — 2026-10-29

### 修：安全闸按候选 base 逐个判定

`reveal` / `open` 两条路由原本用 `isInside(process.cwd(), abs)` 做越界检查——而宿主的 `process.cwd()` 并不等于会话 workspace，这是个潜伏的错判点（`allowOutside: true` 时被掩盖，一旦关掉就会误拒 workspace 内的合法文件）。改为 `insideAnyBase(abs, allowOutside)`，逐候选 base 判定。

## 0.3.5 — 2026-10-29

### 新：「在侧边栏预览」

右键菜单新增一项，把文件交给 DSH 内置右侧边栏渲染——和聊天里点文件链接走同一条通道（`dsh-resource://file/` 地址 + 宿主 `openResource`），所以 PDF、Word、Excel、PowerPoint、Markdown、纯文本、CSV、图片、音视频都能在里面看。

实现上做了两件事：一是地址构造与官方 `dsh-util-workspace-path` 逐字对齐（不新增依赖）；二是加了一道类型闸——查看器渲染不了的扩展名**自动改走默认程序**，不会给出一个空白面板。客户端插件声明 `inject: ["slots"]`，预览器缺席时该菜单项自动隐藏。

## 0.3.4 — 2026-10-29

### 修：右键偶尔「假死」

右键菜单弹出后立刻点菜单项，第一次点击有时被吞。改为用 pointer 事件绑定菜单项，并避开菜单挂载那一帧的焦点竞态。

### 新：音视频扩展名

白名单补上 `.flac .wav .mp3 .m4a .ogg .mp4 .mkv .mov .webm .avi`——音频产物（TTS 输出、母带）此前完全点不动。

## 0.3.3 — 2026-10-28

### 修：先确认文件存在，才让它变成芯片

之前的判定只看「文字形状」——正文里任何像文件名的片段都会被画成可点芯片（悬停变手型、蓝色虚线高亮、右键弹自己的菜单）。日志摘录、示例路径、报错原文全中招；点开只会得到一句「没解析到这个文件」。

这条提示本身就是设计错误：**给出一个点不开的入口，比根本不认识这个文件更糟**。

改法是加一道存在性闸门：

- 悬停命中候选后先异步 `resolve`，**只有文件真的存在**才变手型 + 画虚线；
- 右键时若已确认「不是产物」，直接**放行宿主原生菜单**，绝不 `preventDefault` 抢走；
- 左键同理，确认不是产物就什么都不做；
- 解析结果进 30 秒 TTL 缓存（`raw → {ok, abs}`），同一段文字反复悬停不重复请求，同一次事件里的并发查询合并成一次往返；
- 彻底删掉「没解析到这个文件」提示——静默收场，不装作成功也不打扰。

副作用是好的：正文里的普通文字现在**看起来就是普通文字**，不会再有一堆点不动的伪芯片。

## 0.3.2 — 2026-10-28

### 修：「在文件夹中显示」改成 Explore 开窗 + SelectItem(29) 选中

0.3.1 换成了 `SHOpenFolderAndSelectItems`，`hr = 0`、`SelectedItems()` 也真有值，但用户实测**窗口完全不弹**。这个 API 是「在已打开的窗口里定位」语义，没有现成窗口时什么也不显示，不能当「打开」入口用。

同时回头查清了 0.2.8 的老毛病：`SelectItem($item, 1)` 只带 `SVSI_SELECT`，在窗口刚打开、目录项还没填充好的瞬间调用会静默无效——当时既没轮询也没校验 `SelectedItems()`，只看到脚本退出码 0 就记「成功」，于是「日志全绿、实际没选中」。

现在分工明确：

- **开窗**交给 `Shell.Application.Explore($dir)`——实测唯一可靠的开窗入口；
- **选中**交给 `SelectItem($item, 29)`，`29 = SVSI_SELECT | SVSI_DESELECTOTHERS | SVSI_ENSUREVISIBLE | SVSI_FOCUSED`，缺 `ENSUREVISIBLE` 就不会滚到可视区；
- 两处都加轮询：`Windows()` 最多等 6 秒，`ParseName` 最多等 6 秒；
- **成功判据改为 `SelectedItems()` 非空**，不再是「脚本没报错」。

实测（`powershell.exe` 5.1，与插件同款；跑前先关掉目标目录全部窗口）：`window_found=yes`、`item_found=yes`、`sel_count=1`、`sel_item=目标文件`。

降级链不变：拿不到窗口（exit 5）、拿不到目录项（exit 3）、选不中（exit 4）→ 退回 `explorer.exe <目录>`，保证至少能开。

## 0.3.1 — 2026-10-28

### 修：「在文件夹中显示」只打开目录、不定位到文件

0.2.8 把 reveal 从 `explorer.exe /select` 换成了 `Shell.Application` COM（`Explore` + 轮询 `Windows()` + `SelectItem`）。脚本退出码 0、日志写「成功」，但用户实测**只打开了目录、没有自动定位到文件**。

根因：跨进程 COM 里 `$w.Document.Folder.ParseName($name)` 拿到的 `FolderItem` 与目标窗口不保证落在同一 PIDL 空间，`SelectItem` 会**静默失败**——不报错，也不选中。日志之所以显示「成功」，是因为脚本确实正常退出了。

改用 `shell32!SHOpenFolderAndSelectItems`（资源管理器自己执行「在文件夹中显示」时调的就是它）：`ILCreateFromPath` 建 PIDL → 一次 API 调用完成「打开目录 + 选中项」→ `ILFree` 释放。不依赖窗口枚举，也没有跨进程 COM 的对象归属问题。

实测：`hr = 0`，`SelectedItems()` 立即返回目标文件名。

降级链保留：PIDL 建不出（exit 3）或 API 非 0（exit 4）→ 退回 `explorer.exe <dir>`，保证「至少能开」。

## 0.3.0 — 2026-10-28

### 新增：右键菜单补齐「搬运」和「喂给 AI」两类动作

原来右键只有三项（打开 / 定位 / 复制路径），文件能看见、能打开，但**搬不走**。这次补三项，并按用途分组：

| 分组 | 菜单项 | 做什么 |
|---|---|---|
| 看 | 用默认程序打开 | `explorer.exe <file>`，交给系统默认关联程序 |
| 看 | 在文件夹中显示 | Shell COM 定位并选中（0.2.8 已修） |
| 搬运 | **另存为…** | 弹系统保存窗口，把文件复制到用户选的位置 |
| 搬运 | **复制文件** | 文件本身进剪贴板（`CF_HDROP`），可粘到任意文件夹 |
| 搬运 | 复制文件路径 | 只复制路径文字 |
| 喂 AI | **添加到对话框** | 把绝对路径插入上方聊天输入框 |

菜单项之间加了 1px 分隔线，视觉上把三组分开。

### 「复制文件」不是「复制路径」

这两个必须分清，因为用户拿到的东西完全不同：

- **复制文件路径** → 剪贴板里是字符串，粘到记事本得到一行文字；
- **复制文件** → 剪贴板里是 `CF_HDROP`（文件列表），粘到资源管理器得到**文件副本本身**。

实现走 `Set-Clipboard -LiteralPath`（PowerShell 5.1+ 能力）。本机实测：单个文件、含中文与空格的文件名（`路径 带空格.pdf`）都能正确写入并被 `Get-Clipboard -Format FileDropList` 读回。

### 「另存为」的两个坑

Node 侧没有跨平台的保存对话框，Windows 只能用 WinForms `SaveFileDialog`，而它：

1. **必须跑在 STA 线程** —— 默认 MTA 直接抛 `InvalidOperationException`；
2. **不给 owner 窗口时会弹到主窗口背后** —— 用户以为点了没反应，这是最容易踩的一条。

所以脚本里既加了 `-STA`，又造了一个 1×1、`Opacity=0`、`TopMost` 的隐形 owner form；对话框返回后 `finally` 里关掉它。超时给到 10 分钟（用户可能慢慢挑目录、当场新建文件夹）。

用户点「取消」时 PowerShell `exit 1`，这**不是错误**，路由返回 `reason: "cancelled"`，客户端静默不弹红字。

另外挡掉了一种会毁数据的输入：**目标路径与源路径相同**。`copyFileSync` 对同一路径会抛 `EINVAL`，极端情况可能把原文件截断，所以提前返回 `reason: "same-path"`。

### 「添加到对话框」为什么要三种写法兜底

DSH 的输入框会随版本变（`textarea` / `contenteditable` / Lexical 都出现过），所以不写死单个选择器，而是：

1. 一批候选选择器逐个试，按「宽度 ≥150px、可见、非只读」筛出最像输入区的那一个（从 DOM 末尾往前找，聊天输入框通常在最后）；
2. **优先 `document.execCommand("insertText")`** —— 走浏览器真实输入管线，React / Lexical 的受控状态能同步更新；
3. 回退到原生 `value` + `input` 事件（textarea / input）；
4. 再回退到 `textContent` 追加 + `input` 事件（contenteditable）。

三步全失败就明确提示「没找到聊天输入框」，**绝不假装成功**。

### 安全边界

- 新增路由同样只接受 loopback 请求，非回环来源一律 403；
- `/saveas` `/copyfile` 是**有副作用**的文件操作，比 reveal/open 多挡三种输入：目录、不存在的文件、目标==源；
- 路径全部经 `statOne` 先行确认，参数走 `execFile` 数组不经 shell，无命令注入面。

### 校验

五套探针共 **105 项全绿**：

```
probe-client-materialize   13/13
probe-host-apply           21/21   （路由断言同步到 8 条）
probe-regex                39/39
probe-batch2               22/22
probe-real-files           10/10
```

---

## 0.2.8 — 2026-10-28

### 修复：Windows「在资源管理器里揭示」点了没反应

`explorer.exe /select,"<路径>"` 在本机实测**根本不起作用**：命令确实发出、退出码 1、日志无异常，但资源管理器既不新开窗口、也不改变选中项。四种传参写法（整串带引号 / 裸路径 / 拆成两个 argv / 去掉 `windowsVerbatimArguments`）逐一试过，全部无效 —— 请求转交给已运行的 explorer 实例时，选中意图被丢掉了。

改为走 **Shell COM**：`Shell.Application.Explore(dir)` 打开目录，再用 `Folder.ParseName(name)` + `Document.SelectItem(item, 1)` 精确选中文件。已验证 `SelectedItems()` 能返回目标文件，中文文件名与深层路径均正常。

实现细节：

- PowerShell 脚本经 `-EncodedCommand` 以 **UTF-16LE Base64** 传入，绕开控制台代码页 —— 直接 `-Command` 传中文路径会变成 mojibake；
- `windowsHide` 只隐藏 `powershell.exe` 自身（不闪黑窗），COM 拉起的资源管理器窗口照常显示；
- 轮询等待目标窗口出现（最多约 3 秒）；失败时降级为「打开父目录」，保证不会毫无反应。

`open`（默认程序打开）不受影响，仍是 `explorer.exe <file>`，实测对中文/空格路径有效。

---

## 0.2.7 — 2026-10-28

### 文档：加上实机截图

README 中英双版各嵌入三张真实运行截图 —— 悬停高亮、右键菜单、复制路径 —— 放在仓库 `docs/` 下。

截图用 `raw.githubusercontent.com` 绝对地址引用，GitHub 与 npm 页面都能正常渲染；`files` 白名单不含 `docs`，所以**图片不进 npm 包体**，包大小不变。

---

## 0.2.6 — 2026-10-28

### 修掉两处「看不见的破窗」

1. **日志里的中文变乱码**
   `reveal` 失败分支会往 stdout 打一句含中文的说明，日志消费端按 ANSI 解码就成了 `閫€鍑虹爜 1`。现在这条日志全 ASCII，并把真实含义写清楚：explorer 收到 `/select` 后把请求转交给已运行实例、随即退出，**退出码 1 是正常现象**。

2. **正则探针静默失效**
   `probe-regex.mjs` 还在按 v0.1 的变量名（`EXT_ALT` / `RE_ABS` / `RE_NAME`）切源码。v0.2 把三条正则合并成单个 `RE` 之后锚点全断，探针直接退出 —— 等于这一层守卫早已不存在，只是没人发现。已按 v0.2 结构重写，39 项断言。

### 顺带

- `client.js` 里的 `VERSION` 之前停在 `0.2.0` 没跟版，现与 `package.json` 对齐，并加了一条探针断言 —— 以后再脱节会直接失败。
- 全部探针回归：**122 项全绿**（正则 39 / 宿主 apply 21 / 端到端 17 / 客户端物化 13 / 裸文件名 10 / 首批靶子 22）。

---

## 0.2.5 — 2026-10-28 · 首个 npm 发布

### 修掉的三个真 bug

| 现象 | 根因 | 修法 |
|---|---|---|
| 「季度报告 最终版.pdf」这类带空格的名字点了没反应 | 正则中间段把空白当分隔符，只匹配到末尾的「最终版.pdf」，拿去解析必然失败 | 中间段只排除换行与中文标点，允许空格；后端再加「从左收缩重试」兜底 |
| 深目录里的产物扫不到 | workspace 索引扫描有深度与条目预算上限，浅层先占满 | 索引改为按需深扫，预算按层分摊 |
| 多处同名文件点了跳错 | 遇到重名直接放弃 | 加歧义消解：同目录优先，其次最近修改 |

### 交互定稿

- 命中高亮：Codex 风蓝 `rgba(88,166,255,.13)` + `1px dashed` 虚线
- 左键 = 资源管理器揭示并选中；右键 = 自建三动作菜单；Ctrl / Shift + 左键 = 系统默认程序打开

---

## 0.2.4 — 2026-10-28

- 修 `reveal` 的日志误报：explorer 收到 `/select` 后转交已运行实例并立即退出、**退出码恒为 1**。旧代码把非零码当失败，日志里全是 `Command failed`，把人骗去查一个不存在的 bug。

## 0.2.3 — 2026-10-27

- 命中高亮从黄色实线改为 **Codex 风蓝 + 虚线**（用户反馈「黄色太丑」，追加「最好是虚线」）。

## 0.2.2 — 2026-10-27

- 内部迭代（未单独发布）：菜单文案与图标风格统一。

## 0.2.1 — 2026-10-27

- 修 `reveal` / `open` 静默失败：`execFile` 传单参数 + `windowsHide: true` 让 explorer 不弹窗；改为 `['/select,"<path>"']` + `windowsVerbatimArguments: true`。
- 修左键抢事件：`preventDefault` / `stopPropagation` 让宿主的侧边栏预览失效；改为延迟派发并检查 `defaultPrevented`。

---

## 0.2.0 — 2026-10-27

### 用户实测反馈驱动的重写

三条反馈，全部照办：

1. 「这插件不对劲不是我想要的效果，我希望打开的方式是从对话中的名称可以直接点击或者右键方式打开而不是悬浮球」
2. 「悬浮球你做的也有问题很多不是产物被你识别了」
3. 「而且切换窗口刷新很慢」

### 删掉的东西（v0.1 的设计错误）

- **整个悬浮球 + 产物面板**：右下角 `📎 N` 胶囊、清单面板、状态点、刷新/清缓存按钮 —— 全删
- **全量 TreeWalker 扫描**：不再遍历文档文本节点
- **MutationObserver**：不再监听 DOM 变化
- **setInterval 定时刷新 / 300ms 防抖扫描**：不再有任何常驻定时器
- 体积：832 行 / 36KB → 368 行 / 15.8KB（顺带缓解 `dsh-experimental-inspector` 的 source-frame 字节上限）

### 新增的交互

| 操作 | 效果 |
|---|---|
| 左键点产物名 | 在资源管理器里揭示并选中 |
| 右键点产物名 | 自建菜单：揭示 / 默认程序打开 / 复制完整路径 |
| 悬停命中 | 鼠标变手型（唯一视觉提示，mousemove 150ms 节流） |
| 非产物处右键 | 完全放行，宿主原生菜单照常 |
| 解析不到 | 静默放行或一次性提示，绝不假装成功 |

### 修掉的真 bug ①：面板里全是「未解析」

**根因**：客户端调 `/resolve` 没传 `base`，宿主就固定用 `process.cwd()`。那是 DSH 宿主进程的工作目录，**不是会话 workspace** → 相对路径和裸文件名全部解析失败。

**修法**：新增 `candidateBases()` —— 宿主自己列出所有可能是 workspace 的目录：

```
process.cwd()
~/.dsh/*/workspace
~/.dsh/profiles/*/workspace
```

再由 `resolveAcross()` 逐个当 base 试，命中即返回。`/info` 现在也返回 `bases` 数组，排查时可以直接看宿主认为的候选目录。

**实测 12/12**：`测试报告-2026.pdf`、`对比图.tif`、`中文名称-测试.zip`、`数据汇总表.xlsx`、`运行日志.log`、`路径 带空格.pdf` 全部解析到真实绝对路径。

### 修掉的真 bug ②：Fluent 多级扩展名被截断

`fluid.cas.h5` 以前被截成 `fluid.cas` → 撞一个不存在的文件 → 点了没反应。正则尾部加 `(?:\.[A-Za-z0-9]{1,6})*` 吃掉多级尾巴。

### 探针（全部落盘可复跑，位置：`.dsh\backups\artifact-linker-probes\`）

| 探针 | 覆盖 | 结果 |
|---|---|---|
| `probe-v2.mjs` | 识别层实跑 14 正例 + 7 反例 + 9 条禁止 + 11 条必须 + 体积红线 | 45/0 |
| `probe-client-materialize.mjs` | cordis 客户端契约（有 apply / 不碰 document / 单例守卫 / dispose 清场） | 13/0 |
| `probe-host-apply.mjs` | 宿主 apply 契约（6 路由 / prompt 段 / 403 / disposer） | 21/0 |
| `verify-resolve.mjs` | 真实文件解析 12 项 | 12/0 |

探针刻意放在包外：包内每多一个文件，`dsh-experimental-inspector` 采集的源码量就更大，撑爆 source-frame 上限会让 **host exit 1**。

### 已知边界（不是 bug）

- 只认白名单扩展名，**刻意不含 exe/msi/dll**：正文里这些多半是命令输出，不是要打开的产物
- 只在**点击瞬间**判定，不做任何预扫描 → 尚未渲染出来的内容点不到（但也不会误报）
- `Ctrl/Shift/Alt + 左键` 一律放行给宿主，方便你选中文字

## 0.1.0 — 2026-10-27

首个可运行版本。

### 宿主端

- 新增常驻 system-prompt 段 `artifact-path-rules`（order 200，约 600 字符）：要求模型把产物写成完整绝对路径、给用户看的正文只写文件名、不确定时先核实再写、绝不编造路径、路径含空格或中文用反引号包裹。
- 新增 6 条回环路由（全部 `127.0.0.1` 限定，外部来源 403）：
  - `GET /info` — 插件身份、版本、workspace、三个开关的实际生效值
  - `GET /resolve?p=` — 路径解析，三源兜底（绝对 → workspace 相对 → 裸文件名递归搜索）
  - `GET /stat?p=` — 批量 stat，10 秒 TTL 缓存
  - `GET /flush-cache` — 清空路径解析与 stat 缓存
  - `GET /reveal?p=` — 在资源管理器揭示并选中
  - `GET /open?p=` — 用系统默认关联程序打开
- `reveal` / `open` 走 `execFile(cmd, args)` 参数数组，不经 shell，路径中的 `& | ; %VAR%` 均为字面量。
- 跨平台：Windows `explorer.exe /select,`、macOS `open -R`、Linux `xdg-open`（揭示退化为打开父目录）。

### 客户端端

- 新增 `__ModuleLoader__.load` bundle（id = `dsh-artifact-linker`，与包名一致）。
- **全程只读正文，不修改任何 DOM 节点、不添加属性、不重挂 React 节点。** 可点性由 document 捕获期 `click` + `caretRangeFromPoint` 反查光标所在词实现，节点被 React 重渲染换掉也不会失效。
- 修饰键分流：左键揭示并选中 / Ctrl·Shift·Cmd 系统程序打开 / Alt 复制路径。
- 新增右下角浮动胶囊 `📎 N`（Shadow DOM 挂 `body`，不主动 `focus()`，`mousedown` 在 document 捕获期截断以避免宿主 `closeOutside` 关掉面板）。
- 产物清单：状态点（存在 / 已不存在 / 未确认）、大小、相对修改时间、每行 `📍 ↗ ⧉` 三按钮、刷新 / 清缓存 / 清空。
- 明暗主题跟随：读取 `body` 背景亮度判定，仅在切换时重设 CSS 变量，不逐帧读样式。
- **URL 排除**：渲染后的链接文本节点本身就是 `https://x.com/a.png`，里面那个 `a.png` 会被文件名正则误命中、被当成 workspace 产物。现在每段文本先算出所有 URL 区间，命中落进去一律丢弃（扫描与点击反查两条路径都做了）。
- 单例守卫 `window.__dshArtifactLinkerV1`：热重载前先 `dispose()` 旧实例，`dispose()` 摘净全部监听器、定时器、观察者与 DOM。**热重载清理不掉「修复前加载的旧实例」，改完必须完全重启 DSH。**
- 附 `scripts/probe-regex.mjs` 探针回归：从真实源码切出识别段，跑 14 条识别/排除断言 + 10 条源码静态断言（不出现 iframe、不构造绝对 URL 去 fetch、有单例守卫、dispose 摘净监听、不修改正文 DOM、不接管 markdown 图片、mousedown 闸门在 document 捕获期、浮层不主动 focus、bundle id 一致）。`node --check` 只查语法，这些边界只有探针能兜住。

### 已知边界

- 不接管 markdown 图片与链接语法（改写成芯片会导致图不显示）。
- 扩展名走白名单，不做「看起来像路径就标成产物」的猜测；`exe/lock` 之类故意不在白名单里。
- 裸文件名在 workspace 内搜到多个同名文件时返回候选，不自动选择。
- `allowOutside` 默认 `true`（产物大多在 E:/D: 项目盘，不在 workspace 内）；多用户环境建议改 `false`，否则等于允许「模型给个路径就打开任意文件」。

### 交付前按官方 14 条硬规则自查修正（未发布即改，同属 0.1.0）

- **硬规则 #6（peer range 在安装时被强制校验）**：`@deepseek-ai/dsh` 由 `>=0.1.7-rc.1` 改为 `>=0.2.1-rc.3`。semver 规定 prerelease 版本只匹配「major.minor.patch 相同、且 range 内带 prerelease 比较器」的范围，原范围对运行时 `0.2.1-rc.3` 实测为 **false** —— 不改这一条，`dsh plugin add` 会直接拒绝安装。`engines.dsh` 同步。
- **硬规则 #13（样式必须走 `--dsw-alias-*` 主题令牌）**：12 处自造颜色变量改为三层链 `var(--dsw-alias-*, var(--alXxx, <硬编码>))`，取 `bg-layer-2` / `label-primary` / `border-l2` / `interactive-bg-hover`（均在 app.asar 内实测存在，命中 120~566 次）。自算明暗降为第二层兜底。
- **硬规则 #5（tunable 不许硬编码）**：`STAT_TTL_MS` → `statTtlMs`、裸名反查深度 `2` → `searchMaxDepth`、铁律文本 → `rulesText`，三者均可由 `cordis.patch.yml` 覆盖（`searchMaxDepth` 硬上限 8 层，防止 `/resolve` 退化成全盘扫描）。
- **硬规则 #8（双语文档成对）**：`README.md` 改为英文主文档，新增 `README.zh.md` 中文完整版，两者顶部互链；`files` 白名单同步。
- 未采用的项：硬规则 #13 的「render React in a slot」—— 本插件不注册 slot，用 `document.body` + Shadow DOM 承载悬浮胶囊（与 `dsh-todo-float-ball` 同构），因为它的可点性挂在正文文本节点上、不能放进某个 slot 里。硬规则 #12「不要手写 profile package.json」—— 本机既有装机方式即手写 `dependencies` 一行 + `link:` 依赖，已在 README 标注。