const DOMESTIC_MODEL_PATTERN =
  /deepseek|qwen|glm|chatglm|kimi|moonshot|doubao|minimax|mimo|ernie|hunyuan|hy4|step-/i

export function isDomesticModel(modelName: string): boolean {
  return DOMESTIC_MODEL_PATTERN.test(modelName)
}

export function formatPerMillion(amount: number, currency = '$'): string {
  if (!Number.isFinite(amount) || amount <= 0) return `${currency}0.00 / 1M`
  if (amount < 0.01) return `${currency}${amount.toFixed(4)} / 1M`
  if (amount < 1) return `${currency}${amount.toFixed(3)} / 1M`
  return `${currency}${amount.toFixed(2)} / 1M`
}

export interface ModelMeta {
  zh: string
  en: string
  tags: string[]
  contextWindow?: string
  specKind?: 'ctx' | 'img'
}

const MODEL_META_MAP: Record<string, ModelMeta> = {
  // === OpenAI ===
  'gpt-6.3-astra': {
    zh: 'OpenAI 旗舰前沿推理模型，适合复杂架构设计、长程编程与深度研究。',
    en: 'Flagship frontier reasoning model for complex coding and deep research.',
    tags: ['推理', '编程', '旗舰', '视觉'],
    contextWindow: '1.05M',
  },
  'gpt-6.2-astra': {
    zh: 'OpenAI 旗舰 Astra 系列，擅长高难度推理、代码重构与文档创作。',
    en: 'Flagship Astra tier built for heavy reasoning, coding, and writing.',
    tags: ['推理', '编程', '旗舰', '视觉'],
    contextWindow: '1.05M',
  },
  'gpt-6-astra': {
    zh: 'GPT-6 旗舰推理底座，兼顾复杂分析与多步骤 Agent 任务规划。',
    en: 'GPT-6 flagship reasoning foundation for analysis and agent workflows.',
    tags: ['推理', 'Agent', '旗舰'],
    contextWindow: '1.05M',
  },
  'gpt-6.2-sol': {
    zh: '主力高性能编程与日常工作流模型，速度、智能与成本均衡。',
    en: 'Balanced high-performance model for coding and everyday workflows.',
    tags: ['编程', '均衡', 'Agent', '视觉'],
    contextWindow: '1.05M',
  },
  'gpt-6.1-sol': {
    zh: '面向复杂编程、工具调用与智能体协作的高性价比主力模型。',
    en: 'High-value workhorse for complex coding, tools, and agents.',
    tags: ['编程', '工具', 'Agent'],
    contextWindow: '1.05M',
  },
  'gpt-6-sol': {
    zh: 'GPT-6 Sol 系列，适合稳定生产环境与日常开发任务。',
    en: 'Reliable GPT-6 Sol tier for production and daily engineering.',
    tags: ['编程', '稳定', '工具'],
    contextWindow: '1.05M',
  },
  'gpt-6.1-terra': {
    zh: '轻量均衡型模型，适合高频写作、视觉理解与桌面操作任务。',
    en: 'Lightweight balanced tier for writing, vision, and computer use.',
    tags: ['均衡', '高频', '视觉'],
    contextWindow: '1.05M',
  },
  'gpt-6-luna': {
    zh: '超低价高速模型，适合高并发路由、信息提取与轻量分类。',
    en: 'Ultra-low-cost fast model for routing, extraction, and classification.',
    tags: ['高速', '低价', '工具'],
    contextWindow: '1.05M',
  },
  'codex-auto-review': {
    zh: 'Codex 自动化代码审查专用模型，聚焦 Diff 缺陷发现与安全审计。',
    en: 'Dedicated Codex code review model for diff analysis and security checks.',
    tags: ['编程', '审查', '低价'],
    contextWindow: '272K',
  },

  // === Anthropic ===
  'claude-opus-5-6': {
    zh: 'Claude 5.6 旗舰推理与长程编程模型，适合高难工程重构与深度分析。',
    en: 'Claude 5.6 flagship for complex engineering, reasoning, and agents.',
    tags: ['旗舰', '编程', '推理', '缓存'],
    contextWindow: '1M',
  },
  'claude-sonnet-5-6': {
    zh: 'Claude 5.6 均衡主力模型，兼顾编码质量、响应速度与缓存折扣。',
    en: 'Claude 5.6 balanced workhorse for coding, tools, and agents.',
    tags: ['编程', '均衡', 'Agent', '缓存'],
    contextWindow: '1M',
  },
  'claude-opus-5-5': {
    zh: 'Claude 旗舰长程编程与专业知识推理模型，支持缓存读取折扣。',
    en: 'Flagship Claude model for long-horizon coding and expert reasoning.',
    tags: ['旗舰', '编程', '推理', '缓存'],
    contextWindow: '1M',
  },
  'claude-sonnet-5-5': {
    zh: 'Claude 均衡主力编程模型，适合智能体协作与高并发日常开发。',
    en: 'Balanced Claude workhorse for agents and high-concurrency coding.',
    tags: ['编程', '均衡', 'Agent', '缓存'],
    contextWindow: '1M',
  },
  'claude-haiku-5-5': {
    zh: 'Claude 轻量快速模型，适合高响应对话、路由与办公批处理。',
    en: 'Fast lightweight Claude tier for routing and everyday tasks.',
    tags: ['高速', '低价', '缓存'],
    contextWindow: '1M',
  },
  'claude-fable-5-2': {
    zh: 'Claude Fable 5.2 高难推理模型，擅长长程智能体任务与深度分析。',
    en: 'Claude Fable 5.2 for hard reasoning and long-horizon agent workflows.',
    tags: ['推理', 'Agent', '旗舰', '缓存'],
    contextWindow: '1M',
  },
  'claude-fable-5-1': {
    zh: 'Claude Fable 5.1 推理底座，兼顾复杂规划与创意写作质量。',
    en: 'Claude Fable 5.1 reasoning tier for planning and writing.',
    tags: ['推理', '规划', '缓存'],
    contextWindow: '1M',
  },
  'claude-fable-5': {
    zh: 'Claude Fable 5 系列，适合创意写作、深度分析与可控智能体。',
    en: 'Claude Fable 5 for creative writing and controllable agents.',
    tags: ['写作', '分析', '缓存'],
    contextWindow: '1M',
  },
  'claude-opus-5': {
    zh: 'Claude Opus 5 旗舰模型，面向复杂编程、智能体与专业工作。',
    en: 'Claude Opus 5 flagship for complex coding and professional work.',
    tags: ['旗舰', '编程', '缓存'],
    contextWindow: '1M',
  },
  'claude-sonnet-5': {
    zh: 'Claude Sonnet 5 均衡模型，适合日常编程、网页浏览与通用任务。',
    en: 'Claude Sonnet 5 balanced tier for coding and general tasks.',
    tags: ['编程', '均衡', '缓存'],
    contextWindow: '1M',
  },

  // === Gemini ===
  'gemini-4-carbon': {
    zh: 'Gemini 4 系列旗舰推理模型，适合复杂长程任务、深度分析与高难度编码。',
    en: 'Gemini 4 flagship reasoning model for long-horizon tasks and complex code.',
    tags: ['旗舰', '推理', '视觉', '缓存'],
    contextWindow: '1M',
  },
  'gemini-4-neon': {
    zh: 'Gemini 4 系列均衡主力模型，兼顾深度推理与端到端响应效率。',
    en: 'Gemini 4 balanced tier blending reasoning depth and speed.',
    tags: ['主力', '均衡', '编码', '缓存'],
    contextWindow: '1M',
  },
  'gemini-4-hydrogen': {
    zh: 'Gemini 4 系列高效轻快模型，针对日常编码、工具调用与 Agent 工作流优化。',
    en: 'Gemini 4 high-efficiency model for everyday coding and agents.',
    tags: ['高速', '高效', 'Agent', '缓存'],
    contextWindow: '1M',
  },
  'gemini-4-helium': {
    zh: 'Gemini 4 Helium 轻快多模态模型，兼顾速度与长上下文综合表现。',
    en: 'Gemini 4 Helium fast multimodal model with 1M context.',
    tags: ['高速', '多模态', '缓存'],
    contextWindow: '1M',
  },

  // === Domestic ===
  'deepseek-v4-pro': {
    zh: 'DeepSeek 旗舰推理模型，长上下文强悍，全天一口价支持缓存折扣。',
    en: 'DeepSeek flagship reasoning model with strong context caching.',
    tags: ['推理', '长文本', '缓存'],
    contextWindow: '1M',
  },
  'deepseek-v4.1-flash': {
    zh: 'DeepSeek 高速轻量模型，响应快、性价比极高，支持缓存命中折扣。',
    en: 'Fast, cost-effective DeepSeek model with prefix cache discounts.',
    tags: ['高速', '低价', '缓存'],
    contextWindow: '1M',
  },
  'glm-5.4': {
    zh: '智谱 GLM-5.4 最新旗舰版本，强化长程编码与工具编排能力。',
    en: 'Latest Zhipu GLM-5.4 flagship for coding and tool orchestration.',
    tags: ['国模', '旗舰', '编程'],
    contextWindow: '1M',
  },
  'glm-5.3': {
    zh: '智谱 GLM 旗舰模型，面向长程编程与复杂智能体工作流。',
    en: 'Zhipu GLM flagship for long-horizon coding and agent workflows.',
    tags: ['国模', '旗舰', '编程'],
    contextWindow: '1M',
  },
  'glm-5.3-flashx': {
    zh: 'GLM-5.3 FlashX 高效增强版，兼顾响应速度与多模态理解。',
    en: 'GLM-5.3 FlashX enhanced fast multimodal model.',
    tags: ['国模', '高速', '多模态'],
    contextWindow: '1M',
  },
  'glm-5.3-flash': {
    zh: '原生多模态 GLM 高速轻量模型，成本低、适合高频调用。',
    en: 'Lightweight native multimodal GLM model for high-frequency calls.',
    tags: ['国模', '低价', '多模态'],
    contextWindow: '1M',
  },
  'glm-5.2': {
    zh: '智谱开源 GLM 旗舰底座，擅长长程推理与工具调用。',
    en: 'Open-source GLM flagship for reasoning and tool calling.',
    tags: ['国模', '旗舰', '推理'],
    contextWindow: '1M',
  },
  'MiniMax-M4': {
    zh: 'MiniMax M4 旗舰推理与编码模型，适合高并发复杂任务。',
    en: 'MiniMax M4 flagship for reasoning, coding, and high concurrency.',
    tags: ['国模', '旗舰', '编程'],
    contextWindow: '1M',
  },
  'minimax-m4-highspeed': {
    zh: 'MiniMax M4 高速版，大幅降低首字延迟，适合实时交互场景。',
    en: 'MiniMax M4 high-speed edition for low-latency interactive apps.',
    tags: ['国模', '高速', '推理'],
    contextWindow: '1M',
  },
  'MiniMax-M3': {
    zh: 'MiniMax M3 主力模型，官方原生通道直连、高并发稳定。',
    en: 'MiniMax M3 workhorse with stable native concurrency.',
    tags: ['国模', '均衡'],
    contextWindow: '1M',
  },
  'MiniMax-M3.1-Flash': {
    zh: 'MiniMax M3.1 Flash 轻量高速版本，适合高频问答与批处理。',
    en: 'MiniMax M3.1 Flash lightweight tier for high-frequency tasks.',
    tags: ['国模', '高速', '低价'],
    contextWindow: '1M',
  },
  'mimo-v2.6-flash': {
    zh: '小米 MiMo V2.6 Flash 高速轻量模型，缓存命中极其便宜。',
    en: 'Xiaomi MiMo V2.6 Flash fast model with ultra-cheap cache hits.',
    tags: ['国模', '高速', '缓存'],
    contextWindow: '1M',
  },
  'mimo-v2.6-pro': {
    zh: '小米 MiMo V2.6 Pro 主力推理模型，性价比与缓存表现优异。',
    en: 'Xiaomi MiMo V2.6 Pro reasoning model with strong cache discounts.',
    tags: ['国模', '推理', '缓存'],
    contextWindow: '1M',
  },
  'kimi-k3.1-pro': {
    zh: '月之暗面 Kimi K3.1 Pro 旗舰长文本模型，支持缓存写入/读取。',
    en: 'Moonshot Kimi K3.1 Pro flagship long-context model.',
    tags: ['国模', '旗舰', '长文本', '缓存'],
    contextWindow: '1M',
  },
  'kimi-k3.2-flash': {
    zh: 'Moonshot 首款 Flash 系列模型，1M 上下文，原生支持文本、图片与视频输入，兼顾极速响应与高性价比，适合高频日常任务、投研文档处理与多 Agent 并行子任务执行。',
    en: 'Moonshot first Flash-tier model with 1M context and native image/video input, built for fast high-frequency tasks and parallel subagents.',
    tags: ['国模', '高速', '多模态', '缓存'],
    contextWindow: '1M',
  },
  'qwen3.8-max': {
    zh: '通义千问 Qwen 3.8 Max 旗舰模型，中文理解与工具调用出色。',
    en: 'Qwen 3.8 Max flagship with strong Chinese and tool-calling capabilities.',
    tags: ['国模', '旗舰', '工具'],
    contextWindow: '1M',
  },
  hy4std: {
    zh: '混元 Hy4 标准版（福利池），适合常规中文对话与内容创作。',
    en: 'Hunyuan Hy4 standard tier (bonus pool) for general Chinese tasks.',
    tags: ['国模', '均衡'],
    contextWindow: '1M',
  },
  hy4flash: {
    zh: '混元 Hy4 Flash 轻量版（福利池），响应迅速、低成本调用。',
    en: 'Hunyuan Hy4 Flash fast tier (bonus pool) for lightweight calls.',
    tags: ['国模', '高速', '低价'],
    contextWindow: '1M',
  },
  'hy4.1-flash': {
    zh: '混元 Hy4.1 Flash 升级版（福利池），速度与稳定性进一步提升。',
    en: 'Hunyuan Hy4.1 Flash upgraded fast tier (bonus pool).',
    tags: ['国模', '高速', '低价'],
    contextWindow: '1M',
  },
  'step-5': {
    zh: '阶跃星辰 Step-5 旗舰多模态模型（福利池），擅长图文理解与创作。',
    en: 'StepFun Step-5 multimodal model (bonus pool) for vision and text.',
    tags: ['国模', '多模态', '推理'],
    contextWindow: '1M',
  },
  'doubao-2.1-pro': {
    zh: '豆包 2.1 Pro 主力模型（超低倍率号池），中文表达自然流畅。',
    en: 'Doubao 2.1 Pro workhorse (ultra-low-cost pool) with fluent Chinese.',
    tags: ['国模', '低价', '写作'],
    contextWindow: '1M',
  },
  'doubao-2.2-turbo': {
    zh: '豆包 2.2 Turbo 加速版本，适合高并发对话、摘要与信息抽取。',
    en: 'Doubao 2.2 Turbo fast tier for high-concurrency chat and extraction.',
    tags: ['国模', '高速', '低价'],
    contextWindow: '1M',
  },
  'doubao-2.1-lite': {
    zh: '豆包 2.1 Lite 极速轻量模型，适合海量分类与草稿生成。',
    en: 'Doubao 2.1 Lite ultra-light model for bulk classification and drafts.',
    tags: ['国模', '高速', '极低价'],
    contextWindow: '1M',
  },

  // === Image ===
  'gemini-nano-banana-3': {
    zh: 'Gemini Nano Banana 3 原生生图模型，细节与中文提示词遵循表现出色。',
    en: 'Gemini Nano Banana 3 native image generation model with strong prompt adherence.',
    tags: ['生图', '文生图', '按张'],
    contextWindow: '1K–8K',
    specKind: 'img',
  },
  'hunyuan-image-alpha': {
    zh: '混元生图 Alpha 文生图模型，高性价比快速出图。',
    en: 'Hunyuan Image Alpha text-to-image model for fast, low-cost generation.',
    tags: ['生图', '文生图', '按张'],
    contextWindow: '2K',
    specKind: 'img',
  },
  'hunyuan-image-alpha-edit': {
    zh: '混元生图 Alpha 改图版，支持图生图编辑与局部重绘。',
    en: 'Hunyuan Image Alpha edit model for image-to-image editing.',
    tags: ['生图', '图生图', '按张'],
    contextWindow: '2K',
    specKind: 'img',
  },
}

