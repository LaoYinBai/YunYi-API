export interface DocVendorGuide {
  id: string
  nameZh: string
  nameEn: string
  iconHint: string
  protocol: 'openai' | 'responses' | 'anthropic' | 'image'
  matchPattern: RegExp
  summaryZh: string
  summaryEn: string
  highlightsZh: string[]
  highlightsEn: string[]
  notesZh: string[]
  notesEn: string[]
  defaultModel: string
  sampleParams?: string
}

export const DOC_VENDOR_GUIDES: DocVendorGuide[] = [
  {
    id: 'openai',
    nameZh: 'OpenAI · GPT 系列',
    nameEn: 'OpenAI · GPT Series',
    iconHint: 'gpt-6.3-astra',
    protocol: 'responses',
    matchPattern: /^gpt-|^o[134]/i,
    summaryZh: '推荐使用 OpenAI Responses API（`/v1/responses`，同时兼容 `/v1/chat/completions` 与 `/v1/responses/compact`），覆盖 GPT Plus / GPT Pro 双分组。',
    summaryEn: 'Recommended via OpenAI Responses API (`/v1/responses`, also compatible with `/v1/chat/completions` and `/v1/responses/compact`) across GPT Plus and GPT Pro.',
    highlightsZh: ['¥1 = $1 站内计费', 'Responses API / WS', '兼容 Chat Completions'],
    highlightsEn: ['¥1 = $1 site billing', 'Responses API / WS', 'Chat Completions compatible'],
    notesZh: [
      'GPT Plus（{{ratio:GPT Plus}}）与 GPT Pro（{{ratio:GPT Pro}}）为独立号池，调用时请在「密钥」页选择对应分组的 API Key。',
      'Codex / Agent 场景推荐走 `POST /v1/responses`（支持 WebSocket `GET /v1/responses` 与上下文压缩 `POST /v1/responses/compact`）。',
      '传统客户端也可直接继续调用 `POST /v1/chat/completions`，网关自动适配。',
    ],
    notesEn: [
      'GPT Plus ({{ratio:GPT Plus}}) and GPT Pro ({{ratio:GPT Pro}}) are separate pools; issue a key bound to the matching group.',
      'For Codex / agent workflows, `POST /v1/responses` is recommended (with WebSocket `GET /v1/responses` and `POST /v1/responses/compact`).',
      'Legacy clients can continue calling `POST /v1/chat/completions`.',
    ],
    defaultModel: 'gpt-6.3-astra',
  },
  {
    id: 'anthropic',
    nameZh: 'Anthropic · Claude 系列',
    nameEn: 'Anthropic · Claude Series',
    iconHint: 'claude-opus-5-5',
    protocol: 'anthropic',
    matchPattern: /^claude-/i,
    summaryZh: '支持原生 Anthropic `/v1/messages`（推荐，完整保留 Prompt Caching 与思维链）及 OpenAI 兼容 `/v1/chat/completions`。',
    summaryEn: 'Native Anthropic `/v1/messages` (recommended for prompt caching & thinking) plus OpenAI `/v1/chat/completions` compatibility.',
    highlightsZh: ['¥1 = $1 站内计费', 'ccmax 原生 Anthropic 直连', '支持 5 分钟缓存写入/读取计费'],
    highlightsEn: ['¥1 = $1 site billing', 'ccmax native Anthropic route', 'Prompt cache read/write billing'],
    notesZh: [
      '`ccmax`（{{ratio:ccmax}}）走原生 Anthropic 协议，延迟低，推荐用于 Claude Code / Cline 等长上下文编程工具。',
      '`旗舰Claude`（{{ratio:旗舰Claude}}）覆盖 fable-5 / opus-5 / sonnet-5 全系列；两条分组各自独立，互不混用。',
      '使用 `/v1/messages` 时鉴权头可使用 `x-api-key: <KEY>`，同时必须带 `anthropic-version: 2023-06-01`。',
    ],
    notesEn: [
      '`ccmax` ({{ratio:ccmax}}) uses native Anthropic routing with low latency—recommended for Claude Code and agentic coding.',
      '`旗舰Claude` ({{ratio:旗舰Claude}}) covers fable-5, opus-5, and sonnet-5 models separately.',
      'For `/v1/messages`, pass `x-api-key: <KEY>` and `anthropic-version: 2023-06-01`.',
    ],
    defaultModel: 'claude-sonnet-5-5',
  },
  {
    id: 'deepseek',
    nameZh: 'DeepSeek 系列',
    nameEn: 'DeepSeek Series',
    iconHint: 'deepseek-v4-pro',
    protocol: 'openai',
    matchPattern: /^deepseek-/i,
    summaryZh: '按人民币计费（¥1 = ¥1），全天统一折后价（不再区分峰谷时段，峰值打折后仍低于官方谷价）。',
    summaryEn: 'Billed in CNY (¥1 = ¥1) with flat all-day discounted pricing below official off-peak rates.',
    highlightsZh: ['¥1 = ¥1 人民币结算', '全天统一低价无峰谷波动', '支持思考内容 reasoning_content'],
    highlightsEn: ['¥1 = ¥1 CNY billing', 'Flat all-day pricing', 'Supports reasoning_content'],
    notesZh: [
      'DeepSeek 分两路：`DeepSeek` 分组（{{ratio:DeepSeek}}）；官key DeepSeek（`deepseek-v4.1-flash-1214`、`deepseek-v4-pro`）位于 `国模分组（含官key DeepSeek）`（{{ratio:国模分组}}）。',
      '推理模型在响应 `choices[0].message.reasoning_content` 中返回思考过程；测试短回复时建议 `max_tokens` 给够（≥ 64），避免全被思考耗尽。',
    ],
    notesEn: [
      'DeepSeek comes in two routes: the `DeepSeek` group ({{ratio:DeepSeek}}), and official-key DeepSeek (`deepseek-v4.1-flash-1214`, `deepseek-v4-pro`) in `国模分组（含官key DeepSeek）` ({{ratio:国模分组}}).',
      'Reasoning output appears in `choices[0].message.reasoning_content`; keep `max_tokens` >= 64 when testing short answers.',
    ],
    defaultModel: 'deepseek-v4-pro',
  },
  {
    id: 'zhipu',
    nameZh: '智谱 · GLM 系列',
    nameEn: 'Zhipu · GLM Series',
    iconHint: 'glm-5.3',
    protocol: 'openai',
    matchPattern: /^glm-/i,
    summaryZh: 'GLM-5.3 / Flash / FlashX 主力编程与高速响应模型，按人民币计费，兼顾代码能力与性价比。',
    summaryEn: 'GLM-5.3, Flash, and FlashX models for coding and fast responses, billed in CNY.',
    highlightsZh: ['¥1 = ¥1 人民币结算', '低延迟 Flash / FlashX 档位', '兼容 OpenAI 标准 SDK'],
    highlightsEn: ['¥1 = ¥1 CNY billing', 'Low-latency Flash / FlashX tiers', 'Standard OpenAI SDK'],
    notesZh: [
      '主力稳定池位于 `国模分组（含官key DeepSeek）`（{{ratio:国模分组}}）；`glm-5.2` / `glm-5.4` 等试验模型见 `福利分组`（不保稳定）。',
      'Flash 系列可能返回 `reasoning_content`，接入业务时请同时处理 `content` 与 `reasoning_content`。',
    ],
    notesEn: [
      'Production pool is in `国模分组（含官key DeepSeek）` ({{ratio:国模分组}}); experimental variants may appear in the welfare group.',
      'Flash variants may emit `reasoning_content`; handle both `content` and `reasoning_content` in your parser.',
    ],
    defaultModel: 'glm-5.3-flash',
  },
  {
    id: 'moonshot',
    nameZh: '月之暗面 · Kimi 系列',
    nameEn: 'Moonshot AI · Kimi Series',
    iconHint: 'kimi-k3.1-pro',
    protocol: 'openai',
    matchPattern: /^kimi-/i,
    summaryZh: '遵循月之暗面官方 OpenAI 兼容规范，擅长超长上下文理解、中文写作与文档归纳。',
    summaryEn: 'Follows Moonshot official OpenAI-compatible spec, excelling at long-context analysis and Chinese prose.',
    highlightsZh: ['¥1 = ¥1 人民币结算', '支持缓存读取与写入计费', '适合长文档与知识库问答'],
    highlightsEn: ['¥1 = ¥1 CNY billing', 'Cache read/write supported', 'Great for long-context QA'],
    notesZh: [
      '按月之暗面官方习惯，建议固定 `temperature` 在 `0.6–1.0` 之间以获得最佳回复质量。',
      '重复前缀较大的长文档场景会自动触发上下文缓存，降低后续输入费用。',
    ],
    notesEn: [
      'Per Moonshot guidance, keep `temperature` around `0.6–1.0` for balanced output.',
      'Repeated long prefixes benefit from prompt cache reads.',
    ],
    defaultModel: 'kimi-k3.1-pro',
    sampleParams: ',\n  "temperature": 0.6',
  },
  {
    id: 'minimax',
    nameZh: 'MiniMax 系列',
    nameEn: 'MiniMax Series',
    iconHint: 'MiniMax-M4',
    protocol: 'openai',
    matchPattern: /^minimax-/i,
    summaryZh: '覆盖 MiniMax-M3、M3.1-Flash 与 M4，官方原生高并发通道，响应快、中文自然。',
    summaryEn: 'Covers MiniMax-M3, M3.1-Flash, and M4 on high-concurrency native routes.',
    highlightsZh: ['¥1 = ¥1 人民币结算', '实测 1–2s 首响', '模型名严格区分大小写'],
    highlightsEn: ['¥1 = ¥1 CNY billing', 'Fast 1–2s latency', 'Case-sensitive model IDs'],
    notesZh: [
      '重要：`MiniMax-M3`、`MiniMax-M3.1-Flash`、`MiniMax-M4` **严格区分大小写**，传全小写 `minimax-m4` 会返回 404。',
      '若上游启用思考模式，输出同样可能先出现在 `reasoning_content` 字段中。',
    ],
    notesEn: [
      'Important: `MiniMax-M3`, `MiniMax-M3.1-Flash`, and `MiniMax-M4` are **case-sensitive**; lowercase `minimax-m4` returns 404.',
      'Reasoning-enabled calls may populate `reasoning_content` before `content`.',
    ],
    defaultModel: 'MiniMax-M4',
  },
  {
    id: 'xiaomi',
    nameZh: '小米 · MiMo 系列',
    nameEn: 'Xiaomi · MiMo Series',
    iconHint: 'mimo-v2.6-pro',
    protocol: 'openai',
    matchPattern: /^mimo-/i,
    summaryZh: '小米 MiMo v2.6 Flash / Pro，轻快高性价比，适合日常对话、摘要与并发调用。',
    summaryEn: 'Xiaomi MiMo v2.6 Flash / Pro—lightweight, cost-effective, and suitable for high-concurrency tasks.',
    highlightsZh: ['¥1 = ¥1 人民币结算', '极低缓存读取单价', '兼容 OpenAI 标准接口'],
    highlightsEn: ['¥1 = ¥1 CNY billing', 'Very low cache-read cost', 'Standard OpenAI API'],
    notesZh: [
      '均位于 `国模分组（含官key DeepSeek）`（{{ratio:国模分组}}），直接用 `mimo-v2.6-flash` 或 `mimo-v2.6-pro` 调用即可。',
    ],
    notesEn: [
      'Available under `国模分组（含官key DeepSeek）` ({{ratio:国模分组}}) using `mimo-v2.6-flash` or `mimo-v2.6-pro`.',
    ],
    defaultModel: 'mimo-v2.6-flash',
  },
  {
    id: 'qwen',
    nameZh: '阿里 · Qwen 系列',
    nameEn: 'Alibaba · Qwen Series',
    iconHint: 'qwen3.8-max',
    protocol: 'openai',
    matchPattern: /^qwen/i,
    summaryZh: '通义千问旗舰 `qwen3.8-max`，中英文均衡、指令遵循稳定，适合通用对话与结构化提取。',
    summaryEn: 'Flagship `qwen3.8-max` with balanced bilingual capability and reliable instruction following.',
    highlightsZh: ['¥1 = ¥1 人民币结算', '支持缓存读取与写入计费', '适合 JSON 结构化输出'],
    highlightsEn: ['¥1 = ¥1 CNY billing', 'Cache read/write supported', 'Strong structured output'],
    notesZh: [
      '位于 `国模分组（含官key DeepSeek）`（{{ratio:国模分组}}），兼容 OpenAI SDK 与主流客户端。',
    ],
    notesEn: [
      'Served under `国模分组（含官key DeepSeek）` ({{ratio:国模分组}}) via standard OpenAI SDK.',
    ],
    defaultModel: 'qwen3.8-max',
  },
  {
    id: 'hunyuan',
    nameZh: '腾讯混元 · 文本与生图',
    nameEn: 'Tencent Hunyuan · Chat & Image',
    iconHint: 'hy4std',
    protocol: 'image',
    matchPattern: /^hy\d|^hunyuan/i,
    summaryZh: '覆盖混元文本模型（福利分组）与图像生成/编辑模型（`Image` 分组 {{ratio:Image}}）。',
    summaryEn: 'Covers Hunyuan text models (welfare group) and image generation/edit models (`Image` group {{ratio:Image}}).',
    highlightsZh: ['按次/按量透明计费', '支持文生图与图像编辑', '兼容 OpenAI Images API'],
    highlightsEn: ['Transparent per-call/token billing', 'Text-to-image & editing', 'OpenAI Images API'],
    notesZh: [
      '`hunyuan-image-alpha` 走 `POST /v1/images/generations`；`hunyuan-image-alpha-edit` 走 `POST /v1/images/edits`（`multipart/form-data`）。',
      '`hy4flash` / `hy4std` 当前在福利分组（不保稳定，酌情使用）。',
    ],
    notesEn: [
      'Use `POST /v1/images/generations` for `hunyuan-image-alpha` and `POST /v1/images/edits` (`multipart/form-data`) for `hunyuan-image-alpha-edit`.',
      '`hy4flash` / `hy4std` reside in the welfare group (best-effort stability).',
    ],
    defaultModel: 'hunyuan-image-alpha',
  },
  {
    id: 'step',
    nameZh: '阶跃星辰 · Step 系列',
    nameEn: 'StepFun · Step Series',
    iconHint: 'step-5',
    protocol: 'openai',
    matchPattern: /^step-/i,
    summaryZh: '阶跃星辰 `step-5`，当前位于福利分组（{{ratio:福利分组}}，不保稳定），适合低成本测试与实验。',
    summaryEn: 'StepFun `step-5`, currently in the welfare group ({{ratio:福利分组}}, best-effort stability) for low-cost experiments.',
    highlightsZh: ['¥1 = ¥1 人民币结算', '超低福利倍率', '兼容 OpenAI 标准接口'],
    highlightsEn: ['¥1 = ¥1 CNY billing', 'Ultra-low welfare ratio', 'Standard OpenAI API'],
    notesZh: [
      '福利分组上游可能随时调整或限流，请勿用于关键生产链路。',
    ],
    notesEn: [
      'Welfare-group upstreams may change or rate-limit unexpectedly; avoid critical production traffic.',
    ],
    defaultModel: 'step-5',
  },
]

