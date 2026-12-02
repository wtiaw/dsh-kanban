<h1 align="center">@wtiaw/dsh-kanban</h1>
<p align="center"><strong>面向人的看板，面向 AI 的工作流，内置依赖图与 Agent 派发协议。</strong><br>基于 <a href="https://github.com/alpacachen/dsh-kanban">alpacachen/dsh-kanban</a> 的独立 DeepSeek Harness 增强插件。</p>

<p align="center">
  <a href="https://github.com/wtiaw/dsh-kanban/actions/workflows/ci.yml"><img src="https://github.com/wtiaw/dsh-kanban/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-7651c9?style=flat-square" alt="MIT 许可"></a>
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.md">English</a><br>
  <a href="#本增强版新增特性">增强特性</a> · <a href="#内置引导与配套-skill-怎么分工">Agent 引导与 Skill</a> · <a href="#开始使用">开始使用</a> · <a href="#kanban面向人的看板">Kanban</a> · <a href="#workflow面向-ai-的工作流">Workflow</a> · <a href="#文档导航">文档</a>
</p>

一个插件，两种工作方式。用 **Kanban** 安排任务、追踪卡片依赖、掌握进度并决定下一步；用 **Workflow** 把可重复的步骤交给 AI，查看执行过程，在需要判断的地方参与审核。

两种功能共用侧边栏的 **「看板·工作流」** 入口，在工作区名称右侧切换；插件会记住上次打开的模式和工作区。

| | Kanban · 由你推进 | Workflow · 由 AI 执行 |
| --- | --- | --- |
| 从哪里开始 | 一项任务，或对话中拆解出的计划 | 与 Agent 一起设计的可复用流程 |
| 怎么推进 | 你或 Agent 更新卡片 | 手动或定时创建任务，AI 按阶段执行 |
| 怎么掌控 | 优先级、截止日期、依赖链、验收列 | 人工审核、反馈、重试与终止 |
| 留下什么 | 描述、截图、评论与活动记录 | 阶段会话、报告与任务独立产物 |

## 本增强版新增特性

