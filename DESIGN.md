---
name: relay-station-endfield-design
version: 1.0.0
description: "Fused Endfield-flavoured industrial design specification for relay-station, combining endfield-design (structure & surface families), endfield-ui-skill (tokens, cut-corners, hatch, motion), and hypergryph-design-md (single-file DESIGN.md optical scale)."
---

# `relay-station` UI Design Specification (Endfield Industrial Edition)

本规范为 `D:\relay-station` 前端定制，融合了三套社区规范的核心优势：
- **结构与克制边界** ← `endfield-design-skill`（先选表面家族与信息层级，后上母题；绝不做无意义乱码与表面换皮）
- **色彩令牌与几何基元** ← `endfield-ui-skill`（双主题纸面/石墨色板、切角尺寸、45° 斜纹、机械动效曲线）
- **光学尺度与单文件宪法** ← `hypergryph-design-md`（单入口 `DESIGN.md`，宽体大写英文副标 + 清晰中文正文 + 等宽数值）

> **硬性边界**：只重构 `web/` UI 与样式层；**禁止改动 Go 后端、API 契约、状态管理逻辑与路由功能**；禁止引入任何官方游戏 Logo、角色立绘、截图或专有受版权保护字体。

---

## 1. 设计令牌（Design Tokens）

直接映射到 `web/src/styles/index.css` 的 Tailwind v4 CSS 变量，**同时支持亮色（纸面主调）与暗色（石墨主调）**，且控制栏（Command Bar）在双主题下均保持深石墨 `#161616`。

### 1.1 色彩系统

| 语义角色 | Light（纸面） | Dark（石墨） | 用途边界 |
| :--- | :--- | :--- | :--- |
| `--ef-paper` | `#F4F4F2` | `#191919` | 页面主画布背景（非纯白/纯黑） |
| `--ef-panel` | `#FFFFFF` | `#222222` | 卡片、抽屉、输入框、数据表面 |
| `--ef-ink` | `#161616` | `#EDEDED` | 主文本与关键结构线 |
| `--ef-ink-muted` | `#5C5C5C` | `#A3A3A3` | 次级说明、表单标签、微标签 |
| `--ef-rule` | `#D9D9D6` | `#353535` | 1px 极细分割线与结构边框 |
| `--ef-chip` | `#E4E4E0` | `#2E2E2E` | 静默填充（未激活按钮、轨道底色） |
| `--ef-signal` | `#FFFA00` | `#FFFA00` | **唯一主信号色**：当前选中、主 CTA 填充、进度条填充。**浅色模式下禁止作细线或文字色** |
| `--ef-on-signal` | `#161616` | `#161616` | 信号黄上的文字/图标 |
| `--ef-command-bar` | `#161616` | `#161616` | 顶部命令栏/侧栏头部（双主题恒定深色） |

### 1.2 语义色分工（严禁与主信号黄混用）

- **黄 `#FFFA00`**：导航当前项、主行动 CTA、额度/任务**进度条**填充（灰轨 + 黄填充）。
- **天蓝 `#20A0E0` / `#38BDF8`**：**量值图表**（Token 消耗趋势、RPM/TPM 面积图、模型调用占比）。
- **翠绿 `#10B981` / `#00FFA2`**：健康状态（`200 OK`、渠道在线、Key 可用、增益 `+6%`）。
- **工业橙 `#FF5500` / `#F59E0B`**：高倍率/告警提醒、限流预警、重要通知菱形。
- **警示红 `#B3261E`（Light）/ `#FF8A7A`（Dark）**：危险操作（删除/吊销 Key）、超支、渠道故障。

---

## 2. 字体与排版尺度（Typography & Optical Scale）

- **界面字体**：`Saira`（或系统宽体几何 Latin）+ `Noto Sans SC` / `HarmonyOS Sans`（清晰中文无衬线）。
- **数值与代码**：`JetBrains Mono` / 系统等宽字体，所有金额、Token、延迟、倍率、API Key 必须开启 `font-variant-numeric: tabular-nums`。
- **双层技术排版**：
  - 中文主标题上方可配 `11px`、字距 `0.14em`、全大写的英文 Eyebrow 标签，配合 `//` 前缀（如 `// 01 GATEWAY_OVERVIEW`、`// MODEL_MATRIX`）。
  - **真实性红线**：所有状态码、节点数、延迟、版本号必须绑定真实接口数据，**严禁生成假编号或无意义英文乱码**。