export type DocNetworkAccess = 'direct' | 'proxy' | 'mixed'

export interface DocClientDownload {
  id: string
  name: string
  iconHint: string
  protocolTag: string
  network: DocNetworkAccess
  networkNoteZh?: string
  networkNoteEn?: string
  descZh: string
  descEn: string
  url: string
  urlLabelZh?: string
  urlLabelEn?: string
  secondaryUrl?: string
  secondaryLabelZh?: string
  secondaryLabelEn?: string
  warningZh?: string
  warningEn?: string
  featured?: boolean
}

export const DOC_CLIENT_DOWNLOADS: DocClientDownload[] = [
  {
    id: 'cc-switch',
    name: 'CC Switch',
    iconHint: 'claude-sonnet-5-5',
    protocolTag: '全协议管理',
    network: 'mixed',
    networkNoteZh: '官网可直连，GitHub 建议代理',
    networkNoteEn: 'Site direct, GitHub proxy recommended',
    descZh: '跨平台桌面配置助手：统一管理多家 API、MCP 与提示词。在本站「密钥」页点击「CC Switch」即可一键导入，免手改配置。',
    descEn: 'Cross-platform desktop manager for providers, MCP servers, and prompts. Use one-click import on any key row in Keys.',
    url: 'https://www.ccswitch.io',
    urlLabelZh: '官网',
    urlLabelEn: 'Website',
    secondaryUrl: 'https://github.com/farion1231/cc-switch/releases',
    secondaryLabelZh: 'GitHub Releases',
    secondaryLabelEn: 'GitHub Releases',
    featured: true,
  },
  {
    id: 'claude-desktop',
    name: 'Claude Desktop',
    iconHint: 'claude-opus-5-5',
    protocolTag: 'Anthropic /v1/messages',
    network: 'proxy',
    networkNoteZh: '官网下载需要代理',
    networkNoteEn: 'Proxy required',
    descZh: 'Anthropic 官方桌面客户端，通过 CC Switch 接入本站 ccmax / 旗舰Claude；右侧附社区汉化仓库。',
    descEn: 'Official Anthropic desktop app; connect via CC Switch. Community Chinese patch repo linked alongside.',
    url: 'https://claude.ai/download',
    urlLabelZh: '官网下载',
    urlLabelEn: 'Official Download',
    secondaryUrl: 'https://github.com/javaht/claude-desktop-zh-cn',
    secondaryLabelZh: '汉化仓库',
    secondaryLabelEn: 'Chinese Patch',
  },
  {
    id: 'codex',
    name: 'OpenAI Codex',
    iconHint: 'gpt-6.3-astra',
    protocolTag: 'OpenAI /v1/responses',
    network: 'proxy',
    networkNoteZh: '官网与 GitHub 下载需要代理',
    networkNoteEn: 'Proxy required',
    descZh: 'OpenAI 官方终端编程 Agent，接入本站 GPT Plus / GPT Pro / GPT企业分组。',
    descEn: 'Official OpenAI terminal coding agent for GPT Plus / Pro / Enterprise pools.',
    url: 'https://openai.com/codex',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
    secondaryUrl: 'https://github.com/openai/codex/releases',
    secondaryLabelZh: 'GitHub Releases',
    secondaryLabelEn: 'GitHub Releases',
  },
  {
    id: 'antigravity-cli',
    name: 'Antigravity CLI',
    iconHint: 'gemini',
    protocolTag: 'Gemini 原生',
    network: 'proxy',
    networkNoteZh: '需要代理',
    networkNoteEn: 'Proxy required',
    descZh: 'Google Antigravity 官方命令行工具。',
    descEn: 'Official Google Antigravity command-line interface.',
    url: 'https://antigravity.google',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    iconHint: 'opencode',
    protocolTag: 'OpenAI /v1',
    network: 'mixed',
    networkNoteZh: '建议代理（GitHub 下载易慢）',
    networkNoteEn: 'Proxy recommended for GitHub',
    descZh: '开源终端编程 Agent（原 sst/opencode），生态活跃、兼容多模型。',
    descEn: 'Open-source terminal coding agent (formerly sst/opencode).',
    url: 'https://opencode.ai',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
    secondaryUrl: 'https://github.com/anomalyco/opencode/releases',
    secondaryLabelZh: 'GitHub Releases',
    secondaryLabelEn: 'GitHub Releases',
  },
  {
    id: 'deepseek-harness',
    name: 'DeepSeek Harness (dsh)',
    iconHint: 'deepseek-v4-pro',
    protocolTag: 'OpenAI /v1',
    network: 'direct',
    networkNoteZh: '国内直连可用（GitHub Releases 建议代理）',
    networkNoteEn: 'Direct in CN (proxy for GitHub optional)',
    descZh: 'DeepSeek 官方桌面版客户端（Windows / macOS），下载后通过 CC Switch 接入本站。',
    descEn: 'Official DeepSeek Harness desktop app (Windows / macOS); connect via CC Switch.',
    url: 'https://www.deepseek.com/harness/',
    urlLabelZh: '官网下载',
    urlLabelEn: 'Official Download',
    secondaryUrl: 'https://github.com/deepseek-ai/deepseek-harness/releases',
    secondaryLabelZh: 'GitHub Releases',
    secondaryLabelEn: 'GitHub Releases',
    warningZh: '安全警示：网络上曾出现仿冒桌面安装包夹带「银狐」病毒，切勿从搜索引擎第三方站下载，仅认准上方 DeepSeek 官网或官方 GitHub Releases。',
    warningEn: 'Security warning: Counterfeit desktop installers carrying Silver Fox malware have circulated online. Download only from the official DeepSeek site or GitHub Releases above.',
  },
]

