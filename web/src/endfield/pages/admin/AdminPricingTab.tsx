import { Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'

import {
  fetchModelPricingConfig,
  fetchOptions,
  fetchPricing,
  resetModelRatios,
  updateOption,
  type PricingItem,
} from '../../api'
import { ConfirmModal } from '../../ConfirmModal'
import { pick, type Lang } from '../../i18n'

interface AdminPricingTabProps {
  lang: Lang
  onNotify: (msg: string) => void
  onRefreshStatus?: () => Promise<void>
}

interface ModelRow {
  name: string
  inputRatio: string
  completionRatio: string
  effectiveCompRatio: number
  cacheRatio: string
  effectiveCacheRatio: number | null
  createCacheRatio: string
  effectiveCreateCacheRatio: number | null
  fixedPrice: string
}

interface GroupRow {
  name: string
  ratio: string
  desc: string
}

function safeParseRecord<T>(raw: string | undefined): Record<string, T> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {}
  } catch {
    return {}
  }
}

export function AdminPricingTab({
  lang,
  onNotify,
  onRefreshStatus,
}: AdminPricingTabProps) {
  const [loading, setLoading] = useState(true)
  const [savingModels, setSavingModels] = useState(false)
  const [savingGroups, setSavingGroups] = useState(false)
  const [rows, setRows] = useState<ModelRow[]>([])
  const [groups, setGroups] = useState<GroupRow[]>([])
  const [existingOptionKeys, setExistingOptionKeys] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)

  // Add model state
  const [newModelName, setNewModelName] = useState('')
  const [newInputRatio, setNewInputRatio] = useState('1')
  const [newCompRatio, setNewCompRatio] = useState('2')
  const [newFixedPrice, setNewFixedPrice] = useState('')

  // Add group state
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupRatio, setNewGroupRatio] = useState('1')
  const [newGroupDesc, setNewGroupDesc] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const [optRes, pricingRes, snapshotEntries] = await Promise.all([
        fetchOptions(),
        fetchPricing(),
        fetchModelPricingConfig(),
      ])
      const opts = Array.isArray(optRes?.data)
        ? (optRes.data as Array<{ key: string; value: string }>)
        : []
      const optMap = new Map(opts.map((o) => [o.key, o.value]))
      setExistingOptionKeys(new Set(opts.map((o) => o.key)))

      const modelRatioMap = safeParseRecord<number>(optMap.get('ModelRatio'))
      const compRatioMap = safeParseRecord<number>(optMap.get('CompletionRatio'))
      const cacheRatioMap = safeParseRecord<number>(optMap.get('CacheRatio'))
      const createCacheRatioMap = safeParseRecord<number>(optMap.get('CreateCacheRatio'))
      const modelPriceMap = safeParseRecord<number>(optMap.get('ModelPrice'))
      const groupRatioMap = safeParseRecord<number>(optMap.get('GroupRatio'))
      const usableGroupsMap = safeParseRecord<string>(optMap.get('UserUsableGroups'))

      const pricingItems: PricingItem[] = Array.isArray(pricingRes?.data)
        ? (pricingRes.data as PricingItem[])
        : []

      const effectiveLookup = new Map(
        snapshotEntries.map((e) => [e.model_name, e.effective || {}])
      )

      const nameSet = new Set<string>([
        ...Object.keys(modelRatioMap),
        ...Object.keys(compRatioMap),
        ...Object.keys(cacheRatioMap),
        ...Object.keys(createCacheRatioMap),
        ...Object.keys(modelPriceMap),
        ...pricingItems.map((p) => p.model_name),
        ...snapshotEntries.map((e) => e.model_name),
      ])

      const pricingLookup = new Map(pricingItems.map((p) => [p.model_name, p]))
      const modelRows: ModelRow[] = Array.from(nameSet)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => {
          const fallback = pricingLookup.get(name)
          const eff = effectiveLookup.get(name) || {}
          const effIn = typeof eff.ModelRatio === 'number' ? eff.ModelRatio : undefined
          const effComp =
            typeof eff.CompletionRatio === 'number'
              ? eff.CompletionRatio
              : fallback?.completion_ratio || 1
          const effCache =
            typeof eff.CacheRatio === 'number'
              ? eff.CacheRatio
              : typeof fallback?.cache_ratio === 'number'
                ? fallback.cache_ratio
                : null
          const effCreateCache =
            typeof eff.CreateCacheRatio === 'number'
              ? eff.CreateCacheRatio
              : typeof fallback?.create_cache_ratio === 'number'
                ? fallback.create_cache_ratio
                : null
          const effPrice =
            typeof eff.ModelPrice === 'number' ? eff.ModelPrice : undefined
          const inR =
            modelRatioMap[name] !== undefined
              ? String(modelRatioMap[name])
              : effIn !== undefined
                ? String(effIn)
                : fallback
                  ? String(fallback.model_ratio)
                  : ''
          const compR =
            compRatioMap[name] !== undefined ? String(compRatioMap[name]) : ''
          const cacheR =
            cacheRatioMap[name] !== undefined ? String(cacheRatioMap[name]) : ''
          const createCacheR =
            createCacheRatioMap[name] !== undefined
              ? String(createCacheRatioMap[name])
              : ''
          const fixP =
            modelPriceMap[name] !== undefined
              ? String(modelPriceMap[name])
              : effPrice !== undefined && effPrice > 0
                ? String(effPrice)
                : fallback && fallback.quota_type === 1 && fallback.model_price > 0
                  ? String(fallback.model_price)
                  : ''
          return {
            name,
            inputRatio: inR,
            completionRatio: compR,
            effectiveCompRatio: effComp,
            cacheRatio: cacheR,
            effectiveCacheRatio: effCache,
            createCacheRatio: createCacheR,
            effectiveCreateCacheRatio: effCreateCache,
            fixedPrice: fixP,
          }
        })
      setRows(modelRows)

      const groupNames = Array.from(
        new Set(['default', ...Object.keys(groupRatioMap), ...Object.keys(usableGroupsMap)])
      )
      setGroups(
        groupNames.map((g) => ({
          name: g,
          ratio: String(groupRatioMap[g] ?? 1),
          desc: usableGroupsMap[g] ?? '',
        }))
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => r.name.toLowerCase().includes(q))
  }, [rows, search])

  const updateRow = (name: string, patch: Partial<ModelRow>) => {
    setRows((prev) => prev.map((r) => (r.name === name ? { ...r, ...patch } : r)))
  }

  const removeRow = (name: string) => {
    setRows((prev) => prev.filter((r) => r.name !== name))
  }

  const handleAddModel = (e: FormEvent) => {
    e.preventDefault()
    const clean = newModelName.trim()
    if (!clean) return
    if (rows.some((r) => r.name === clean)) {
      onNotify(pick(lang, `模型 ${clean} 已存在`, `Model ${clean} already exists`))
      return
    }
    setRows((prev) => [
      {
        name: clean,
        inputRatio: newInputRatio.trim(),
        completionRatio: newCompRatio.trim(),
        effectiveCompRatio: Number(newCompRatio.trim()) || 1,
        cacheRatio: '',
        effectiveCacheRatio: null,
        createCacheRatio: '',
        effectiveCreateCacheRatio: null,
        fixedPrice: newFixedPrice.trim(),
      },
      ...prev,
    ])
    setNewModelName('')
    setNewFixedPrice('')
  }

  const handleSaveModels = async () => {
    setSavingModels(true)
    try {
      const modelRatioObj: Record<string, number> = {}
      const compRatioObj: Record<string, number> = {}
      const cacheRatioObj: Record<string, number> = {}
      const createCacheRatioObj: Record<string, number> = {}
      const modelPriceObj: Record<string, number> = {}

      for (const r of rows) {
        const inNum = Number(r.inputRatio)
        if (r.inputRatio.trim() !== '' && Number.isFinite(inNum) && inNum >= 0) {
          modelRatioObj[r.name] = inNum
        }
        const compNum = Number(r.completionRatio)
        if (r.completionRatio.trim() !== '' && Number.isFinite(compNum) && compNum > 0) {
          compRatioObj[r.name] = compNum
        }
        const cacheNum = Number(r.cacheRatio)
        if (r.cacheRatio.trim() !== '' && Number.isFinite(cacheNum) && cacheNum >= 0) {
          cacheRatioObj[r.name] = cacheNum
        }
        const createCacheNum = Number(r.createCacheRatio)
        if (
          r.createCacheRatio.trim() !== '' &&
          Number.isFinite(createCacheNum) &&
          createCacheNum >= 0
        ) {
          createCacheRatioObj[r.name] = createCacheNum
        }
        const fixNum = Number(r.fixedPrice)
        if (r.fixedPrice.trim() !== '' && Number.isFinite(fixNum) && fixNum > 0) {
          modelPriceObj[r.name] = fixNum
        }
      }

      const updates: Array<Promise<{ success?: boolean; message?: string }>> = [
        updateOption('ModelRatio', JSON.stringify(modelRatioObj)),
        updateOption('CompletionRatio', JSON.stringify(compRatioObj)),
        updateOption('ModelPrice', JSON.stringify(modelPriceObj)),
      ]
      if (Object.keys(cacheRatioObj).length > 0 || existingOptionKeys.has('CacheRatio')) {
        updates.push(updateOption('CacheRatio', JSON.stringify(cacheRatioObj)))
      }
      if (
        Object.keys(createCacheRatioObj).length > 0 ||
        existingOptionKeys.has('CreateCacheRatio')
      ) {
        updates.push(updateOption('CreateCacheRatio', JSON.stringify(createCacheRatioObj)))
      }

      const results = await Promise.all(updates)
      const failed = results.find((r) => !r?.success)
      if (!failed) {
        onNotify(
          pick(
            lang,
            `已保存 ${Object.keys(modelRatioObj).length} 个模型的倍率、缓存与定价配置`,
            `Saved pricing ratios for ${Object.keys(modelRatioObj).length} models`
          )
        )
        await onRefreshStatus?.()
      } else {
        onNotify(failed?.message || pick(lang, '保存失败', 'Save failed'))
      }
    } finally {
      setSavingModels(false)
    }
  }

  const handleAddGroup = (e: FormEvent) => {
    e.preventDefault()
    const clean = newGroupName.trim()
    if (!clean) return
    if (groups.some((g) => g.name === clean)) {
      onNotify(pick(lang, `分组 ${clean} 已存在`, `Group ${clean} already exists`))
      return
    }
    setGroups((prev) => [
      ...prev,
      { name: clean, ratio: newGroupRatio.trim() || '1', desc: newGroupDesc.trim() },
    ])
    setNewGroupName('')
    setNewGroupRatio('1')
    setNewGroupDesc('')
  }

  const handleSaveGroups = async () => {
    setSavingGroups(true)
    try {
      const ratioObj: Record<string, number> = {}
      const descObj: Record<string, string> = {}
      for (const g of groups) {
        const val = Number(g.ratio)
        if (Number.isFinite(val) && val >= 0) {
          ratioObj[g.name] = val
        }
        if (g.desc.trim()) {
          descObj[g.name] = g.desc.trim()
        }
      }
      const [r1, r2] = await Promise.all([
        updateOption('GroupRatio', JSON.stringify(ratioObj)),
        updateOption('UserUsableGroups', JSON.stringify(descObj)),
      ])
      if (r1?.success && r2?.success) {
        onNotify(pick(lang, '分组倍率与分组说明已保存', 'Group ratios saved'))
        await onRefreshStatus?.()
      } else {
        onNotify(r1?.message || r2?.message || pick(lang, '保存失败', 'Save failed'))
      }
    } finally {
      setSavingGroups(false)
    }
  }

  const handleResetRatios = async () => {
    setConfirmReset(false)
    const res = await resetModelRatios()
    if (res?.success) {
      onNotify(pick(lang, '模型倍率已重置为系统默认值', 'Model ratios reset to defaults'))
      await load()
    } else {
      onNotify(res?.message || pick(lang, '重置失败', 'Reset failed'))
    }
  }

  if (loading) {
    return (
      <div className='ef-panel ef-mono p-8 text-center text-xs text-[var(--ef-ink-2)]'>
        LOADING_PRICING_MATRIX...
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      {/* Group Ratio Section */}
      <div className='ef-panel'>
        <div className='flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-5 py-3'>
          <div>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>
              {pick(lang, '// GROUP_RATIOS · 用户分组倍率', '// GROUP_RATIOS')}
            </div>
            <div className='mt-0.5 text-[11px] text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '实际扣费 = 模型基准价 × 分组倍率。可为外模 / 国模或 VIP 分组配置差异化倍率。',
                'Final cost = model base price × group ratio. Configure custom multipliers per group.'
              )}
            </div>
          </div>
          <button
            type='button'
            disabled={savingGroups}
            onClick={() => void handleSaveGroups()}
            className='ef-btn-signal ef-cut-sm inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase'
          >
            <Save className='size-3.5' />
            <span>{savingGroups ? 'SAVING...' : pick(lang, '保存分组倍率', 'Save Groups')}</span>
          </button>
        </div>

        <div className='divide-y divide-[var(--ef-rule)]'>
          {groups.map((g) => (
            <div
              key={g.name}
              className='grid grid-cols-1 items-center gap-3 px-5 py-3 sm:grid-cols-12'
            >
              <div className='ef-mono font-bold sm:col-span-3'>{g.name}</div>
              <div className='sm:col-span-3'>
                <input
                  type='number'
                  step='0.01'
                  min='0'
                  className='ef-input ef-mono py-1.5'
                  value={g.ratio}
                  onChange={(e) =>
                    setGroups((prev) =>
                      prev.map((x) => (x.name === g.name ? { ...x, ratio: e.target.value } : x))
                    )
                  }
                />
              </div>
              <div className='sm:col-span-5'>
                <input
                  className='ef-input py-1.5'
                  placeholder={pick(lang, '分组可见说明（留空则普通用户不可选）', 'Visible group description')}
                  value={g.desc}
                  onChange={(e) =>
                    setGroups((prev) =>
                      prev.map((x) => (x.name === g.name ? { ...x, desc: e.target.value } : x))
                    )
                  }
                />
              </div>
              <div className='text-right sm:col-span-1'>
                {g.name !== 'default' && (
                  <button
                    type='button'
                    onClick={() => setGroups((prev) => prev.filter((x) => x.name !== g.name))}
                    className='ef-btn-outline p-1.5 text-[var(--ef-red)]'
                  >
                    <Trash2 className='size-3.5' />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddGroup}
          className='flex flex-wrap items-center gap-2 border-t border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/50 px-5 py-3'
        >
          <input
            className='ef-input ef-mono w-36 py-1.5'
            placeholder={pick(lang, '新分组名 (如 domestic)', 'New group')}
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
          />
          <input
            type='number'
            step='0.01'
            min='0'
            className='ef-input ef-mono w-24 py-1.5'
            placeholder='1.0'
            value={newGroupRatio}
            onChange={(e) => setNewGroupRatio(e.target.value)}
          />
          <input
            className='ef-input w-full min-w-0 flex-1 py-1.5 sm:min-w-[200px]'
            placeholder={pick(lang, '分组说明（如 国模 1元=1元）', 'Group description')}
            value={newGroupDesc}
            onChange={(e) => setNewGroupDesc(e.target.value)}
          />
          <button type='submit' className='ef-btn-outline inline-flex items-center gap-1 px-3 py-1.5 text-xs'>
            <Plus className='size-3.5' />
            <span>{pick(lang, '添加分组', 'Add Group')}</span>
          </button>
        </form>
      </div>

      {/* Model Ratios Section */}
      <div className='ef-panel'>
        <div className='flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-5 py-3'>
          <div>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>
              {pick(lang, '// MODEL_RATIOS · 模型输入/输出倍率与固定定价', '// MODEL_RATIOS')}
            </div>
            <div className='mt-0.5 text-[11px] text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '基准换算：输入倍率 1.0 = $2.00 / 1M Tokens；输出价 = 输入价 × 输出倍率；填写固定单次价后按次扣费。',
                'Formula: Input Ratio 1.0 = $2.00 / 1M tokens; Output = Input × Completion Ratio; Fixed Price overrides token billing.'
              )}
            </div>
          </div>
          <div className='flex flex-wrap gap-2'>
            <button
              type='button'
              onClick={() => setConfirmReset(true)}
              className='ef-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[var(--ef-red)]'
            >
              <RotateCcw className='size-3.5' />
              <span>{pick(lang, '恢复默认倍率', 'Reset Defaults')}</span>
            </button>
            <button
              type='button'
              disabled={savingModels}
              onClick={() => void handleSaveModels()}
              className='ef-btn-signal ef-cut-sm inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase'
            >
              <Save className='size-3.5' />
              <span>{savingModels ? 'SAVING...' : pick(lang, '保存模型倍率', 'Save Ratios')}</span>
            </button>
          </div>
        </div>

        {/* Search + Quick Add */}
        <div className='flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ef-rule)] p-4'>
          <div className='relative w-full sm:w-72'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--ef-ink-2)]' />
            <input
              className='ef-input ef-mono pl-9'
              placeholder={pick(lang, '筛选模型名称...', 'Filter models...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <form onSubmit={handleAddModel} className='flex flex-wrap items-center gap-2'>
            <input
              className='ef-input ef-mono w-48 py-1.5'
              placeholder={pick(lang, '新增模型 ID', 'New model ID')}
              value={newModelName}
              onChange={(e) => setNewModelName(e.target.value)}
            />
            <input
              type='number'
              step='0.001'
              className='ef-input ef-mono w-24 py-1.5'
              placeholder={pick(lang, '输入倍率', 'In ratio')}
              value={newInputRatio}
              onChange={(e) => setNewInputRatio(e.target.value)}
            />
            <input
              type='number'
              step='0.01'
              className='ef-input ef-mono w-24 py-1.5'
              placeholder={pick(lang, '输出倍率', 'Out ratio')}
              value={newCompRatio}
              onChange={(e) => setNewCompRatio(e.target.value)}
            />
            <input
              type='number'
              step='0.001'
              className='ef-input ef-mono w-24 py-1.5'
              placeholder={pick(lang, '按次 ($)', 'Fixed $')}
              value={newFixedPrice}
              onChange={(e) => setNewFixedPrice(e.target.value)}
            />
            <button
              type='submit'
              className='ef-btn-outline inline-flex items-center gap-1 px-3 py-1.5 text-xs'
            >
              <Plus className='size-3.5' />
              <span>{pick(lang, '添加', 'Add')}</span>
            </button>
          </form>
        </div>

        <div className='max-h-[520px] overflow-auto'>
          <table className='w-full min-w-[640px] text-left text-xs'>
            <thead className='sticky top-0 z-10'>
              <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                <th className='ef-eyebrow px-4 py-3'>{pick(lang, '模型 ID', 'MODEL')}</th>
                <th className='ef-eyebrow px-2.5 py-3'>{pick(lang, '输入倍率', 'IN RATIO')}</th>
                <th className='ef-eyebrow px-2.5 py-3'>{pick(lang, '输出倍率', 'OUT RATIO')}</th>
                <th className='ef-eyebrow px-2.5 py-3'>{pick(lang, '缓存读倍率', 'CACHE READ')}</th>
                <th className='ef-eyebrow px-2.5 py-3'>{pick(lang, '缓存写倍率', 'CACHE WRITE')}</th>
                <th className='ef-eyebrow px-2.5 py-3'>{pick(lang, '按次 ($)', 'FIXED $')}</th>
                <th className='ef-eyebrow px-2.5 py-3'>{pick(lang, '折算单价 (/1M)', 'EST. / 1M')}</th>
                <th className='ef-eyebrow px-2.5 py-3 text-right'>{pick(lang, '移除', 'DEL')}</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-[var(--ef-rule)]'>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className='ef-mono px-4 py-8 text-center text-[var(--ef-ink-2)]'>
                    {pick(lang, '无匹配模型', 'No matching models')}
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => {
                  const inNum = Number(r.inputRatio)
                  const compNum =
                    r.completionRatio.trim() !== ''
                      ? Number(r.completionRatio) || 1
                      : r.effectiveCompRatio || 1
                  const cacheNum =
                    r.cacheRatio.trim() !== ''
                      ? Number(r.cacheRatio)
                      : r.effectiveCacheRatio
                  const createCacheNum =
                    r.createCacheRatio.trim() !== ''
                      ? Number(r.createCacheRatio)
                      : r.effectiveCreateCacheRatio
                  const fixNum = Number(r.fixedPrice)
                  const inUsd = Number.isFinite(inNum) && r.inputRatio !== '' ? inNum * 2 : null
                  const outUsd = inUsd !== null ? inUsd * compNum : null
                  const cacheReadUsd =
                    inUsd !== null && cacheNum !== null && Number.isFinite(cacheNum)
                      ? inUsd * cacheNum
                      : null
                  const cacheWriteUsd =
                    inUsd !== null && createCacheNum !== null && Number.isFinite(createCacheNum)
                      ? inUsd * createCacheNum
                      : null
                  return (
                    <tr key={r.name} className='hover:bg-[var(--ef-panel-muted)]/60'>
                      <td className='ef-mono px-4 py-2 font-semibold'>{r.name}</td>
                      <td className='px-2.5 py-2'>
                        <input
                          type='number'
                          step='0.001'
                          min='0'
                          className='ef-input ef-mono w-24 py-1'
                          value={r.inputRatio}
                          onChange={(e) => updateRow(r.name, { inputRatio: e.target.value })}
                        />
                      </td>
                      <td className='px-2.5 py-2'>
                        <input
                          type='number'
                          step='0.01'
                          min='0'
                          placeholder={`×${Number(r.effectiveCompRatio.toFixed(2))}`}
                          className='ef-input ef-mono w-20 py-1'
                          value={r.completionRatio}
                          onChange={(e) => updateRow(r.name, { completionRatio: e.target.value })}
                        />
                      </td>
                      <td className='px-2.5 py-2'>
                        <input
                          type='number'
                          step='0.01'
                          min='0'
                          placeholder={
                            r.effectiveCacheRatio !== null
                              ? `×${Number(r.effectiveCacheRatio.toFixed(3))}`
                              : '—'
                          }
                          className='ef-input ef-mono w-20 py-1'
                          value={r.cacheRatio}
                          onChange={(e) => updateRow(r.name, { cacheRatio: e.target.value })}
                        />
                      </td>
                      <td className='px-2.5 py-2'>
                        <input
                          type='number'
                          step='0.01'
                          min='0'
                          placeholder={
                            r.effectiveCreateCacheRatio !== null
                              ? `×${Number(r.effectiveCreateCacheRatio.toFixed(3))}`
                              : '—'
                          }
                          className='ef-input ef-mono w-20 py-1'
                          value={r.createCacheRatio}
                          onChange={(e) =>
                            updateRow(r.name, { createCacheRatio: e.target.value })
                          }
                        />
                      </td>
                      <td className='px-2.5 py-2'>
                        <input
                          type='number'
                          step='0.001'
                          min='0'
                          placeholder='—'
                          className='ef-input ef-mono w-20 py-1'
                          value={r.fixedPrice}
                          onChange={(e) => updateRow(r.name, { fixedPrice: e.target.value })}
                        />
                      </td>
                      <td className='ef-mono px-2.5 py-2 text-[11px] text-[var(--ef-ink-2)]'>
                        {fixNum > 0 ? (
                          `$${fixNum.toFixed(4)} / call`
                        ) : inUsd !== null && outUsd !== null ? (
                          <div>
                            <div>{`In $${inUsd.toFixed(2)} · Out $${outUsd.toFixed(2)}`}</div>
                            {(cacheReadUsd !== null || cacheWriteUsd !== null) && (
                              <div className='text-[10px]'>
                                {[
                                  cacheReadUsd !== null ? `CR $${cacheReadUsd.toFixed(2)}` : '',
                                  cacheWriteUsd !== null ? `CW $${cacheWriteUsd.toFixed(2)}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className='px-2.5 py-2 text-right'>
                        <button
                          type='button'
                          onClick={() => removeRow(r.name)}
                          className='ef-btn-outline p-1 text-[var(--ef-red)]'
                        >
                          <Trash2 className='size-3.5' />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={confirmReset}
        lang={lang}
        title={pick(lang, '确认重置模型倍率', 'Reset Model Ratios')}
        message={pick(
          lang,
          '此操作将把所有自定义 ModelRatio / CompletionRatio / ModelPrice 恢复为系统内置默认值。',
          'This will overwrite all custom model ratios and fixed prices with system defaults.'
        )}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => void handleResetRatios()}
      />
    </div>
  )
}
