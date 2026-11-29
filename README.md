# 预设与世界书缝合管理 (st-prompt-stitcher)

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](./LICENSE)
![Type: UI Extension](https://img.shields.io/badge/SillyTavern-UI_Extension_(纯前端)-success)
![AI-Assisted](https://img.shields.io/badge/AI--Assisted-人工审查与多端实测-6366f1)

专为 **SillyTavern**、**Luker** 与 **TauriTavern (TRT)** 全端（桌面端 & Android / iOS / HarmonyOS 移动端）设计的**预设模块拆解缝合、世界书合并查重与双向互转管理扩展**。

支持直接读取酒馆内已有预设/世界书，也支持**免导入直接打开本地外部 `.json` 文件**（含 Chat Completion 预设、世界书、角色卡 JSON 内嵌 `character_book`）挑选心仪模块，默认安全另存为新包，并自带**按来源批次一键整包拆回**账本。

---

## 多宿主兼容矩阵

| 宿主前端 | 兼容特性 |
|---|---|
| **SillyTavern** (`v1.14+` ~ `v1.19+` / Termux) | 通过 `PresetManager.getCompletionPresetByName` 无损读取任意非当前预设、自动同步 `100000` 与 `100001` 全量 `prompt_order` 防条目隐身、新世界书保存后即时刷新原生世界书下拉列表 |
| **Luker** (`funnycups/Luker`) | 适配 `html` transform 视口居中与 `100dvw/100dvh` 遮罩层，移动端触控滚动与弹层防穿透 |
| **TauriTavern / TRT** (`Darkatse/TauriTavern`) | 等待 `__TAURITAVERN__.ready` 延迟激活、全量异步 `<dialog>` 输入/确认弹窗（规避原生 WebView 禁用同步 `prompt`/`confirm`）、接入 `__TAURITAVERN_HANDLE_BACK__` 侧滑返回手势、支持窄屏双页签分步操作 |

---

## 核心功能

### 1. 缝预设（Chat Completion 预设模块拆解、任意条目前后插入与拖拽调序）
- **免导入拆外部预设 JSON**：刚下载的新预设不用先导入酒馆污染列表，直接点「打开文件」即可列出里面的文风模块、思维链（CoT）、防抢话、状态栏规则等全部条目，支持搜索、筛选（含内置非空项）、`Shift` 连选与单行 `+` 直接插入。
- **任意条目「插前 / 插后」与多次暂存编辑**：右侧完整展示目标预设的全部条目列表，点击任意一行（或下拉选择任意条目）即可指定插在**该条目之前或之后**，并在列表中实时画出插入位置指示线；支持分多次将不同模块分别插到开头、中间、末尾不同位置，支持直接拖拽排序、行内展开微调标题/角色/`@D` 深度/正文，确认无误后一次性保存。
- **防隐身自动对齐**：缝入时自动校正 `system_prompt: false` 与 `marker: false`，分配独立不冲突 `identifier`，并同步写入目标预设全部 `prompt_order` 顺序桶（含 `100000` 与全局 `100001`），杜绝手改 JSON 常见的「缝进去却在列表里看不见」问题。

### 2. 缝世界书（多书合并、角色卡内嵌书提取与冲突预警）
- **支持世界书 JSON & 角色卡 JSON**：既能合并酒馆现有世界书，也能直接拖入外部世界书 `.json` 或角色卡 `.json`（自动提取 `character_book` 条目）。
- **撞车预警与三种冲突策略**：勾选素材时实时检测与目标底板世界书的**同名标题（`comment`）**及**重复触发关键词（`key`）**，支持切换「共存保留（自动重排新 UID）」「跳过同名条目」或「用新条目覆盖同名项」。

### 3. 预设 ↔ 世界书条目双向互转
- **预设模块 ➔ 转存为世界书**：把预设里的局部文风、画风、小剧场或规则块直接转换成常驻蓝灯（或关键词绿灯）世界书，完美配合人设或角色按需挂载，不再把所有东西塞死在同一个预设里。
- **世界书条目 ➔ 缝入预设**：将世界书中的常驻规则或 `@D` 深度条目一键转换为预设模块（自动映射 `System/User/Assistant` 角色与注入深度）并缝入目标预设。

### 4. 安全默认另存 & 按来源批次一键整包拆回
- **默认零覆盖风险**：保存方式默认选中 **「另存为新预设 / 新世界书」**，原底板分毫不动；同时支持切换为「直接写入原底板」，旁边内置 **「一键导出原文件备份」** 按钮。
- **来源拆线台账**：每次缝入都会自动记录来源批次（如 `来自：某某文风预设 · 3 项`）。日后想换口味或觉得某包冲突时，无需在几十条列表里逐条回忆删除，点一下 **「按此来源整包拆回」** 即可干净移除该批次条目。
- **启动更新提醒**：启动时静默检测仓库新版本（可在扩展设置开关），有更新时在工作台与扩展设置内直观提示并支持一键更新。

---

## 安装方式

### 方式一：通过 Git 链接在线安装（推荐，支持 SillyTavern / Luker / TauriTavern）
1. 打开酒馆顶部 **扩展（Extensions）** → **安装扩展（Install Extension）**。
2. 粘贴仓库地址：`https://github.com/Wellilam/st-prompt-stitcher`
3. 安装后点击顶栏剪刀图标、输入框左侧魔棒菜单「预设与世界书缝合管理」，或输入斜杠命令 `/stitcher` 即可打开工作台。

### 方式二：放入本地扩展目录
将 `st-prompt-stitcher` 文件夹放入对应宿主的扩展目录：
- **SillyTavern / Luker**：`data/<用户名>/extensions/st-prompt-stitcher/` 或 `public/scripts/extensions/third-party/st-prompt-stitcher/`
- **TauriTavern (TRT)**：在应用内通过「安装扩展」填入 Git URL，或放入 TauriTavern 数据目录的 `data/<user>/extensions/st-prompt-stitcher/`

---

## 权限、数据读写与安全边界

本扩展为**纯浏览器端 UI Extension**，明文源码无混淆，不包含也不依赖任何 Node.js 后端插件（`Server Plugin`），也**不注册任何对话生成拦截器（`generate_interceptor`）**，平时聊天零性能开销。具体边界如下：

| 维度 | 实际行为与边界说明 |
|---|---|
| **网络请求范围** | **浏览器端零外部联网、零遥测上报**。仅调用当前酒馆实例自身的同源接口：`/api/presets/save`（通过宿主 `PresetManager` 保存新预设或更新目标预设）、`/api/worldinfo/get\|edit` 与 `/api/settings/get`（读取/保存世界书并刷新列表）、`/api/extensions/discover\|version\|update`（复用酒馆内置扩展接口检查版本与一键更新，可在扩展设置中随时关闭）。外部 `.json` 文件完全在本地浏览器内存通过 `FileReader` 解析，绝不上传。 |
| **配置与台账存储** | 界面偏好与「来源拆线批次台账」仅保存在宿主 `extension_settings['st-prompt-stitcher']` 中，记录目标包名、来源名、时间戳与条目 `identifier`/`uid` 列表。**绝不触碰 API Key、聊天记录、Cookie 或任何账号凭证。** |
| **预设与世界书安全** | **默认采用「另存为新预设 / 新世界书」，绝不静默覆盖或删除你原有的预设与世界书**。仅当你手动切到「直接写入原底板」并点击执行，或主动点击某一历史批次的「整包拆回」时，才会更新对应目标文件；写入原底板旁常驻「一键导出原文件备份」按钮。 |
| **无后台提示词篡改** | 本扩展**不挂载任何后台生成钩子或隐藏提示词注入**。所有缝合结果均实打实写入标准预设或标准世界书条目中，你在酒馆原生预设面板与世界书编辑器里 100% 可见、可改、可控。 |
| **禁用、清理与卸载** | 完整实现 `onActivate` / `onDisable` / `onClean` 生命周期钩子：禁用扩展时立即移除顶栏/魔棒入口、弹窗 DOM、事件监听与返回手势；卸载扩展不会删除你已经保存生成的任何预设或世界书文件。 |

---

## 开源协议与社区声明

- **开源协议**：本项目基于 **[GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE)** 开源（`Copyright (C) 2026 Wellilam`），与 SillyTavern 官方协议保持一致。任何基于本项目的修改、二次分发或通过网络服务部署（如商业/公共云酒馆集成），均须保留原作者版权声明并以相同 `AGPL-3.0` 协议完整公开修改后的源代码。
- **社区非商用声明**：本插件面向酒馆玩家社区**完全免费开源分享**，严禁任何个人或店铺将其用于闲鱼/淘宝付费倒卖、加密套壳、卡密授权或捆绑商业引流。搬运或二创请保留原仓库链接与作者署名。
- **AI 辅助开发声明**：本项目在代码编写、跨宿主兼容调试与文档整理过程中使用了 AI 编程工具辅助，所有功能设计、权限边界审查及 SillyTavern / Luker / TauriTavern 三端实机测试均由作者本人把关核验。

---

## 反馈与交流

如在使用中遇到特定酒馆版本、预设结构或移动端浏览器兼容问题，欢迎提交 [GitHub Issue](https://github.com/Wellilam/st-prompt-stitcher/issues) 或在社区发布帖下留言反馈。