export interface DocNetworkTool {
  id: string
  name: string
  platformTag: string
  descZh: string
  descEn: string
  url: string
  labelZh: string
  labelEn: string
}

export const DOC_NETWORK_TOOLS: DocNetworkTool[] = [
  {
    id: 'clash-verge-rev',
    name: 'Clash Verge Rev',
    platformTag: 'Windows / macOS / Linux',
    descZh: '开源跨平台桌面代理客户端（Tauri），下载海外客户端时可用。',
    descEn: 'Open-source cross-platform proxy client (Tauri) for downloading overseas apps.',
    url: 'https://github.com/clash-verge-rev/clash-verge-rev/releases',
    labelZh: 'GitHub Releases',
    labelEn: 'GitHub Releases',
  },
  {
    id: 'flclash',
    name: 'FlClash',
    platformTag: 'Android / Windows / macOS / Linux',
    descZh: '开源多平台代理客户端（基于 Clash.Meta / Mihomo）。',
    descEn: 'Open-source multi-platform proxy client based on Clash.Meta / Mihomo.',
    url: 'https://github.com/chen08209/FlClash/releases',
    labelZh: 'GitHub Releases',
    labelEn: 'GitHub Releases',
  },
]

export interface DocFaqItem {
  id: string
  categoryZh: string
  categoryEn: string
  qZh: string
  qEn: string
  aZh: string
  aEn: string
}

