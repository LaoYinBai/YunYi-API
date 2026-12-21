import { Check, Copy, LayoutGrid, List, Search, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import {
  fetchModelHealth,
  fetchPricing,
  type ModelHealthItem,
  type PricingItem,
} from '../api'
import { pick, tr, type Lang } from '../i18n'
import { ProviderIcon } from '../ProviderIcon'

const DOMESTIC_MODEL_PATTERN =
  /deepseek|qwen|glm|chatglm|kimi|moonshot|doubao|minimax|mimo|ernie|hunyuan|step-/i

function isDomesticModel(modelName: string): boolean {
  return DOMESTIC_MODEL_PATTERN.test(modelName)
}

function formatPerMillion(amount: number, currency = '$'): string {
  if (!Number.isFinite(amount) || amount <= 0) return `${currency}0.00 / 1M`
  if (amount < 0.01) return `${currency}${amount.toFixed(4)} / 1M`
  if (amount < 1) return `${currency}${amount.toFixed(3)} / 1M`
  return `${currency}${amount.toFixed(2)} / 1M`
}

interface ModelMeta {
  zh: string
  en: string
  tags: string[]
}

const MODEL_META_MAP: Record<string, ModelMeta> = {
  'gpt-6.3-astra': {
    zh: 'OpenAI 旗舰前沿推理模型，适合复杂架构设计、长程编程与深度研究。',
    en: 'Flagship frontier reasoning model for complex coding and deep research.',
    tags: ['推理', '编程', '旗舰'],
  },
  'gpt-6.2-astra': {
    zh: 'OpenAI 旗舰 Astra 系列，擅长高难度推理、代码重构与文档创作。',
    en: 'Flagship Astra tier built for heavy reasoning, coding, and writing.',
    tags: ['推理', '编程', '旗舰'],
  },
  'gpt-6-astra': {
    zh: 'GPT-6 旗舰推理底座，兼顾复杂分析与多步骤 Agent 任务规划。',
    en: 'GPT-6 flagship reasoning foundation for analysis and agent workflows.',
    tags: ['推理', 'Agent', '旗舰'],
  },
  'gpt-6.2-sol': {
    zh: '主力高性能编程与日常工作流模型，速度、智能与成本均衡。',
    en: 'Balanced high-performance model for coding and everyday workflows.',
    tags: ['编程', '均衡', 'Agent'],
  },
  'gpt-6.1-sol': {
    zh: '面向复杂编程、工具调用与智能体协作的高性价比主力模型。',
    en: 'High-value workhorse for complex coding, tools, and agents.',
    tags: ['编程', '工具', 'Agent'],
  },
  'gpt-6-sol': {
    zh: 'GPT-6 Sol 系列，适合稳定生产环境与日常开发任务。',
    en: 'Reliable GPT-6 Sol tier for production and daily engineering.',
    tags: ['编程', '稳定'],
  },
  'gpt-6.1-terra': {
    zh: '轻量均衡型模型，适合高频写作、视觉理解与桌面操作任务。',
    en: 'Lightweight balanced tier for writing, vision, and computer use.',
    tags: ['均衡', '高频', '工具'],
  },
  'gpt-6-luna': {
    zh: '超低价高速模型，适合高并发路由、信息提取与轻量分类。',
    en: 'Ultra-low-cost fast model for routing, extraction, and classification.',
    tags: ['高速', '低价'],
  },
  'gpt-5.6-sol': {
    zh: 'GPT-5.6 主力档位，适合既有工作流与兼容性项目调用。',
    en: 'GPT-5.6 flagship tier retained for established workflows.',
    tags: ['经典', '编程'],
  },
  'gpt-5.6-terra': {
    zh: 'GPT-5.6 均衡档位，适合常规文本处理与代码辅助。',
    en: 'GPT-5.6 balanced tier for general text and coding tasks.',
    tags: ['经典', '均衡'],
  },
  'gpt-5.6-luna': {
    zh: 'GPT-5.6 轻量高速档位，低成本完成简单问答与批处理。',
    en: 'GPT-5.6 lightweight fast tier for simple QA and batch jobs.',
    tags: ['经典', '高速'],
  },
  'deepseek-v4-pro': {
    zh: 'DeepSeek 旗舰推理模型，长上下文强悍，按官方高峰价 3 折全天一口价。',
    en: 'DeepSeek flagship reasoning model with strong context caching.',
    tags: ['推理', '长文本', '缓存'],
  },
  'deepseek-v4.1-flash': {
    zh: 'DeepSeek 高速轻量模型，响应快、性价比极高，支持缓存命中折扣。',
    en: 'Fast, cost-effective DeepSeek model with prefix cache discounts.',
    tags: ['高速', '低价', '缓存'],
  },
  'claude-opus-5-5': {
    zh: 'Claude 旗舰长程编程与专业知识推理模型，支持缓存读取折扣。',
    en: 'Flagship Claude model for long-horizon coding and expert reasoning.',
    tags: ['旗舰', '编程', '推理'],
  },
  'claude-sonnet-5-5': {
    zh: 'Claude 均衡主力编程模型，适合智能体协作与高并发日常开发。',
    en: 'Balanced Claude workhorse for agents and high-concurrency coding.',
    tags: ['编程', '均衡', 'Agent'],
  },
  'claude-haiku-5-5': {
    zh: 'Claude 轻量快速模型，适合高响应对话、路由与办公批处理。',
    en: 'Fast lightweight Claude tier for routing and everyday tasks.',
    tags: ['高速', '低价'],
  },
  'claude-fable-5-2': {
    zh: 'Claude Fable 5.2 高难推理模型，擅长长程智能体任务与深度分析。',
    en: 'Claude Fable 5.2 for hard reasoning and long-horizon agent workflows.',
    tags: ['推理', 'Agent', '旗舰'],
  },
  'claude-fable-5-1': {
    zh: 'Claude Fable 5.1 推理底座，兼顾复杂规划与创意写作质量。',
    en: 'Claude Fable 5.1 reasoning tier for planning and writing.',
    tags: ['推理', '规划'],
  },
  'claude-fable-5': {
    zh: 'Claude Fable 5 系列，适合创意写作、深度分析与可控智能体。',
    en: 'Claude Fable 5 for creative writing and controllable agents.',
    tags: ['写作', '分析'],
  },
  'claude-opus-5': {
    zh: 'Claude Opus 5 旗舰模型，面向复杂编程、智能体与专业工作。',
    en: 'Claude Opus 5 flagship for complex coding and professional work.',
    tags: ['旗舰', '编程'],
  },
  'claude-sonnet-5': {
    zh: 'Claude Sonnet 5 均衡模型，适合日常编程、网页浏览与通用任务。',
    en: 'Claude Sonnet 5 balanced tier for coding and general tasks.',
    tags: ['编程', '均衡'],
  },
  'glm-5.3-flashx': {
    zh: 'GLM-5.3 FlashX 高效增强版，兼顾响应速度与多模态理解。',
    en: 'GLM-5.3 FlashX enhanced fast multimodal model.',
    tags: ['国模', '高速', '多模态'],
  },
  'glm-5.3-flash': {
    zh: '原生多模态 GLM 高速轻量模型，成本低、适合高频调用。',
    en: 'Lightweight native multimodal GLM model for high-frequency calls.',
    tags: ['国模', '低价', '多模态'],
  },
  'glm-5.3': {
    zh: '智谱 GLM 旗舰模型，面向长程编程与复杂智能体工作流。',
    en: 'Zhipu GLM flagship for long-horizon coding and agent workflows.',
    tags: ['国模', '旗舰', '编程'],
  },
  'glm-5.2': {
    zh: '智谱开源 GLM 旗舰底座，擅长长程推理与工具调用。',
    en: 'Open-source GLM flagship for reasoning and tool calling.',
    tags: ['国模', '旗舰', '推理'],
  },
  'MiniMax-M3': {
    zh: 'MiniMax M3 主力模型，官方原生通道直连、高并发稳定。',
    en: 'MiniMax M3 workhorse with stable native concurrency.',
    tags: ['国模', '均衡'],
  },
  'mimo-v2.6-flash': {
    zh: '小米 MiMo V2.6 Flash 高速轻量模型，缓存命中极其便宜。',
    en: 'Xiaomi MiMo V2.6 Flash fast model with ultra-cheap cache hits.',
    tags: ['国模', '高速', '缓存'],
  },
  'mimo-v2.6-pro': {
    zh: '小米 MiMo V2.6 Pro 主力推理模型，性价比与缓存表现优异。',
    en: 'Xiaomi MiMo V2.6 Pro reasoning model with strong cache discounts.',
    tags: ['国模', '推理', '缓存'],
  },
  'kimi-k3.1-pro': {
    zh: '月之暗面 Kimi K3.1 Pro 旗舰长文本模型，支持缓存写入/读取。',
    en: 'Moonshot Kimi K3.1 Pro flagship long-context model.',
    tags: ['国模', '旗舰', '长文本'],
  },
  'qwen3.8-max': {
    zh: '通义千问 Qwen 3.8 Max 旗舰模型，中文理解与工具调用出色。',
    en: 'Qwen 3.8 Max flagship with strong Chinese and tool-calling capabilities.',
    tags: ['国模', '旗舰', '工具'],
  },
}

function getModelMeta(modelName: string, apiDescription?: string): ModelMeta {
  const apiText = apiDescription?.trim()
  if (apiText) {
    const hardcoded = MODEL_META_MAP[modelName]
    return {
      zh: apiText,
      en: apiText,
      tags: hardcoded?.tags ?? (isDomesticModel(modelName) ? ['国模'] : ['直连']),
    }
  }
  if (MODEL_META_MAP[modelName]) return MODEL_META_MAP[modelName]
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

export function PricingPage({
  lang,
  onNavigate,
}: {
  lang: Lang
  onNavigate?: (path: string) => void
}) {
  const [models, setModels] = useState<PricingItem[]>([])
  const [healthMap, setHealthMap] = useState<Record<string, ModelHealthItem>>({})
  const [groupRatioMap, setGroupRatioMap] = useState<Record<string, number>>({})
  const [baseGroupRatioMap, setBaseGroupRatioMap] = useState<Record<string, number>>({})
  const [usableGroupMap, setUsableGroupMap] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('ALL')
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')
  const [copiedModel, setCopiedModel] = useState<string | null>(null)
  // Per-card group override, used only when the global filter is ALL:
  // clicking a group chip on a card switches that card's prices to that group.
  const [cardGroup, setCardGroup] = useState<Record<string, string>>({})

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      try {
        const [res, healthList] = await Promise.all([fetchPricing(), fetchModelHealth()])
        const list = res?.data ?? []
        setModels(Array.isArray(list) ? list : [])
        setGroupRatioMap((res?.group_ratio ?? {}) as Record<string, number>)
        setBaseGroupRatioMap((res?.base_group_ratio ?? {}) as Record<string, number>)
        setUsableGroupMap((res?.usable_group ?? {}) as Record<string, string>)
        const hMap: Record<string, ModelHealthItem> = {}
        healthList.forEach((h) => {
          hMap[h.model_name] = h
        })
        setHealthMap(hMap)
      } finally {
        setLoading(false)
      }
    }
    void run()
  }, [])

  const groups = useMemo(() => {
    const set = new Set<string>()
    models.forEach((m) => (m.enable_groups || []).forEach((g) => set.add(g)))
    return ['ALL', ...Array.from(set)]
  }, [models])

  const activeGroupRatio = useMemo(() => {
    if (selectedGroup === 'ALL') return null
    return groupRatioMap[selectedGroup] ?? 1
  }, [selectedGroup, groupRatioMap])

  const hasGroupDiscount = (g: string): boolean => {
    const eff = groupRatioMap[g]
    const base = baseGroupRatioMap[g]
    return eff !== undefined && base !== undefined && base > eff
  }

  const getEffectiveGroupForModel = (m: PricingItem): { group: string; ratio: number } => {
    if (activeGroupRatio !== null) {
      return { group: selectedGroup, ratio: activeGroupRatio }
    }
    const enabled = m.enable_groups || []
    if (enabled.length === 0) {
      return { group: 'default', ratio: groupRatioMap.default ?? 1 }
    }
    let bestGroup = enabled[0]
    let bestRatio = groupRatioMap[bestGroup] ?? 1
    for (let i = 1; i < enabled.length; i++) {
      const g = enabled[i]
      const r = groupRatioMap[g] ?? 1
      if (r > bestRatio) {
        bestGroup = g
        bestRatio = r
      }
    }
    return { group: bestGroup, ratio: bestRatio }
  }

  // Cards view only: in ALL mode, a per-card chip click overrides the
  // default (lowest-ratio) group for that card alone. In a specific-group
  // view, or when no chip was clicked, this is identical to
  // getEffectiveGroupForModel. A stale override (group no longer enabled
  // for the model) is ignored.
  const getCardGroupForModel = (m: PricingItem): { group: string; ratio: number } => {
    if (selectedGroup === 'ALL') {
      const override = cardGroup[m.model_name]
      const enabled = m.enable_groups || []
      if (override && enabled.includes(override)) {
        return { group: override, ratio: groupRatioMap[override] ?? 1 }
      }
    }
    return getEffectiveGroupForModel(m)
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return models
      .filter((m) => {
        const matchQ = !q || m.model_name.toLowerCase().includes(q)
        const matchG =
          selectedGroup === 'ALL' || (m.enable_groups || []).includes(selectedGroup)
        return matchQ && matchG
      })
      .sort((a, b) => a.model_name.localeCompare(b.model_name))
  }, [models, query, selectedGroup])

  const handleCopyModel = (name: string) => {
    void navigator.clipboard?.writeText(name)
    setCopiedModel(name)
    window.setTimeout(() => setCopiedModel(null), 1500)
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 03 · MODEL_CATALOG'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {tr(lang, 'pricingTitle')}
          </h1>
          <p className='mt-1.5 text-xs text-[var(--ef-ink-2)]'>
            {activeGroupRatio !== null
              ? pick(
                  lang,
                  `计费参考：外模 1 元 = $1.00 美元额度；国模 1 元 = 1.00 元额度。当前按分组「${selectedGroup}」倍率 ×${activeGroupRatio} 实时折算。`,
                  `Billing reference: Overseas ¥1 = $1.00 USD; Domestic ¥1 = ¥1.00 CNY. Rates reflect group "${selectedGroup}" multiplier ×${activeGroupRatio}.`
                )
              : pick(
                  lang,
                  '计费参考：外模 1 元 = $1.00 美元额度；国模 1 元 = 1.00 元额度。全部视图按可用分组最低倍率折算，延迟与可用率取自近 7 天真实调用日志。',
                  'Billing reference: Overseas ¥1 = $1.00 USD; Domestic ¥1 = ¥1.00 CNY. ALL view uses each model’s lowest group multiplier; latency & uptime come from real 7-day logs.'
                )}
          </p>
        </div>
        <div className='flex items-center gap-2'>
          <button
            type='button'
            onClick={() => onNavigate?.('/quality')}
            className='inline-flex items-center gap-1.5 border border-[var(--ef-rule)] bg-[var(--ef-panel)] px-3 py-2 text-xs font-bold text-[var(--ef-ink-2)] hover:border-[var(--ef-ink)] hover:text-[var(--ef-ink)]'
          >
            <ShieldCheck className='size-3.5 text-[var(--ef-green)]' />
            <span>{pick(lang, '质量报告', 'Quality Report')}</span>
          </button>
          <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel)]'>
            <button
              type='button'
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold ${
                viewMode === 'cards'
                  ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              }`}
            >
              <LayoutGrid className='size-3.5' />
              <span>{pick(lang, '卡片', 'Cards')}</span>
            </button>
            <button
              type='button'
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 border-l border-[var(--ef-rule)] px-3 py-2 text-xs font-bold ${
                viewMode === 'table'
                  ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              }`}
            >
              <List className='size-3.5' />
              <span>{pick(lang, '表格', 'Table')}</span>
            </button>
          </div>
          <div className='ef-cut-sm border border-[var(--ef-rule)] bg-[var(--ef-panel)] px-4 py-2'>
            <span className='ef-eyebrow mr-2'>ACTIVE_MODELS</span>
            <span className='ef-mono text-lg font-extrabold'>{filtered.length}</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className='flex flex-wrap items-center gap-3'>
        <div className='relative min-w-[240px] flex-1'>
          <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ef-ink-2)]' />
          <input
            type='text'
            className='ef-input ef-mono pl-9'
            placeholder={tr(lang, 'searchModelPh')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className='flex flex-wrap gap-1.5'>
          {groups.map((g) => {
            const ratio = g === 'ALL' ? null : groupRatioMap[g]
            const baseRatio = g === 'ALL' ? null : baseGroupRatioMap[g]
            const discounted = g !== 'ALL' && hasGroupDiscount(g)
            const desc = g === 'ALL' ? '' : usableGroupMap[g]
            return (
              <button
                key={g}
                type='button'
                title={desc || undefined}
                onClick={() => setSelectedGroup(g)}
                className={`ef-mono ef-cut-sm inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase ${
                  selectedGroup === g
                    ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {g !== 'ALL' && <ProviderIcon hints={[g, desc]} size={14} />}
                <span className='inline-flex items-center gap-1'>
                  <span>{g}</span>
                  {discounted && baseRatio !== null && baseRatio !== undefined ? (
                    <>
                      <span className='line-through opacity-55'>×{baseRatio}</span>
                      <span
                        className={
                          selectedGroup === g ? 'font-extrabold' : 'font-extrabold text-[var(--ef-green)]'
                        }
                      >
                        ×{ratio}
                      </span>
                    </>
                  ) : ratio !== null && ratio !== undefined && ratio !== 1 ? (
                    <span>×{ratio}</span>
                  ) : null}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {loading ? (
        <div className='ef-panel ef-mono p-12 text-center text-xs text-[var(--ef-ink-2)]'>
          LOADING_CATALOG...
        </div>
      ) : filtered.length === 0 ? (
        <div className='ef-panel ef-hatch ef-mono p-12 text-center text-xs text-[var(--ef-ink-2)]'>
          {pick(
            lang,
            '当前站点尚未启用渠道模型，或没有匹配的模型。',
            'No enabled channel models match your filter.'
          )}
        </div>
      ) : viewMode === 'cards' ? (
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'>
          {filtered.map((m) => {
            const { group: rowGroup, ratio: rowRatio } = getCardGroupForModel(m)
            const baseRowRatio = baseGroupRatioMap[rowGroup] ?? rowRatio
            const isRowDiscounted = baseRowRatio > rowRatio
            const cur = isDomesticModel(m.model_name) ? '¥' : '$'
            const isPerCall = m.quota_type === 1
            const inPerM = m.model_ratio * 2 * rowRatio
            const baseInPerM = m.model_ratio * 2 * baseRowRatio
            const outPerM = inPerM * (m.completion_ratio || 1)
            const baseOutPerM = baseInPerM * (m.completion_ratio || 1)
            const cacheReadRatio =
              typeof m.cache_ratio === 'number' ? m.cache_ratio : null
            const cacheReadPerM =
              cacheReadRatio !== null ? inPerM * cacheReadRatio : null
            const callPrice = m.model_price * rowRatio
            const meta = getModelMeta(m.model_name, m.description)
            const health = healthMap[m.model_name]
            const hasHealth = Boolean(health && health.total > 0)
            const degradedNote = health?.group_degraded?.[rowGroup]
            const isDegraded = Boolean(degradedNote)
            const healthy = hasHealth ? health!.availability_pct >= 90 : true
            const rawBars = health?.recent ?? []
            const bars = (() => {
              if (!isDegraded) return rawBars
              if (rawBars.length === 0) return [2]
              const copy = [...rawBars]
              for (let i = copy.length - 1; i >= 0; i--) {
                if (copy[i] === 1) {
                  copy[i] = 2
                  break
                }
              }
              return copy
            })()

            return (
              <div
                key={m.model_name}
                className='ef-panel ef-corner-box relative flex flex-col justify-between gap-4 overflow-hidden p-5 transition-colors hover:border-[var(--ef-ink)]'
              >
                {/* Giant subtle vendor watermark behind card */}
                <div
                  aria-hidden='true'
                  className='pointer-events-none absolute -right-5 -bottom-5 select-none opacity-[0.07] dark:opacity-[0.09]'
                >
                  <ProviderIcon hints={[m.model_name]} size={136} />
                </div>

                {/* Card Header */}
                <div className='relative z-10 flex items-start justify-between gap-3'>
                  <div className='flex min-w-0 items-center gap-2.5'>
                    <ProviderIcon hints={[m.model_name]} size={22} />
                    <div className='min-w-0'>
                      <div className='flex items-center gap-1.5'>
                        <h3 className='ef-mono truncate text-base font-extrabold'>
                          {m.model_name}
                        </h3>
                        <button
                          type='button'
                          title={pick(lang, '复制模型名', 'Copy model ID')}
                          onClick={() => handleCopyModel(m.model_name)}
                          className='shrink-0 p-1 text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                        >
                          {copiedModel === m.model_name ? (
                            <Check className='size-3.5 text-[var(--ef-green)]' />
                          ) : (
                            <Copy className='size-3.5' />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                  <span
                    title={isDegraded ? degradedNote : undefined}
                    className={`ef-mono shrink-0 px-2 py-0.5 text-[10px] font-bold ${
                      isDegraded
                        ? 'bg-[var(--ef-signal)]/20 text-[var(--ef-signal)]'
                        : !hasHealth
                          ? 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                          : healthy
                            ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                            : 'bg-[var(--ef-red)]/15 text-[var(--ef-red)]'
                    }`}
                  >
                    {isDegraded
                      ? pick(lang, '降智', 'DEGRADED')
                      : !hasHealth
                        ? pick(lang, '待采样', 'IDLE')
                        : healthy
                          ? pick(lang, '正常', 'ONLINE')
                          : pick(lang, '异常', 'ISSUE')}
                  </span>
                </div>

                {/* Description & tags */}
                <div className='relative z-10 space-y-2'>
                  <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
                    {lang === 'zh' ? meta.zh : meta.en}
                  </p>
                  <div className='flex flex-wrap gap-1.5'>
                    {meta.tags.map((tag) => (
                      <span
                        key={tag}
                        className='ef-mono border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/70 px-1.5 py-0.5 text-[10px] text-[var(--ef-ink-2)]'
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Real Latency & Availability strip */}
                <div className='relative z-10 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3'>
                  <div className='flex items-center justify-between gap-2 text-xs'>
                    <div className='flex items-center gap-3'>
                      <div>
                        <span className='ef-eyebrow mr-1.5 text-[10px]'>
                          {pick(lang, '延迟', 'LAT')}
                        </span>
                        <span className='ef-mono font-bold'>
                          {hasHealth && health!.avg_latency_ms > 0
                            ? `${(health!.avg_latency_ms / 1000).toFixed(1)}s`
                            : '—'}
                        </span>
                      </div>
                      <div>
                        <span className='ef-eyebrow mr-1.5 text-[10px]'>
                          {pick(lang, '可用率', 'UP')}
                        </span>
                        <span
                          className={`ef-mono font-bold ${
                            !hasHealth
                              ? 'text-[var(--ef-ink-2)]'
                              : isDegraded
                                ? 'text-[var(--ef-signal)]'
                                : healthy
                                  ? 'text-[var(--ef-green)]'
                                  : 'text-[var(--ef-red)]'
                          }`}
                        >
                          {hasHealth ? `${health!.availability_pct.toFixed(1)}%` : '—'}
                        </span>
                      </div>
                    </div>
                    {hasHealth && (
                      <span className='ef-mono text-[10px] text-[var(--ef-ink-2)]'>
                        {pick(lang, `近 ${health!.total} 次`, `${health!.total} reqs`)}
                      </span>
                    )}
                  </div>
                  <div className='mt-2 flex h-2.5 items-center gap-[2px]'>
                    {bars.length === 0 ? (
                      <div className='h-full w-full bg-[var(--ef-chip)]/70' />
                    ) : (
                      bars.map((st, i) => (
                        <span
                          key={i}
                          title={
                            st === 1
                              ? pick(lang, '成功', 'OK')
                              : st === 2
                                ? pick(lang, degradedNote ? `成功但降智（${degradedNote}）` : '成功但降智', 'Degraded')
                                : pick(lang, '失败', 'Failed')
                          }
                          className={`h-full flex-1 ${
                            st === 1
                              ? 'bg-[var(--ef-green)]'
                              : st === 2
                                ? 'bg-[var(--ef-signal)]'
                                : 'bg-[var(--ef-red)]'
                          }`}
                        />
                      ))
                    )}
                  </div>
                  {isDegraded && degradedNote && (
                    <div className='ef-mono mt-1.5 text-[10px] font-bold text-[var(--ef-signal)]'>
                      {pick(lang, `指纹告警：${degradedNote}`, `Probe: ${degradedNote}`)}
                    </div>
                  )}
                </div>

                {/* Price Strip */}
                <div className='relative z-10 grid grid-cols-3 gap-2 border-t border-[var(--ef-rule)] pt-3'>
                  {isPerCall ? (
                    <div className='col-span-3'>
                      <div className='ef-eyebrow text-[10px]'>
                        {pick(lang, '按次计费', 'PER CALL')}
                      </div>
                      <div className='ef-mono mt-0.5 text-sm font-extrabold text-[var(--ef-green)]'>
                        {cur}{callPrice.toFixed(4)} / {pick(lang, '次', 'call')}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className='ef-eyebrow text-[10px]'>
                          {pick(lang, '输入', 'INPUT')}
                        </div>
                        <div className='ef-mono mt-0.5 flex flex-wrap items-baseline gap-1 text-xs font-extrabold'>
                          {isRowDiscounted && (
                            <span className='text-[10px] font-normal text-[var(--ef-ink-2)] line-through opacity-70'>
                              {formatPerMillion(baseInPerM, cur)}
                            </span>
                          )}
                          <span className={isRowDiscounted ? 'text-[var(--ef-green)]' : undefined}>
                            {formatPerMillion(inPerM, cur)}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className='ef-eyebrow text-[10px]'>
                          {pick(lang, '输出', 'OUTPUT')}
                        </div>
                        <div className='ef-mono mt-0.5 flex flex-wrap items-baseline gap-1 text-xs font-extrabold'>
                          {isRowDiscounted && (
                            <span className='text-[10px] font-normal text-[var(--ef-ink-2)] line-through opacity-70'>
                              {formatPerMillion(baseOutPerM, cur)}
                            </span>
                          )}
                          <span className={isRowDiscounted ? 'text-[var(--ef-green)]' : undefined}>
                            {formatPerMillion(outPerM, cur)}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className='ef-eyebrow text-[10px]'>
                          {pick(lang, '缓存读取', 'CACHED')}
                        </div>
                        <div className='ef-mono mt-0.5 text-xs font-extrabold text-[var(--ef-green)]'>
                          {cacheReadPerM !== null ? formatPerMillion(cacheReadPerM, cur) : '—'}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Group Chips — clickable in ALL view: switches this card's prices to that group */}
                <div className='relative z-10 flex flex-wrap gap-1.5'>
                  {(m.enable_groups || []).map((g) => {
                    const r = groupRatioMap[g]
                    const baseR = baseGroupRatioMap[g]
                    const discounted = hasGroupDiscount(g)
                    const isActive = selectedGroup === 'ALL' && rowGroup === g
                    let chipClass =
                      'ef-mono inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[var(--ef-chip)]'
                    if (isActive) {
                      chipClass =
                        'ef-mono inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    } else if (discounted) {
                      chipClass =
                        'ef-mono inline-flex items-center gap-1 px-2 py-0.5 text-[11px] border border-[var(--ef-green)]/40 bg-[var(--ef-green)]/10'
                    }
                    const chipInner = (
                      <>
                        <ProviderIcon hints={[g, usableGroupMap[g]]} size={12} />
                        <span>{g}</span>
                        {discounted && baseR !== undefined && r !== undefined ? (
                          <>
                            <span className='line-through opacity-55'>×{baseR}</span>
                            <span className={isActive ? 'font-bold' : 'font-bold text-[var(--ef-green)]'}>
                              ×{r}
                            </span>
                          </>
                        ) : r !== undefined ? (
                          <span className={isActive ? 'font-bold' : 'font-bold text-[var(--ef-signal)]'}>
                            ×{r}
                          </span>
                        ) : null}
                      </>
                    )
                    if (selectedGroup !== 'ALL') {
                      return (
                        <span key={g} className={chipClass}>
                          {chipInner}
                        </span>
                      )
                    }
                    return (
                      <button
                        key={g}
                        type='button'
                        title={pick(lang, `按「${g}」分组计价`, `Price by group "${g}"`)}
                        onClick={() =>
                          setCardGroup((prev) => ({ ...prev, [m.model_name]: g }))
                        }
                        className={chipClass}
                      >
                        {chipInner}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* Table View */
        <div className='ef-panel overflow-x-auto'>
          <table className='w-full text-left text-xs'>
            <thead>
              <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                <th className='ef-eyebrow px-4 py-3'>{pick(lang, '模型名称', 'Model')}</th>
                <th className='ef-eyebrow px-3 py-3'>{pick(lang, '计费模式', 'Billing')}</th>
                <th className='ef-eyebrow px-3 py-3'>{pick(lang, '输入单价', 'Input')}</th>
                <th className='ef-eyebrow px-3 py-3'>{pick(lang, '输出单价', 'Output')}</th>
                <th className='ef-eyebrow px-3 py-3'>{pick(lang, '缓存读取', 'Cache Read')}</th>
                <th className='ef-eyebrow px-3 py-3'>{pick(lang, '缓存写入', 'Cache Write')}</th>
                <th className='ef-eyebrow px-3 py-3'>{pick(lang, '可用分组', 'Groups')}</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-[var(--ef-rule)]'>
              {filtered.map((m) => {
                const { group: rowGroup, ratio: rowRatio } = getEffectiveGroupForModel(m)
                const baseRowRatio = baseGroupRatioMap[rowGroup] ?? rowRatio
                const isRowDiscounted = baseRowRatio > rowRatio
                const cur = isDomesticModel(m.model_name) ? '¥' : '$'
                const isPerCall = m.quota_type === 1
                const inUsdPerM = m.model_ratio * 2 * rowRatio
                const baseInUsdPerM = m.model_ratio * 2 * baseRowRatio
                const outUsdPerM = inUsdPerM * (m.completion_ratio || 1)
                const baseOutUsdPerM = baseInUsdPerM * (m.completion_ratio || 1)
                const cacheReadRatio =
                  typeof m.cache_ratio === 'number' ? m.cache_ratio : null
                const cacheWriteRatio =
                  typeof m.create_cache_ratio === 'number' ? m.create_cache_ratio : null
                const cacheReadUsdPerM =
                  cacheReadRatio !== null ? inUsdPerM * cacheReadRatio : null
                const cacheWriteUsdPerM =
                  cacheWriteRatio !== null ? inUsdPerM * cacheWriteRatio : null
                const callUsd = m.model_price * rowRatio

                return (
                  <tr key={m.model_name} className='hover:bg-[var(--ef-panel-muted)]/60'>
                    <td className='ef-mono px-4 py-3 text-sm font-bold'>
                      <div className='inline-flex items-center gap-2'>
                        <ProviderIcon hints={[m.model_name]} size={16} />
                        <span>{m.model_name}</span>
                      </div>
                    </td>
                    <td className='ef-mono px-3 py-3'>
                      {isPerCall
                        ? pick(lang, '按次计费', 'Per-call')
                        : pick(lang, '按量计费', 'Token-based')}
                    </td>
                    <td className='ef-mono px-3 py-3'>
                      {isPerCall ? (
                        <span className='font-bold text-[var(--ef-green)]'>
                          {cur}{callUsd.toFixed(4)} / {pick(lang, '次', 'call')}
                        </span>
                      ) : (
                        <div className='flex flex-wrap items-baseline gap-1.5 font-bold'>
                          {isRowDiscounted && (
                            <span className='text-[11px] font-normal text-[var(--ef-ink-2)] line-through opacity-70'>
                              {formatPerMillion(baseInUsdPerM, cur)}
                            </span>
                          )}
                          <span className={isRowDiscounted ? 'text-[var(--ef-green)]' : undefined}>
                            {formatPerMillion(inUsdPerM, cur)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className='ef-mono px-3 py-3'>
                      {isPerCall ? (
                        <span className='text-[var(--ef-ink-2)]'>—</span>
                      ) : (
                        <div className='flex flex-wrap items-baseline gap-1.5 font-bold'>
                          {isRowDiscounted && (
                            <span className='text-[11px] font-normal text-[var(--ef-ink-2)] line-through opacity-70'>
                              {formatPerMillion(baseOutUsdPerM, cur)}
                            </span>
                          )}
                          <span className={isRowDiscounted ? 'text-[var(--ef-green)]' : undefined}>
                            {formatPerMillion(outUsdPerM, cur)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className='ef-mono px-3 py-3'>
                      {isPerCall || cacheReadUsdPerM === null ? (
                        <span className='text-[var(--ef-ink-2)]'>—</span>
                      ) : (
                        <div className='font-bold text-[var(--ef-green)]'>
                          {formatPerMillion(cacheReadUsdPerM, cur)}
                        </div>
                      )}
                    </td>
                    <td className='ef-mono px-3 py-3'>
                      {isPerCall || cacheWriteUsdPerM === null ? (
                        <span className='text-[var(--ef-ink-2)]'>—</span>
                      ) : (
                        <div className='font-bold text-[var(--ef-blue)]'>
                          {formatPerMillion(cacheWriteUsdPerM, cur)}
                        </div>
                      )}
                    </td>
                    <td className='px-3 py-3'>
                      <div className='flex flex-wrap gap-1'>
                        {(m.enable_groups || []).map((g) => {
                          const r = groupRatioMap[g]
                          const baseR = baseGroupRatioMap[g]
                          const discounted = hasGroupDiscount(g)
                          return (
                            <span
                              key={g}
                              className={`ef-mono inline-flex items-center gap-1 px-2 py-0.5 text-[11px] ${
                                discounted
                                  ? 'border border-[var(--ef-green)]/40 bg-[var(--ef-green)]/10'
                                  : 'bg-[var(--ef-chip)]'
                              }`}
                            >
                              <ProviderIcon hints={[g, usableGroupMap[g]]} size={12} />
                              <span>{g}</span>
                              {discounted && baseR !== undefined && r !== undefined ? (
                                <>
                                  <span className='line-through opacity-55'>×{baseR}</span>
                                  <span className='font-bold text-[var(--ef-green)]'>×{r}</span>
                                </>
                              ) : r !== undefined ? (
                                <span className='font-bold text-[var(--ef-signal)]'>×{r}</span>
                              ) : null}
                            </span>
                          )
                        })}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
