import { Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { fetchPricing, type PricingItem } from '../api'
import { pick, tr, type Lang } from '../i18n'
import { ProviderIcon } from '../ProviderIcon'

const DOMESTIC_MODEL_PATTERN =
  /deepseek|qwen|glm|chatglm|kimi|moonshot|doubao|minimax|ernie|hunyuan|step-/i

function isDomesticModel(modelName: string): boolean {
  return DOMESTIC_MODEL_PATTERN.test(modelName)
}

function formatPerMillion(amount: number, currency = '$'): string {
  if (!Number.isFinite(amount) || amount <= 0) return `${currency}0.00 / 1M`
  if (amount < 0.01) return `${currency}${amount.toFixed(4)} / 1M`
  if (amount < 1) return `${currency}${amount.toFixed(3)} / 1M`
  return `${currency}${amount.toFixed(2)} / 1M`
}

export function PricingPage({ lang }: { lang: Lang }) {
  const [models, setModels] = useState<PricingItem[]>([])
  const [groupRatioMap, setGroupRatioMap] = useState<Record<string, number>>({})
  const [usableGroupMap, setUsableGroupMap] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('ALL')

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      try {
        const res = await fetchPricing()
        const list = res?.data ?? []
        setModels(Array.isArray(list) ? list : [])
        setGroupRatioMap((res?.group_ratio ?? {}) as Record<string, number>)
        setUsableGroupMap((res?.usable_group ?? {}) as Record<string, string>)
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
      if (r < bestRatio) {
        bestGroup = g
        bestRatio = r
      }
    }
    return { group: bestGroup, ratio: bestRatio }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return models.filter((m) => {
      const matchQ = !q || m.model_name.toLowerCase().includes(q)
      const matchG =
        selectedGroup === 'ALL' || (m.enable_groups || []).includes(selectedGroup)
      return matchQ && matchG
    })
  }, [models, query, selectedGroup])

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
                  `计费参考：外模 1 元 = $1.00 美元额度；国模 1 元 = 1.00 元额度。下表输入 / 输出 / 缓存单价已按当前分组「${selectedGroup}」倍率 ×${activeGroupRatio} 实时折算。`,
                  `Billing reference: Overseas ¥1 = $1.00 USD; Domestic ¥1 = ¥1.00 CNY. Rates below reflect group "${selectedGroup}" multiplier ×${activeGroupRatio}.`
                )
              : pick(
                  lang,
                  '计费参考：外模 1 元 = $1.00 美元额度；国模 1 元 = 1.00 元额度。全部视图下按每个模型可用分组中的最低倍率实时折算，切换上方分组可查看对应分组价。',
                  'Billing reference: Overseas ¥1 = $1.00 USD; Domestic ¥1 = ¥1.00 CNY. ALL view shows each model at its lowest enabled group multiplier; select a group above for exact rates.'
                )}
          </p>
        </div>
        <div className='ef-cut-sm border border-[var(--ef-rule)] bg-[var(--ef-panel)] px-4 py-2'>
          <span className='ef-eyebrow mr-2'>ACTIVE_MODELS</span>
          <span className='ef-mono text-lg font-extrabold'>{filtered.length}</span>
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
                <span>
                  {g}
                  {ratio !== null && ratio !== undefined && ratio !== 1 ? ` ×${ratio}` : ''}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Model Table */}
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
            {loading ? (
              <tr>
                <td colSpan={7} className='ef-mono px-4 py-8 text-center text-[var(--ef-ink-2)]'>
                  LOADING_CATALOG...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className='ef-hatch ef-mono px-4 py-12 text-center text-[var(--ef-ink-2)]'>
                  {pick(
                    lang,
                    '当前站点尚未启用渠道模型，或没有匹配的模型。管理员在「调度 -> 渠道矩阵」添加并启用渠道后将自动在此展示实时价格。',
                    'No enabled channel models yet. Models appear automatically once channels are added & enabled.'
                  )}
                </td>
              </tr>
            ) : (
              filtered.map((m) => {
                const { ratio: rowRatio } = getEffectiveGroupForModel(m)
                const cur = isDomesticModel(m.model_name) ? '¥' : '$'
                const isPerCall = m.quota_type === 1
                const inUsdPerM = m.model_ratio * 2 * rowRatio
                const outUsdPerM = inUsdPerM * (m.completion_ratio || 1)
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
                        <div>
                          <div className='font-bold'>{formatPerMillion(inUsdPerM, cur)}</div>
                          <div className='text-[10px] text-[var(--ef-ink-2)]'>
                            ×{Number(m.model_ratio.toFixed(4))}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className='ef-mono px-3 py-3'>
                      {isPerCall ? (
                        <span className='text-[var(--ef-ink-2)]'>—</span>
                      ) : (
                        <div>
                          <div className='font-bold'>{formatPerMillion(outUsdPerM, cur)}</div>
                          <div className='text-[10px] text-[var(--ef-ink-2)]'>
                            ×{Number((m.completion_ratio || 1).toFixed(2))}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className='ef-mono px-3 py-3'>
                      {isPerCall || cacheReadUsdPerM === null ? (
                        <span className='text-[var(--ef-ink-2)]'>—</span>
                      ) : (
                        <div>
                          <div className='font-bold text-[var(--ef-green)]'>
                            {formatPerMillion(cacheReadUsdPerM, cur)}
                          </div>
                          <div className='text-[10px] text-[var(--ef-ink-2)]'>
                            ×{Number(cacheReadRatio!.toFixed(3))}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className='ef-mono px-3 py-3'>
                      {isPerCall || cacheWriteUsdPerM === null ? (
                        <span className='text-[var(--ef-ink-2)]'>—</span>
                      ) : (
                        <div>
                          <div className='font-bold text-[var(--ef-blue)]'>
                            {formatPerMillion(cacheWriteUsdPerM, cur)}
                          </div>
                          <div className='text-[10px] text-[var(--ef-ink-2)]'>
                            ×{Number(cacheWriteRatio!.toFixed(3))}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className='px-3 py-3'>
                      <div className='flex flex-wrap gap-1'>
                        {(m.enable_groups || []).map((g) => {
                          const r = groupRatioMap[g]
                          return (
                            <span
                              key={g}
                              className='ef-mono inline-flex items-center gap-1 bg-[var(--ef-chip)] px-2 py-0.5 text-[11px]'
                            >
                              <ProviderIcon hints={[g, usableGroupMap[g]]} size={12} />
                              <span>{g}</span>
                              {r !== undefined && (
                                <span className='font-bold text-[var(--ef-signal)]'>×{r}</span>
                              )}
                            </span>
                          )
                        })}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