export const DOC_FAQS: DocFaqItem[] = [
  {
    id: 'ccswitch-keep-open',
    categoryZh: '客户端',
    categoryEn: 'Clients',
    qZh: '每次用 GPT / Claude 前，需要把 CC Switch 打开吗？',
    qEn: 'Do I need to open CC Switch every time before using GPT / Claude?',
    aZh: '看你选的是「直连」还是「聚合」：直连模式（点 ▷ 启用）写完配置即可关闭 CC Switch；聚合模式（点「+」加入聚合池）必须保持 CC Switch 在后台运行。如果你忘了自己用的是哪种模式，建议直接在 CC Switch 设置里开启「开机自启」和「静默启动」——常驻内存占用极小，开机即用最省心。',
    aEn: 'It depends on Direct vs Aggregate mode: Direct mode works even after closing CC Switch, while Aggregate mode routes locally and requires CC Switch to stay running. If unsure, enable "Launch at startup" and "Start minimized" in CC Switch settings—RAM usage is tiny and it stays ready.',
  },
  {
    id: 'cc-switch-purpose',
    categoryZh: '入门',
    categoryEn: 'Start',
    qZh: '导入 CC Switch 有什么用？',
    qEn: 'What does importing to CC Switch do?',
    aZh: '本站提供的是接口地址（Base URL）和 API Key，不是独立聊天软件。CC Switch 负责把这俩配置一键写进 DeepSeek Harness (dsh)、Claude Desktop、Codex 等客户端里，省得你手动修改配置文件。',
    aEn: 'This site provides an API Base URL and API Key, not a standalone chat app. CC Switch writes them into clients like dsh, Claude Desktop, or Codex in one click so you do not have to edit config files manually.',
  },
  {
    id: 'first-hello',
    categoryZh: '入门',
    categoryEn: 'Start',
    qZh: '不想装软件，最快怎么问出第一句「你好」？',
    qEn: 'How can I send my first message without installing anything?',
    aZh: '直接点击顶部导航「04 // 对话」，选一个分组和模型就能直接发消息——零安装、国内直连免代理，10 秒即可测通。',
    aEn: 'Open 04 // Chat in the top bar, pick a model, and send a message directly—no installation or proxy needed.',
  },
  {
    id: 'budget-choice',
    categoryZh: '入门',
    categoryEn: 'Start',
    qZh: '日常聊天 / 写作业选哪个客户端和分组最省钱？',
    qEn: 'Which client and group are best for daily chat on a budget?',
    aZh: '优先推荐 DeepSeek Harness (dsh) 桌面版搭配 DeepSeek {{ratio:DeepSeek}} 分组（国内直连免代理），或选择 GPT Plus {{ratio:GPT Plus}}；重度写代码或预算充足再考虑 ccmax / 旗舰Claude。',
    aEn: 'Start with DeepSeek Harness (dsh) desktop + DeepSeek {{ratio:DeepSeek}} (direct in China) or GPT Plus {{ratio:GPT Plus}}. Use ccmax or flagship Claude only when you need heavy coding or have budget.',
  },
  {
    id: 'no-proxy',
    categoryZh: '网络',
    categoryEn: 'Network',
    qZh: '电脑没开代理，能用云驿吗？',
    qEn: 'Can I use YunYi without a proxy?',
    aZh: '能！「下载海外客户端需要代理」不等于「调用本站 API 需要代理」。本站接口本身在国内直连可用；没有代理时，可以直接用站内调试台或官网直连的 DeepSeek Harness (dsh) 桌面版。',
    aEn: 'Yes. Downloading overseas installers may require a proxy, but calling this API gateway works directly from mainland China without a proxy.',
  },
  {
    id: 'cc-switch-no-response',
    categoryZh: '网络',
    categoryEn: 'Network',
    qZh: '点了「一键导入 CC Switch」没反应怎么办？',
    qEn: 'Nothing happens when I click Import to CC Switch?',
    aZh: '请先确认电脑已经安装并启动了 CC Switch；浏览器弹窗询问「是否允许打开 CC Switch」时点允许。导入完成后记得在 CC Switch 里点击启用，再打开对应客户端。',
    aEn: 'Make sure CC Switch is installed and running, allow the browser deep-link prompt, then enable the imported profile inside CC Switch before opening your client.',
  },
  {
    id: 'avoid-malware',
    categoryZh: '网络',
    categoryEn: 'Network',
    qZh: '怎么避免下到盗版或带毒安装包？',
    qEn: 'How do I avoid counterfeit or malicious installers?',
    aZh: '请仅通过本站「02 · 客户端下载」列出的官网地址或官方 GitHub Releases 下载，尤其是 DeepSeek Harness 曾出现仿冒安装包夹带「银狐」病毒的情况。',
    aEn: 'Only download from the official websites or GitHub Releases linked in section 02. Counterfeit installers (such as fake DeepSeek Harness downloads carrying Silver Fox malware) exist on search engines.',
  },
  {
    id: 'consent-403',
    categoryZh: '密钥',
    categoryEn: 'Keys',
    qZh: '为什么签发密钥点不动 / 报 403 / 提示 legal_consent_required？',
    qEn: 'Why does creating a key fail with 403 legal_consent_required?',
    aZh: '说明你的账号尚未确认最新版的《用户服务协议》与《隐私政策》。刷新页面后在弹出的协议确认框里勾选同意，即可恢复密钥管理与 API 调用。',
    aEn: 'Your account has not confirmed the latest Terms of Service and Privacy Policy yet. Refresh the page and confirm the modal to unlock key management and API calls.',
  },
  {
    id: 'invalid-token-401',
    categoryZh: '密钥',
    categoryEn: 'Keys',
    qZh: '客户端报 401 Unauthorized: Invalid token 怎么办？',
    qEn: 'Why does my client get 401 Unauthorized: Invalid token?',
    aZh: '常见原因是你在「密钥」页把当前正在用的 Key 误禁用、删除或替换掉了，导致客户端还拿着旧 Key 调用。去「密钥」页把对应 Key 重新启用（或新建后重新导入 CC Switch）即可恢复。',
    aEn: 'Usually the key currently configured in your client was disabled, deleted, or replaced. Re-enable it in Keys (or create a new key and re-import it to CC Switch).',
  },
  {
    id: 'group-404',
    categoryZh: '密钥',
    categoryEn: 'Keys',
    qZh: '为什么调某些模型会报 404 或无权限？',
    qEn: 'Why do I get 404 or permission denied for a model?',
    aZh: '一把 Key 绑定一个分组，不能跨分组混调（例如 GPT Plus 的 Key 不能调 claude-*）。请去「密钥」页新建或切换对应分组，并注意模型名区分大小写（如 MiniMax-M4）。',
    aEn: 'Each key is bound to one group and cannot call models from another group. Also verify exact model ID casing (for example, MiniMax-M4).',
  },
  {
    id: 'currency-billing',
    categoryZh: '计费',
    categoryEn: 'Billing',
    qZh: '余额显示的 $ 是美元吗？为什么有时扣得比预期快？',
    qEn: 'Is $ in my balance real USD, and why does usage spike sometimes?',
    aZh: '不是外币资产：外模按 ¥1 = $1 站内单位计价，国模按 ¥1 = ¥1 人民币计价。使用 Agent、自动重试、长上下文或思考 Token 都会累计计费，可在「05 // 日志」查看每笔明细。',
    aEn: 'No—site credits are internal units (¥1 = $1 for global models, ¥1 = ¥1 for CN models). Agents, retries, long contexts, and reasoning tokens accumulate charges; inspect details in 05 // Logs.',
  },
  {
    id: 'topup-refund',
    categoryZh: '计费',
    categoryEn: 'Billing',
    qZh: '怎么充值？用不完的付费余额能退吗？',
    qEn: 'How do I top up, and can unused paid balance be refunded?',
    aZh: '目前通过兑换码充值（在钱包页输入兑换，或联系站长微信）。未消费的付费余额可凭订单凭证提交工单或发送邮件至 yunyi@silvite.cn 申请人工核查退款（赠送额度不折现）。',
    aEn: 'Top up via redemption codes in Wallet (or contact the admin on WeChat). Unused paid balance may be requested for manual refund via ticket or yunyi@silvite.cn (bonus credits are non-refundable).',
  },
  {
    id: 'privacy-logs',
    categoryZh: '隐私',
    categoryEn: 'Privacy',
    qZh: '本站会保存我的聊天正文吗？',
    qEn: 'Does this site store my chat prompts or responses?',
    aZh: '本站主库 logs 表仅记录调用元数据、Token 用量和耗时，不默认保存正常请求的提示词与响应正文；推理请求仍会传输至对应上游服务商。详情请阅读页脚《隐私政策》。',
    aEn: 'The primary logs table stores metadata, token counts, and latency—not normal prompt/response bodies by default. Requests are still transmitted to upstream providers for inference; see the Privacy Policy.',
  },
  {
    id: 'reset-and-ban',
    categoryZh: '账号',
    categoryEn: 'Account',
    qZh: '忘记密码或提示账号被封禁怎么办？',
    qEn: 'What if I forgot my password or my account is banned?',
    aZh: '登录页点击「忘记密码？」接收邮件重置链接即可直接设置新密码；如因安全拒绝风控被封禁或有异议，请按弹窗二维码联系站长微信或发邮件至 yunyi@silvite.cn 申诉。',
    aEn: 'Use Forgot Password on the sign-in page to receive an email reset link and set a new password. If disabled by safety guard, appeal via the admin WeChat QR or yunyi@silvite.cn.',
  },
]