---

## 3. 几何与纹理预算（Shape & Texture Budget）

- **形态对比（Shape Contrast）**：
  - **切角（`clip-path`）**：用于容器外壳、主行动按钮、当前导航标签。规范尺寸：`--cut-small: 7px`（标签/选中态右下切角）、`--cut-button: 8px`（按钮）、`--cut-panel: 26px`（大面板内向切角）。
  - **胶囊与圆角**：保留给筛选器 Pill、对话气泡（Playground/Chat）、状态徽章，避免全站强行切角导致视觉疲劳。
  - **表格与表单红线**：数据表格行、输入框内部必须保持规整矩形与高对比度，点击热区 ≥ `44px`，不得因切角遮挡文字或操作按钮。
- **纹理预算（每屏 ≤ 2 套，低对比度）**：
  - **45° 工业斜纹（Hatch）**：`repeating-linear-gradient(-45deg, transparent 0 5px, rgba(22,22,22,0.12) 5px 6.5px)`，仅用于空状态背景、未激活轨道或局部装饰带。
  - **1px 结构网格 / 准星角标（Corner Brackets）**：用于重点卡片与终端预览框四角，透明度控制在 `10%–25%`，不抢正文层级。
- **机械动效**：`snap: cubic-bezier(0.16, 1, 0.3, 1)`（列表/行入场 `200ms`），`mech: cubic-bezier(0.7, 0, 0.2, 1)`（切角按钮/面板切换 `100–280ms`）。

---

## 4. `relay-station` 页面家族映射（Surface Families）

| 路由 / 模块 | 所属家族 | 结构与视觉锚点 |
| :--- | :--- | :--- |
| **首页 `/`** | **H. 官网与产品落地页** | 非对称双栏：左侧大字号工业主张 + 真实站内状态指标 + 信号黄切角主 CTA；右侧带角标与 `200 OK` 遥测条的实时 API 请求终端（`Chat / Responses / Claude / Gemini`） |
| **登录 `/sign-in` & 注册 `/sign-up`** | **G / H 混合登录终端** | 左侧深石墨工业品牌面板 + 右侧纸面/高对比表单卡；彻底修复右上角 Logo 与语言/主题切换的重叠问题，语言与主题按钮固定在顶栏独立槽位 |
| **概览 & 数据看板 `/dashboard/*`** | **F. 数据简报与监控** | 顶部深色命令栏 + 紧凑工业 KPI 条（等宽对齐）+ 天蓝量值趋势图；减少多余装饰卡片，突出真实用量与节点健康 |
| **模型广场 `/pricing` & 排行榜 `/rankings`** | **D / F 矩阵与排行** | `// MODEL_CATALOG` 标题区 + 真实模型数角标面板 + 干净可扫描的矩阵/排行行带（底部边条区分模型系列/状态） |
| **控制台管理页 `/keys` `/channels` `/usage-logs` `/users` `/wallet`** | **D / F 数据工作台** | 统一 `DataTable` 工业外壳（1px 硬边框、胶囊筛选条、清晰的错误态与筛选空态），保证高频操作零干扰 |
| **游乐场 `/playground` & 聊天 `/chat`** | **G. 通讯与信息工具** | 高可读阅读列 + 圆角对话气泡 + 简洁工具栏，不强行切角正文区 |

---

## 5. 交付前必检门禁（Pre-Emit Gates）

每次修改提交前，在浏览器（桌面 `1280×800` + 移动端）实测并核对：
1. **脱皮测试**：去掉 `#FFFA00` 和切角后，页面层级与主行动依然一眼清晰。
2. **真实测试**：无任何伪造数字、假序列号或脱离接口的静态占位。
3. **可用测试**：无布局重叠（重点检查 `/sign-in` 顶栏、`/` 首屏右栏）、表格可快速扫描、键盘焦点可见、长文案不孤字折行。
4. **构建与回归**：`bun run build` 与 `go build` 均通过，且原版所有路由与接口功能完整可用。