基于 [`alpacachen/dsh-kanban`](https://github.com/alpacachen/dsh-kanban) v1.13.1 Fork，以源码级方式集成进独立插件 `@wtiaw/dsh-kanban`（无需对构建产物打补丁）：

- **原生卡片依赖图与链路高亮**
  - 在任意卡片的 `note` 中写 ``blockedBy `k12`, `k15` ``（同时兼容 `依赖`、`前置`、`depends on` 等写法），即可自动解析上下游依赖。
  - 卡片顶部自带可点击复制的 ID 标签（如 `k12`）、上下游依赖徽章，以及「固定链路」按钮，一键高亮并筛选完整上下游依赖链。
  - 在卡片详情弹窗内可直接查看/跳转到关联卡片、移除依赖或下拉新增前置依赖，并自动回写 `note` 中的 `blockedBy` 行。
  - 工具栏新增 **「依赖图」** 视图，以分层 DAG SVG 展示阻塞关系、已完成边、阻塞统计与「仅看有关联」筛选。
- **分层内置 Agent 引导（低 Token 占用）**
  - **常驻精简守则（`dsh-kanban:usage`）**：通过 `ctx.systemPrompt.section` 注入 6 条通用规范——必须走 `kanban_*` 工具（禁止直改 `.dsh-kanban.json`）、`note` 覆盖写入与 2000 字上限、截图走本地路径、``blockedBy `kNN` `` 语法，不干扰普通看板用法。
  - **按需触发 `/kanban-dispatch` 斜杠命令**：平时 0 Token 占用；输入 `/kanban-dispatch <目标>` 时，在当轮按需注入完整的「强模型拆卡 + `[auto]`/`[human]` 分工 + RC 验收包」投卡协议。
- **附带外部 ACP Agent Skill 与安装脚本**
  - 内置 [`skills/dispatching-kanban-cards/SKILL.md`](skills/dispatching-kanban-cards/SKILL.md)，照顾拿不到 DSH `systemPrompt` 和 `kanban_*` 工具的外部 ACP Agent（如 Claude Code、Codex、Antigravity 等），一行命令同步到 `~/.agents/skills/`：

```sh
node scripts/install-skill.mjs
# 或使用 pnpm：
pnpm install:skill
```

- **按模型署名**
  - 每条活动、评论和创建者都会记录调用它的模型（`provider`、`model`、`reasoningEffort`，取自 agent 运行时的 `agent.model.current()`；外部授权辅助 CLI 调 `POST /api/kanban` 时也可通过 `actor` 字段传入），所以 Agent 写入的记录显示具体模型名（例如 `deepseek-flash`）而不是笼统的「Agent」，悬停还能看到 provider 与推理档位。
  - 人操作的记录仍显示本地化的「你」；本次改动之前写入的历史记录保留原有标签，不需要迁移看板。

### 内置引导与配套 Skill 怎么分工？

| Agent 运行位置 | 获得的引导 | 使用方式 |
| --- | --- | --- |
| DSH 对话 | 常驻的 `dsh-kanban:usage` 看板守则 | 启用插件后自动加载 |
| DSH 对话中的计划派发 | 完整的 `/kanban-dispatch` 协议，包括 `[auto]`/`[human]` 验收规则与 RC 验收卡 | 输入 `/kanban-dispatch <目标>` |
| 外部 ACP 会话 | 同一套投卡与验收契约，以本地 Skill 形式提供 | 将 [`SKILL.md`](skills/dispatching-kanban-cards/SKILL.md) 安装到 `~/.agents/skills/dispatching-kanban-cards/` |

配套 Skill 是“如何拆卡、派发、验收”的操作手册。每张卡都要记录 `blockedBy` 依赖、文件范围、逐项标注的 `[auto]` 或 `[human]` 验收条件、可执行的验证命令，以及进入「Done」前必须留下的证据。客观结果由 Agent 执行并记录，视觉质量、手感等主观结果交给人工验收；所有看板写入都通过 `kanban_*` 工具完成，保留校验、迁移和活动记录。

外部 ACP 会话即使没有 DSH 内置的系统提示，也可以靠这个 Skill 遵循同样的流程。安装 Skill 提供操作规则，真正的看板更新仍由带有 `kanban_*` 工具的 DSH Host 或经过明确授权的辅助程序完成。之后可以用 `--check` 校验安装副本，也可以用 `--target <目录>` 安装到其他 Agent 的 Skill 目录：

```sh
node scripts/install-skill.mjs --check
node scripts/install-skill.mjs --target <agent-skills-dir>
```

## 开始使用

**1.15.0** 需要 **DSH 0.2.2-rc.5**，支持桌面端与 Web。使用 Workflow 前，先在 DSH 中配置可用模型。

> 注意：本插件与上游 `@alpacachen/dsh-kanban` 使用相同的看板与工作流工具/槽位名，启用 `@wtiaw/dsh-kanban` 前请先停用或移除原版 `@alpacachen/dsh-kanban`。

**从 GitHub 源码直接安装（推荐）：**

```sh
git clone https://github.com/wtiaw/dsh-kanban.git
cd dsh-kanban
dsh plugin --profile desktop add ./
# Web 端：
dsh plugin --profile web add ./
```

**从 npm 安装（发布后）：**

- **桌面端** — 打开「插件」，添加并启用 `@wtiaw/dsh-kanban`。
- **Web** — 安装插件后，重启 Web 实例以加载：

```sh
dsh plugin --profile web add @wtiaw/dsh-kanban
```

打开侧边栏的 **「看板·工作流」**，选择工作区。在 **Kanban** 中创建第一张卡片，或切到 **Workflow**，点击「对话创建流程」，描述你希望重复执行的工作。

## Kanban：面向人的看板

把计划变成看得见的任务。自己拖动卡片，也可以让 Agent 整理和更新，下一步由你决定。

![Kanban 看板：任务搜索、优先级与标签筛选，以及四列任务](docs/readme/board-zh.png)

<sub>插件真实界面，使用隔离示例数据。每个工作区有独立看板。</sub>

- **一起规划。** 让 Agent 拆解目标、写验收标准，用 19 个看板工具直接创建卡片；需要多 Agent 批量拆卡派发时，直接输入 `/kanban-dispatch <目标>`。
- **可视化依赖。** 在描述里写 ``blockedBy `k12` `` 或在卡片弹窗里配置前置依赖，切换到 **「依赖图」** 一览全局阻塞链。
- **找到下一件事。** 搜索标题、描述、评论和 ID，组合优先级、标签、截止日期与固定依赖链筛选。
- **上下文留在任务里。** Markdown、截图、评论和活动记录，放在同一张卡片中。
- **带着任务继续聊。** 把卡片文字和已保存的图片带入新会话草稿，检查后再发送。

可以这样告诉 Agent：

> `/kanban-dispatch` 把手机号登录拆成可验收的任务，先检查已有卡片，避免重复。每张卡写清 `[auto]`/`[human]` 验收标准、补齐 `blockedBy` 依赖，并把上线阻塞项标为 P0。

[看板使用指南 →](docs/guide.zh.md) · [全部 19 个看板工具 →](docs/guide.zh.md#agent-工具参考)

## Workflow：面向 AI 的工作流

把方法设计一次，再交给它不同的输入。AI 沿用 DSH 原有工具和授权执行各阶段；你能查看工作过程，也能在人工节点决定是否继续。

<picture>
  <source media="(max-width: 600px)" srcset="docs/readme/workflow-zh-mobile.svg">
  <img src="docs/readme/workflow-zh.svg" alt="工作流示例：读取材料、起草报告、等待人工审核、整理定稿；打回后返回起草阶段" width="100%">
</picture>

<sub>示例流程。到达人工审核点会暂停，等待你通过、填写意见打回，或终止任务。</sub>

### 在对话中设计方法

让 Agent 创建或修改流程，保存阶段、执行要求、交付结果和审核点。新增 AI 阶段继承当时聊天的模型配置；之后可以在阶段弹窗中编辑执行文本，选择模型与推理档位。

> 帮我创建一个可复用的资料研究流程：先读取材料，再起草带来源和待确认问题的报告，等我审核，通过后整理定稿；打回时回到起草阶段。只保存流程，先不要运行任务。

### 输入任务，查看执行

在首页展开工作流，点击「创建任务」，输入本次需要完成的内容即可发送，无需另填任务名称或选择模型。

- **看见工作过程。** 流程图高亮当前阶段，点击节点查看 DSH 原生会话中可见的思考文本、工具调用与回复。
- **审核与返工。** 通过后继续，填写意见后打回；之前的报告和审核决定仍然保留。
- **产物互不混杂。** 每个任务拥有独立目录，同一任务的各阶段共用；可原地预览、打开目录，或确认后删除产物。
- **确认后再恢复。** 失败后先核对原因，再重试当前阶段；异常退出后先核对旧执行，上游已完成阶段保留。

### 定时创建任务

打开某个工作流的详情，点击右上角的时钟按钮「定时触发」。每个工作流可保存一个计划，支持**仅一次、每天或每周指定几天**。保存后即生效，按弹窗显示的时区触发。

到点后，DSH Host 按当时最新保存的流程创建一条普通任务并加入执行队列。任务列表会标出触发时间，执行和人工审核照常。

关闭页面后，只要 DSH Host 仍在运行，计划就会继续触发。Host 离线期间错过的触发会跳过。点击「移除计划」即可停止后续触发，已有任务照常执行。

### 用历史任务改进方法

点击「根据历史优化」，带着预置分析要求进入新对话。Agent 可以读取历史结果、审核意见、阶段会话与已记录的耗时来改进流程。修改只影响未来的新任务，已有任务继续使用原流程版本。

[工作流使用指南 →](docs/workflow-guide.md) · [Agent 接口说明 →](docs/workflow-agent-interface-review.md) · [验收记录与恢复边界 →](docs/workflow-validation.md)

## 运行方式

- **复用 DSH。** Workflow 负责调度与人工审核，不另设工具权限，也不增加模型轮数、工具次数或阶段时长预算。
- **阶段依次执行。** 同一任务按流程顺序推进。工具并发与模型请求重试沿用 DSH；失败阶段由你选择重试。
- **简短交接。** 阶段之间传递上游结论、依据位置和产物索引，需要时再读完整报告，不反复携带整段聊天。
- **审核对象明确。** 通过针对当前保存的阶段报告，不会为项目文件生成快照，也不会撤销工具已经做出的改动。
- **中英文界面。** 控件、内置错误提示和日期跟随 DSH 语言；任务输入、阶段要求和历史产物保持原文。

macOS 上强杀 DSH 后，先前启动的命令可能继续运行。恢复前需要核对旧命令及外部操作已停止；插件不会静默重跑中断阶段。

## 文档导航

| 想了解什么 | 阅读 |
| --- | --- |
| 卡片、搜索、图片与对话交接 | [看板指南](docs/guide.zh.md) |
| 创建、定时触发、审核和优化流程 | [工作流指南](docs/workflow-guide.md) |
| Agent 如何管理看板 | [看板工具参考](docs/guide.zh.md#agent-工具参考) |
| 外部 ACP Agent 投卡 Skill | [`skills/dispatching-kanban-cards/SKILL.md`](skills/dispatching-kanban-cards/SKILL.md) |
| 备份数据 | [看板数据](docs/guide.zh.md#数据与备份) · [工作流数据](docs/workflow-guide.md#数据与备份) |
| 开发与验证 | [开发检查](docs/testing-images.md) · [工作流验收记录](docs/workflow-validation.md) |
| 问题与建议 | [GitHub Issues](https://github.com/wtiaw/dsh-kanban/issues) |

---

[MIT](LICENSE) · 基于 [`alpacachen/dsh-kanban`](https://github.com/alpacachen/dsh-kanban) 增强 · 为 DeepSeek Harness 构建