export interface DocErrorCode {
  code: string
  zh: string
  en: string
  fixZh: string
  fixEn: string
}

export const DOC_ERROR_CODES: DocErrorCode[] = [
  {
    code: '400',
    zh: '请求参数格式错误（如 JSON 语法、字段类型不匹配）',
    en: 'Malformed request body or invalid parameter type',
    fixZh: '检查请求体字段、`messages` 数组格式及 `max_tokens` 是否为正整数。',
    fixEn: 'Verify JSON syntax, `messages` array structure, and positive `max_tokens`.',
  },
  {
    code: '401',
    zh: 'API Key 缺失、无效或已被禁用',
    en: 'Missing, invalid, or disabled API key',
    fixZh: '确认请求头为 `Authorization: Bearer sk-...`（或 `/v1/messages` 使用 `x-api-key`），并在「密钥」页检查该 Key 是否处于启用状态（未被误禁用或删除）。',
    fixEn: 'Check `Authorization: Bearer sk-...` (or `x-api-key` for `/v1/messages`), and confirm the key is enabled (not disabled or deleted) in Keys.',
  },
  {
    code: '403',
    zh: '账户余额不足、分组无权限或触发安全校验',
    en: 'Insufficient balance, group mismatch, or security check',
    fixZh: '检查余额是否 > 0，并确认该 Key 绑定的分组包含目标模型。',
    fixEn: 'Check account balance and verify the key group includes the target model.',
  },
  {
    code: '404',
    zh: '模型不存在或当前分组未配置该模型',
    en: 'Model not found or not enabled for the key group',
    fixZh: '核对模型名精确拼写与大小写（例如 `MiniMax-M4`），并在模型广场确认所属分组。',
    fixEn: 'Check exact spelling & case (e.g. `MiniMax-M4`) and matching group in Model Catalog.',
  },
  {
    code: '429',
    zh: '触发频率限制或上游并发配额已满',
    en: 'Rate limit exceeded or upstream concurrency saturated',
    fixZh: '建议客户端加入指数退避重试（1s / 2s / 4s），或切换同厂商其他分组。',
    fixEn: 'Add exponential backoff retries (1s / 2s / 4s) or switch to another group.',
  },
  {
    code: '502 / 503',
    zh: '上游服务暂时不可用或当前无可用账号',
    en: 'Upstream temporarily unavailable or no available accounts',
    fixZh: '稍后重试或查看「模型广场」最近 24 格状态条；持续失败请联系站长。',
    fixEn: 'Retry later or inspect the 24-bar uptime strip on the Model Catalog page.',
  },
]
