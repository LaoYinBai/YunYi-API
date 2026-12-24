import { pick, type Lang } from './i18n'

export type CatalogCategoryId =
  | 'anthropic'
  | 'openai'
  | 'gemini'
  | 'domestic'
  | 'image'

export interface CatalogCategoryDef {
  id: CatalogCategoryId
  labelZh: string
  labelEn: string
  subtitleZh: string
  subtitleEn: string
  iconHint: string
}

export const CATALOG_CATEGORIES: CatalogCategoryDef[] = [
  {
    id: 'anthropic',
    labelZh: 'Anthropic',
    labelEn: 'Anthropic',
    subtitleZh: 'Claude 系列主力',
    subtitleEn: 'Claude flagship & coding',
    iconHint: 'claude',
  },
  {
    id: 'openai',
    labelZh: 'OpenAI',
    labelEn: 'OpenAI',
    subtitleZh: 'GPT / Codex 系列',
    subtitleEn: 'GPT & Codex series',
    iconHint: 'gpt',
  },
  {
    id: 'gemini',
    labelZh: 'Gemini',
    labelEn: 'Gemini',
    subtitleZh: 'Gemini 4 Ultra 系列',
    subtitleEn: 'Gemini 4 Ultra series',
    iconHint: 'gemini',
  },
  {
    id: 'domestic',
    labelZh: '国产模型',
    labelEn: 'Domestic',
    subtitleZh: 'DeepSeek / GLM / Kimi / MiniMax / 豆包',
    subtitleEn: 'DeepSeek / GLM / Kimi / MiniMax / Doubao',
    iconHint: 'deepseek',
  },
  {
    id: 'image',
    labelZh: '生图模型',
    labelEn: 'Image',
    subtitleZh: 'GPT Image / Nano Banana / 混元',
    subtitleEn: 'GPT Image / Nano Banana / Hunyuan',
    iconHint: 'image',
  },
]

const GROUP_CATEGORY_MAP: Record<string, CatalogCategoryId> = {
  旗舰Claude: 'anthropic',
  ccmax: 'anthropic',
  'GPT Plus': 'openai',
  'GPT Pro': 'openai',
  GPT企业分组: 'openai',
  'Gemini Ultra 0.8x': 'gemini',
  'Gemini Ultra按次调用': 'gemini',
  DeepSeek: 'domestic',
  '国模分组（含官key DeepSeek）': 'domestic',
  '福利分组（不保稳定，酌情使用）': 'domestic',
  '豆包号池（站内吉祥物：豆沙包）': 'domestic',
  Image: 'image',
}

export function getGroupCategory(groupName: string): CatalogCategoryId {
  const exact = GROUP_CATEGORY_MAP[groupName]
  if (exact) return exact
  const lower = groupName.toLowerCase()
  if (lower.includes('image') || groupName.includes('生图')) return 'image'
  if (lower.includes('claude') || lower.includes('ccmax') || lower.includes('anthropic')) {
    return 'anthropic'
  }
  if (lower.includes('gemini')) return 'gemini'
  if (
    lower.includes('deepseek') ||
    lower.includes('豆包') ||
    lower.includes('国模') ||
    lower.includes('福利') ||
    lower.includes('glm') ||
    lower.includes('kimi') ||
    lower.includes('minimax') ||
    lower.includes('qwen')
  ) {
    return 'domestic'
  }
  return 'openai'
}

export interface GroupMeta {
  zh: string
  en: string
  perCall?: boolean
  isImage?: boolean
}