function inferImageMeta(modelName: string): ModelMeta | null {
  const lower = modelName.toLowerCase()
  if (!lower.startsWith('gpt-image-')) return null
  const is4k = lower.endsWith('-4k')
  const isFlare = lower.includes('flare')
  const isSunburst = lower.includes('sunburst')
  let flavorZh = '标准'
  let flavorEn = 'standard'
  if (isFlare) {
    flavorZh = 'Flare 高表现力'
    flavorEn = 'Flare expressive'
  } else if (isSunburst) {
    flavorZh = 'Sunburst 细腻质感'
    flavorEn = 'Sunburst refined'
  }
  const res = is4k ? '4K' : '2K'
  const tags = ['生图', '文生图', '图生图', res]
  return {
    zh: `GPT Image ${res} ${flavorZh}生图模型，支持文生图与图生图编辑，按张透明计费。`,
    en: `GPT Image ${res} (${flavorEn}) supporting generation and editing, billed per image.`,
    tags,
    contextWindow: res,
    specKind: 'img',
  }
}

export function getModelMeta(modelName: string, apiDescription?: string): ModelMeta {
  const hardcoded = MODEL_META_MAP[modelName] ?? inferImageMeta(modelName)
  const apiText = apiDescription?.trim()
  if (apiText) {
    return {
      zh: apiText,
      en: apiText,
      tags: hardcoded?.tags ?? (isDomesticModel(modelName) ? ['国模'] : ['直连']),
      contextWindow: hardcoded?.contextWindow,
      specKind: hardcoded?.specKind,
    }
  }
  if (hardcoded) return hardcoded
  if (isDomesticModel(modelName)) {
    return {
      zh: '国产主流模型，按站内透明单价实时计费。',
      en: 'Domestic model billed transparently at real-time rates.',
      tags: ['国模'],
    }
  }
  return {
    zh: '海外官方模型，直连低延迟，按站内折后单价实时计费。',
    en: 'Direct low-latency model billed at discounted site rates.',
    tags: ['直连'],
  }
}
