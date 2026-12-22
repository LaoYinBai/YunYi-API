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
      'GPT Plus（×0.2）与 GPT Pro（×0.3）为独立号池，调用时请在「密钥」页选择对应分组的 API Key。',
      'Codex / Agent 场景推荐走 `POST /v1/responses`（支持 WebSocket `GET /v1/responses` 与上下文压缩 `POST /v1/responses/compact`）。',
      '传统客户端也可直接继续调用 `POST /v1/chat/completions`，网关自动适配。',
    ],
    notesEn: [
      'GPT Plus (×0.2) and GPT Pro (×0.3) are separate pools; issue a key bound to the matching group.',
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
      '`ccmax`（×1.2）走原生 Anthropic 协议，延迟低，推荐用于 Claude Code / Cline 等长上下文编程工具。',
      '`旗舰Claude`（×1.5）覆盖 fable-5 / opus-5 / sonnet-5 全系列；两条分组各自独立，互不混用。',
      '使用 `/v1/messages` 时鉴权头可使用 `x-api-key: <KEY>`，同时必须带 `anthropic-version: 2023-06-01`。',
    ],
    notesEn: [
      '`ccmax` (×1.2) uses native Anthropic routing with low latency—recommended for Claude Code and agentic coding.',
      '`旗舰Claude` (×1.5) covers fable-5, opus-5, and sonnet-5 models separately.',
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
      'DeepSeek 分两路：`DeepSeek` 分组（×0.3）；官key DeepSeek（`deepseek-v4.1-flash-1214`、`deepseek-v4-pro`）位于 `国模分组（含官key DeepSeek）`（×0.55）。',
      '推理模型在响应 `choices[0].message.reasoning_content` 中返回思考过程；测试短回复时建议 `max_tokens` 给够（≥ 64），避免全被思考耗尽。',
    ],
    notesEn: [
      'DeepSeek comes in two routes: the `DeepSeek` group (×0.3), and official-key DeepSeek (`deepseek-v4.1-flash-1214`, `deepseek-v4-pro`) in `国模分组（含官key DeepSeek）` (×0.55).',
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
      '主力稳定池位于 `国模分组（含官key DeepSeek）`（×0.55）；`glm-5.2` / `glm-5.4` 等试验模型见 `福利分组`（不保稳定）。',
      'Flash 系列可能返回 `reasoning_content`，接入业务时请同时处理 `content` 与 `reasoning_content`。',
    ],
    notesEn: [
      'Production pool is in `国模分组（含官key DeepSeek）` (×0.55); experimental variants may appear in the welfare group.',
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
      '均位于 `国模分组（含官key DeepSeek）`（×0.55），直接用 `mimo-v2.6-flash` 或 `mimo-v2.6-pro` 调用即可。',
    ],
    notesEn: [
      'Available under `国模分组（含官key DeepSeek）` (×0.55) using `mimo-v2.6-flash` or `mimo-v2.6-pro`.',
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
      '位于 `国模分组（含官key DeepSeek）`（×0.55），兼容 OpenAI SDK 与主流客户端。',
    ],
    notesEn: [
      'Served under `国模分组（含官key DeepSeek）` (×0.55) via standard OpenAI SDK.',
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
    summaryZh: '覆盖混元文本模型（福利分组）与图像生成/编辑模型（`Image` 分组 ×0.4）。',
    summaryEn: 'Covers Hunyuan text models (welfare group) and image generation/edit models (`Image` group ×0.4).',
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
    summaryZh: '阶跃星辰 `step-5`，当前位于福利分组（×0.1，不保稳定），适合低成本测试与实验。',
    summaryEn: 'StepFun `step-5`, currently in the welfare group (×0.1, best-effort stability) for low-cost experiments.',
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

export interface DocClientDownload {
  id: string
  name: string
  iconHint: string
  protocolTag: string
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
    descZh: 'Anthropic 官方桌面客户端，通过 CC Switch 接入本站 ccmax / 旗舰Claude。',
    descEn: 'Official Anthropic desktop app; connect to ccmax / flagship Claude via CC Switch.',
    url: 'https://claude.ai/download',
    urlLabelZh: '官网下载',
    urlLabelEn: 'Official Site',
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    iconHint: 'claude-sonnet-5-5',
    protocolTag: 'Anthropic /v1/messages',
    descZh: 'Anthropic 官方终端编程 Agent，推荐配合 ccmax 分组走原生协议。',
    descEn: 'Official Anthropic terminal coding agent; recommended with ccmax native routing.',
    url: 'https://code.claude.com/docs/en/overview',
    urlLabelZh: '官网文档',
    urlLabelEn: 'Docs',
    secondaryUrl: 'https://github.com/anthropics/claude-code',
    secondaryLabelZh: 'GitHub',
    secondaryLabelEn: 'GitHub',
  },
  {
    id: 'codex',
    name: 'OpenAI Codex',
    iconHint: 'gpt-6.3-astra',
    protocolTag: 'OpenAI /v1/responses',
    descZh: 'OpenAI 官方终端编程 Agent，接入本站 GPT Plus / GPT Pro / GPT企业分组。',
    descEn: 'Official OpenAI terminal coding agent for GPT Plus / Pro / Enterprise pools.',
    url: 'https://openai.com/codex',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
    secondaryUrl: 'https://github.com/openai/codex',
    secondaryLabelZh: 'GitHub',
    secondaryLabelEn: 'GitHub',
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    iconHint: 'gemini',
    protocolTag: 'Gemini 原生',
    descZh: 'Google 官方终端 AI 助手，支持 CC Switch 一键切换端点。',
    descEn: 'Official Google terminal assistant with CC Switch endpoint switching.',
    url: 'https://geminicli.com',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
    secondaryUrl: 'https://github.com/google-gemini/gemini-cli',
    secondaryLabelZh: 'GitHub',
    secondaryLabelEn: 'GitHub',
  },
  {
    id: 'deepseek-harness',
    name: 'DeepSeek Harness (dsh)',
    iconHint: 'deepseek-v4-pro',
    protocolTag: 'OpenAI /v1',
    descZh: 'DeepSeek 官方开源 Agent 框架，推荐使用 npx @deepseek-ai/dsh web 启动。',
    descEn: 'Official open-source DeepSeek agent harness; launch via npx @deepseek-ai/dsh web.',
    url: 'https://www.deepseek.com/harness/',
    urlLabelZh: '官网下载',
    urlLabelEn: 'Official Download',
    secondaryUrl: 'https://github.com/deepseek-ai/deepseek-harness/releases',
    secondaryLabelZh: 'GitHub Releases',
    secondaryLabelEn: 'GitHub Releases',
    warningZh: '安全警示：网络上曾出现仿冒安装包夹带「银狐」病毒，切勿从搜索引擎第三方站下载，仅认准上方官方地址或 npm 官方包。',
    warningEn: 'Security warning: Counterfeit installers carrying Silver Fox malware have circulated online. Use only the official links above or the official npm package.',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    iconHint: 'opencode',
    protocolTag: 'OpenAI /v1',
    descZh: '开源终端编程 Agent（原 sst/opencode），生态活跃、兼容多模型。',
    descEn: 'Open-source terminal coding agent (formerly sst/opencode).',
    url: 'https://opencode.ai',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
    secondaryUrl: 'https://github.com/anomalyco/opencode',
    secondaryLabelZh: 'GitHub',
    secondaryLabelEn: 'GitHub',
  },
  {
    id: 'grok-build',
    name: 'Grok Build',
    iconHint: 'grok',
    protocolTag: 'OpenAI /v1/responses',
    descZh: 'xAI 官方 Rust 全屏 TUI 终端编程 Agent。',
    descEn: 'Official xAI fullscreen TUI coding agent built in Rust.',
    url: 'https://docs.x.ai/build/overview',
    urlLabelZh: '官方文档',
    urlLabelEn: 'Docs',
    secondaryUrl: 'https://github.com/xai-org/grok-build',
    secondaryLabelZh: 'GitHub',
    secondaryLabelEn: 'GitHub',
  },
  {
    id: 'copilot-cli',
    name: 'GitHub Copilot CLI',
    iconHint: 'github',
    protocolTag: 'OpenAI /v1',
    descZh: 'GitHub 官方终端编程助手，支持通过 CC Switch 配置自定义端点。',
    descEn: 'Official GitHub terminal assistant configurable via CC Switch.',
    url: 'https://docs.github.com/en/copilot/how-tos/copilot-cli',
    urlLabelZh: '官方文档',
    urlLabelEn: 'Docs',
  },
  {
    id: 'antigravity-cli',
    name: 'Antigravity CLI',
    iconHint: 'gemini',
    protocolTag: 'Gemini 原生',
    descZh: 'Google Antigravity 官方命令行工具。',
    descEn: 'Official Google Antigravity command-line interface.',
    url: 'https://antigravity.google',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
  },
  {
    id: 'openclaw',
    name: 'OpenClaw',
    iconHint: 'openclaw',
    protocolTag: 'OpenAI /v1',
    descZh: '开源 AI Agent 框架与自动化工具。',
    descEn: 'Open-source AI agent framework and automation tool.',
    url: 'https://openclaw.ai',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
    secondaryUrl: 'https://github.com/openclaw/openclaw',
    secondaryLabelZh: 'GitHub',
    secondaryLabelEn: 'GitHub',
  },
  {
    id: 'hermes-agent',
    name: 'Hermes Agent',
    iconHint: 'hermes',
    protocolTag: 'OpenAI /v1',
    descZh: 'Nous Research 开源 Agent，兼容 OpenAI 对话协议。',
    descEn: 'Open-source agent from Nous Research with OpenAI-compatible API.',
    url: 'https://github.com/NousResearch/hermes-agent',
    urlLabelZh: 'GitHub',
    urlLabelEn: 'GitHub',
  },
  {
    id: 'pi',
    name: 'Pi',
    iconHint: 'pi',
    protocolTag: 'OpenAI /v1',
    descZh: '轻量、可扩展的终端编程 Agent CLI 工具链。',
    descEn: 'Minimal, extensible terminal coding agent toolkit.',
    url: 'https://pi.dev',
    urlLabelZh: '官网',
    urlLabelEn: 'Official Site',
    secondaryUrl: 'https://github.com/earendil-works/pi',
    secondaryLabelZh: 'GitHub',
    secondaryLabelEn: 'GitHub',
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
    fixZh: '确认请求头为 `Authorization: Bearer sk-...`（或 `/v1/messages` 使用 `x-api-key`）。',
    fixEn: 'Check `Authorization: Bearer sk-...` (or `x-api-key` for `/v1/messages`).',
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