const GROUP_META_MAP: Record<string, GroupMeta> = {
  旗舰Claude: {
    zh: 'Claude 5 / 5.5 / 5.6 全系直连，适合复杂编程与长程推理',
    en: 'Full Claude 5 / 5.5 / 5.6 lineup for coding & deep reasoning',
  },
  ccmax: {
    zh: 'CC Max 高稳通道，适合 Claude Code 重度开发',
    en: 'High-stability CC Max tier for heavy Claude Code workflows',
  },
  'GPT Plus': {
    zh: '超高性价比 GPT-6 主力分组，日常编程与对话首选',
    en: 'High-value GPT-6 tier for daily coding and chat',
  },
  'GPT Pro': {
    zh: 'GPT-6 Pro 全系覆盖，响应稳定、支持低价 Luna 路由',
    en: 'Full GPT-6 Pro lineup with stable latency and Luna routing',
  },
  GPT企业分组: {
    zh: '企业高稳通道，含 codex-auto-review 代码评审专用',
    en: 'Enterprise-grade GPT channel with codex-auto-review',
  },
  'Gemini Ultra 0.8x': {
    zh: 'Gemini 4 全系按量 ×0.8，适合日常对话与高频调用',
    en: 'Gemini 4 metered at ×0.8 for chat and high-frequency calls',
  },
  'Gemini Ultra按次调用': {
    zh: 'Gemini 4 按次封顶计费，长上下文与大任务更省心',
    en: 'Flat per-call Gemini 4 billing for long-context tasks',
    perCall: true,
  },
  DeepSeek: {
    zh: 'DeepSeek V4 / V4.1 专属分组，全天一口价支持缓存折扣',
    en: 'Dedicated DeepSeek V4/V4.1 channel with prefix caching',
  },
  '国模分组（含官key DeepSeek）': {
    zh: 'GLM / Kimi / MiniMax / Qwen / MiMo 与官 Key DeepSeek',
    en: 'GLM, Kimi, MiniMax, Qwen, MiMo & official DeepSeek',
  },
  '福利分组（不保稳定，酌情使用）': {
    zh: '超低倍率体验池（0.1x），适合非关键任务与测试',
    en: 'Ultra-low-cost pool (0.1x) for non-critical testing',
  },
  '豆包号池（站内吉祥物：豆沙包）': {
    zh: '豆包 2.1 / 2.2 极低倍率号池（0.01x），轻量任务首选',
    en: 'Ultra-cheap Doubao 2.1/2.2 pool (0.01x) for light tasks',
  },
  Image: {
    zh: '按张计费，支持 GPT Image 2K/4K、Nano Banana 3 与混元生图',
    en: 'Per-image billing: GPT Image 2K/4K, Nano Banana 3 & Hunyuan',
    perCall: true,
    isImage: true,
  },
}

export function getGroupMeta(groupName: string): GroupMeta {
  const exact = GROUP_META_MAP[groupName]
  if (exact) return exact
  const cat = getGroupCategory(groupName)
  return {
    zh: cat === 'image' ? '按张计费生图分组' : '按站内实时倍率透明计费',
    en: cat === 'image' ? 'Per-image generation group' : 'Metered transparently at live group ratio',
    perCall: cat === 'image',
    isImage: cat === 'image',
  }
}

export function isPerCallGroup(groupName: string, desc?: string): boolean {
  if (GROUP_META_MAP[groupName]?.perCall) return true
  const d = (desc ?? '').trim()
  return d.includes('按次') || d.includes('按张') || groupName.includes('按次') || groupName === 'Image'
}

export interface DiscountBadge {
  text: string
  tone: 'green' | 'signal' | 'muted'
}

export function formatDiscountBadge(
  ratio: number,
  isPerCall: boolean,
  isImage: boolean,
  lang: Lang
): DiscountBadge {
  if (isImage) {
    return { text: pick(lang, '按张计费', 'Per image'), tone: 'signal' }
  }
  if (isPerCall) {
    return { text: pick(lang, '按次封顶', 'Per call'), tone: 'signal' }
  }
  if (Number.isFinite(ratio) && ratio > 0 && ratio < 1) {
    const saved = Math.round((1 - ratio) * 100)
    return {
      text: pick(lang, `×${ratio} · 省 ${saved}%`, `×${ratio} · -${saved}%`),
      tone: 'green',
    }
  }
  if (ratio === 1) {
    return { text: pick(lang, '标准倍率 ×1', 'Standard ×1'), tone: 'muted' }
  }
  return {
    text: pick(lang, `高稳直连 ×${ratio}`, `Flagship ×${ratio}`),
    tone: 'muted',
  }
}
