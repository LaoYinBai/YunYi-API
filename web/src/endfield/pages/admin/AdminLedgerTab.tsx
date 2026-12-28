import { AlertTriangle, RefreshCw, Save } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  fetchAdminLedgerSummary,
  reconcileAdminLedger,
  updateAdminLedgerRule,
  type AdminLedgerSummaryResponse,
  type LedgerCostRule,
} from '../../api'
import { pick, type Lang } from '../../i18n'

interface AdminLedgerTabProps {
  lang: Lang
  onNotify: (msg: string) => void
}

function fmtUsd(val: number): string {
  const sign = val < 0 ? '-' : ''
  return `${sign}$${Math.abs(val).toFixed(4)}`
}

function fmtShortUsd(val: number): string {
  const sign = val < 0 ? '-' : ''
  return `${sign}$${Math.abs(val).toFixed(2)}`
}

export function AdminLedgerTab({ lang, onNotify }: AdminLedgerTabProps) {
  const [data, setData] = useState<AdminLedgerSummaryResponse | null>(null)
  const [selectedDay, setSelectedDay] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, LedgerCostRule>>({})
  const [savingKey, setSavingKey] = useState<string>('')
  const [newRule, setNewRule] = useState<{
    channel_id: string
    model_name: string
    cost_mode: 'ratio' | 'per_call'
    cost_value: string
    note: string
  }>({
    channel_id: '',
    model_name: '*',
    cost_mode: 'ratio',
    cost_value: '',
    note: '',
  })
  const [addingRule, setAddingRule] = useState(false)
  const [bucketFilter, setBucketFilter] = useState<'all' | 'long' | 'risk'>('all')

  const loadSummary = useCallback(
    async (day?: string, syncRules = false) => {
      setLoading(true)
      try {
        const res = await fetchAdminLedgerSummary(day, 14)
        if (res.success && res.data) {
          setData(res.data)
          setSelectedDay(res.data.selected_day || day || '')
          if (syncRules) {
            const nextDrafts: Record<string, LedgerCostRule> = {}
            for (const rule of res.data.rules || []) {
              nextDrafts[`${rule.channel_id}:${rule.model_name}`] = { ...rule }
            }
            setRuleDrafts(nextDrafts)
          }
        } else {
          onNotify(res.message || pick(lang, '加载账本失败', 'Failed to load ledger'))
        }
      } catch {
        onNotify(pick(lang, '加载账本失败', 'Failed to load ledger'))
      } finally {
        setLoading(false)
      }
    },
    [lang, onNotify]
  )

  useEffect(() => {
    void loadSummary(undefined, true)
  }, [loadSummary])

  const handleReconcile = async () => {
    setSyncing(true)
    try {
      const res = await reconcileAdminLedger(selectedDay || undefined)
      if (res.success && res.data) {
        setData(res.data)
        setSelectedDay(res.data.selected_day || selectedDay)
        onNotify(pick(lang, '已同步并完成上游对账', 'Synced and reconciled upstream usage'))
      } else {
        onNotify(res.message || pick(lang, '对账失败', 'Reconcile failed'))
      }
    } catch {
      onNotify(pick(lang, '对账失败', 'Reconcile failed'))
    } finally {
      setSyncing(false)
    }
  }

  const handleSaveRule = async (key: string) => {
    const draft = ruleDrafts[key]
    if (!draft) return
    setSavingKey(key)
    try {
      const res = await updateAdminLedgerRule({
        channel_id: draft.channel_id,
        model_name: draft.model_name,
        cost_mode: draft.cost_mode,
        cost_value: Number(draft.cost_value) || 0,
        note: draft.note,
      })
      if (res.success) {
        onNotify(
          pick(
            lang,
            `已热更成本规则 ch#${draft.channel_id} ${draft.model_name}`,
            `Updated cost rule ch#${draft.channel_id} ${draft.model_name}`
          )
        )
        await loadSummary(selectedDay || undefined, true)
      } else {
        onNotify(res.message || pick(lang, '保存规则失败', 'Failed to save rule'))
      }
    } catch {
      onNotify(pick(lang, '保存规则失败', 'Failed to save rule'))
    } finally {
      setSavingKey('')
    }
  }

  const handleAddRule = async () => {
    const channelId = parseInt(newRule.channel_id, 10)
    const costValue = parseFloat(newRule.cost_value)
    if (!Number.isFinite(channelId) || channelId <= 0) {
      onNotify(pick(lang, '请输入有效的渠道 ID（正整数）', 'Enter a valid positive channel ID'))
      return
    }
    if (!Number.isFinite(costValue) || costValue < 0) {
      onNotify(pick(lang, '请输入有效的成本值（>= 0）', 'Enter a valid cost value (>= 0)'))
      return
    }
    setAddingRule(true)
    try {
      const modelName = newRule.model_name.trim() || '*'
      const res = await updateAdminLedgerRule({
        channel_id: channelId,
        model_name: modelName,
        cost_mode: newRule.cost_mode,
        cost_value: costValue,
        note: newRule.note.trim(),
      })
      if (res.success) {
        onNotify(
          pick(
            lang,
            `已新增/更新规则 ch#${channelId} ${modelName}`,
            `Added/updated rule ch#${channelId} ${modelName}`
          )
        )
        setNewRule({ channel_id: '', model_name: '*', cost_mode: 'ratio', cost_value: '', note: '' })
        await loadSummary(selectedDay || undefined, true)
      } else {
        onNotify(res.message || pick(lang, '新增规则失败', 'Failed to add rule'))
      }
    } catch {
      onNotify(pick(lang, '新增规则失败', 'Failed to add rule'))
    } finally {
      setAddingRule(false)
    }
  }

  const activeDaySummary = useMemo(() => {
    if (!data?.days?.length) return null
    return data.days.find((d) => d.day === selectedDay) ?? data.days[0]
  }, [data, selectedDay])

  const chartDays = useMemo(() => {
    if (!data?.days?.length) return []
    return [...data.days].reverse()
  }, [data])

  const maxBarValue = useMemo(() => {
    let maxVal = 0.5
    for (const d of chartDays) {
      maxVal = Math.max(maxVal, d.user_revenue_usd, d.op_cost_usd ?? d.cost_eff_usd)
    }
    return maxVal
  }, [chartDays])

  const filteredModelBuckets = useMemo(() => {
    const rows = data?.model_buckets ?? []
    if (bucketFilter === 'long') {
      return rows.filter((r) => r.context_bucket === '>272k')
    }
    if (bucketFilter === 'risk') {
      return rows.filter(
        (r) => r.est_profit_usd < 0 || (r.user_revenue_usd >= 0.5 && r.margin_pct < 15)
      )
    }
    return rows
  }, [data?.model_buckets, bucketFilter])

  if (loading && !data) {
    return (
      <div className='ef-panel ef-mono px-4 py-10 text-center text-xs text-[var(--ef-ink-2)]'>
        {pick(lang, '正在读取独立账本数据库...', 'Loading ledger database...')}
      </div>
    )
  }

  if (!data?.available) {
    return (
      <div className='ef-panel px-5 py-10 text-center'>
        <div className='ef-eyebrow'>{'// LEDGER_OFFLINE'}</div>
        <p className='mt-2 text-sm text-[var(--ef-ink-2)]'>
          {pick(
            lang,
            '未检测到独立账本文件 ledger.db，请确认后台同步服务已启用。',
            'ledger.db not found. Ensure the background ledger sync service is enabled.'
          )}
        </p>
      </div>
    )
  }

  const uRev = activeDaySummary?.user_revenue_usd ?? 0
  const opCost = activeDaySummary?.op_cost_usd ?? activeDaySummary?.cost_eff_usd ?? 0
  const userCost = activeDaySummary?.user_cost_usd ?? 0
  const testCost = activeDaySummary?.test_cost_usd ?? 0
  const ownerCost = activeDaySummary?.owner_cost_usd ?? 0
  const ownerCalls = activeDaySummary?.owner_calls ?? 0
  const netProfit = activeDaySummary?.net_profit_usd ?? 0
  const grossMargin = uRev > 0 ? (netProfit / uRev) * 100 : 0
  const ps = data.period_stats
  const avgDailyProfit = ps?.avg_daily_profit_usd ?? 0
  const recent7AvgProfit = ps?.recent7_avg_daily_profit_usd ?? 0
  const totalDays = ps?.total_days ?? 0
  const totalNetProfit = ps?.total_net_profit_usd ?? 0
  const totalOwnerExcl = ps?.total_owner_cost_usd ?? 0
  const reconcileDiff = activeDaySummary?.reconcile_diff_usd ?? 0
  const hasActual = Boolean(activeDaySummary?.has_actual)
  const marginAlerts = data.margin_alerts ?? []
  const hasDangerAlert = marginAlerts.some((a) => a.severity === 'danger')

  return (
    <div className='space-y-5'>
      {/* Header Toolbar */}
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <div className='ef-eyebrow'>{'// LEDGER · OWNER_ONLY'}</div>
          <p className='mt-1 text-xs text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              '平台净利润 = 真实用户收入 - 经营成本（客户 + 冒烟）；站长个人自用开销单独统计并已从盈利计算中排除',
              'Platform profit = real user revenue - operating cost (customer + smoke); owner personal spend is excluded'
            )}
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <select
            value={selectedDay}
            onChange={(e) => {
              const nextDay = e.target.value
              setSelectedDay(nextDay)
              void loadSummary(nextDay)
            }}
            className='ef-input ef-mono w-auto min-w-[140px] py-1.5 text-xs font-bold'
          >
            {(data.days || []).map((d) => (
              <option key={d.day} value={d.day}>
                {d.day}
              </option>
            ))}
          </select>

          <button
            type='button'
            disabled={syncing}
            onClick={() => void handleReconcile()}
            className='ef-btn-signal ef-cut-sm ef-mono inline-flex items-center gap-1.5 px-3 py-2 text-xs uppercase'
          >
            <RefreshCw className={`size-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? pick(lang, '对账中...', 'Syncing...') : pick(lang, '同步并对账', 'Sync & Reconcile')}</span>
          </button>
        </div>
      </div>

      {/* Margin Alert Banner */}
      {marginAlerts.length > 0 && (
        <div
          className={`border p-3.5 sm:p-4 ${
            hasDangerAlert
              ? 'border-[var(--ef-red)]/50 bg-[var(--ef-red)]/10'
              : 'border-[var(--ef-orange)]/50 bg-[var(--ef-orange)]/10'
          }`}
        >
          <div className='mb-2 flex items-center gap-2'>
            <AlertTriangle
              className={`size-4 shrink-0 ${
                hasDangerAlert ? 'text-[var(--ef-red)]' : 'text-[var(--ef-orange)]'
              }`}
            />
            <span
              className={`ef-eyebrow font-bold ${
                hasDangerAlert ? 'text-[var(--ef-red)]' : 'text-[var(--ef-orange)]'
              }`}
            >
              {pick(
                lang,
                `// MARGIN_ALERTS · 渠道/模型毛利预警 (${marginAlerts.length})`,
                `// MARGIN_ALERTS · MARGIN WARNINGS (${marginAlerts.length})`
              )}
            </span>
          </div>
          <ul className='space-y-1.5 text-xs'>
            {marginAlerts.map((alert, idx) => (
              <li
                key={`${alert.kind}-${alert.channel_id}-${alert.model_name ?? ''}-${alert.context_bucket ?? ''}-${idx}`}
                className='ef-mono flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--ef-ink)]'
              >
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    alert.severity === 'danger'
                      ? 'bg-[var(--ef-red)]/20 text-[var(--ef-red)]'
                      : 'bg-[var(--ef-orange)]/20 text-[var(--ef-orange)]'
                  }`}
                >
                  {alert.severity === 'danger'
                    ? pick(lang, '负毛利', 'LOSS')
                    : pick(lang, '预警', 'WARN')}
                </span>
                <span>{alert.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 5 KPI Cards */}
      <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5'>
        <div className='ef-panel p-3.5 sm:p-4'>
          <div className='ef-eyebrow'>{pick(lang, '当日真实收入', 'USER REVENUE')}</div>
          <div className='ef-mono mt-2 text-xl font-extrabold text-[var(--ef-ink)] sm:text-2xl'>
            {fmtUsd(uRev)}
          </div>
          <div className='ef-mono mt-1 text-[11px] text-[var(--ef-ink-2)]'>
            {pick(lang, '客户调用', 'Customer')}: {activeDaySummary?.user_calls ?? 0}
          </div>
        </div>

        <div className='ef-panel p-3.5 sm:p-4'>
          <div className='ef-eyebrow'>{pick(lang, '经营成本（含冒烟）', 'OPERATING COST')}</div>
          <div className='ef-mono mt-2 text-xl font-extrabold text-[var(--ef-orange)] sm:text-2xl'>
            {fmtUsd(opCost)}
          </div>
          <div className='ef-mono mt-1 text-[11px] text-[var(--ef-ink-2)]'>
            {hasActual && Math.abs(reconcileDiff) >= 0.0001 ? (
              <>
                {pick(lang, '估 客', 'Est U')} {fmtShortUsd(userCost)} + {pick(lang, '测', 'T')} {fmtShortUsd(testCost)} ·{' '}
                {pick(lang, '对账', 'Diff')}{' '}
                <span className={reconcileDiff < 0 ? 'font-bold text-[var(--ef-green)]' : 'font-bold text-[var(--ef-red)]'}>
                  {reconcileDiff >= 0 ? '+' : '-'}${Math.abs(reconcileDiff).toFixed(2)}
                </span>
              </>
            ) : (
              <>
                {pick(lang, '客', 'U')} {fmtShortUsd(userCost)} + {pick(lang, '测', 'T')} {fmtShortUsd(testCost)}
              </>
            )}
          </div>
        </div>

        <div className='ef-panel p-3.5 sm:p-4'>
          <div className='ef-eyebrow'>{pick(lang, '当日平台净利润', 'PLATFORM PROFIT')}</div>
          <div
            className={`ef-mono mt-2 text-xl font-extrabold sm:text-2xl ${
              netProfit >= 0 ? 'text-[var(--ef-green)]' : 'text-[var(--ef-red)]'
            }`}
          >
            {fmtUsd(netProfit)}
          </div>
          <div className='ef-mono mt-1 text-[11px] text-[var(--ef-ink-2)]'>
            {uRev > 0 ? `${pick(lang, '毛利率', 'Margin')} ${grossMargin.toFixed(1)}%` : pick(lang, '无客户收入', 'No rev')}
            {activeDaySummary?.has_actual ? ` · ${pick(lang, '已对账', 'Rec')}` : ''}
          </div>
        </div>

        <div className='ef-panel p-3.5 sm:p-4'>
          <div className='ef-eyebrow'>{pick(lang, '日均盈利', 'AVG DAILY PROFIT')}</div>
          <div
            className={`ef-mono mt-2 text-xl font-extrabold sm:text-2xl ${
              avgDailyProfit >= 0 ? 'text-[var(--ef-green)]' : 'text-[var(--ef-red)]'
            }`}
          >
            {fmtUsd(avgDailyProfit)}
          </div>
          <div className='ef-mono mt-1 text-[11px] text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              `近7日 ${fmtShortUsd(recent7AvgProfit)}/天 · ${totalDays}天累计 ${fmtShortUsd(totalNetProfit)}`,
              `7d ${fmtShortUsd(recent7AvgProfit)}/d · ${totalDays}d ${fmtShortUsd(totalNetProfit)}`
            )}
          </div>
        </div>

        <div className='ef-panel col-span-2 p-3.5 sm:col-span-1 sm:p-4'>
          <div className='ef-eyebrow'>{pick(lang, '站长自用（已排除）', 'OWNER (EXCLUDED)')}</div>
          <div className='ef-mono mt-2 text-xl font-extrabold text-[var(--ef-ink-2)] sm:text-2xl'>
            {fmtUsd(ownerCost)}
          </div>
          <div className='ef-mono mt-1 text-[11px] text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              `当日 ${ownerCalls} 次 · 累计排除 ${fmtShortUsd(totalOwnerExcl)}`,
              `${ownerCalls} calls · total ${fmtShortUsd(totalOwnerExcl)}`
            )}
          </div>
        </div>
      </div>

      {/* Daily Trend Bar Chart */}
      <div className='ef-panel p-4 sm:p-5'>
        <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
          <div className='ef-eyebrow'>{pick(lang, '近 14 日经营收支对比（已排除站长自用）', '14-DAY OPERATING REVENUE VS COST')}</div>
          <div className='ef-mono flex flex-wrap items-center gap-3 text-xs text-[var(--ef-ink-2)]'>
            <span className='inline-flex items-center gap-1.5'>
              <span className='inline-block size-2.5 bg-[var(--ef-green)]' />
              {pick(lang, '真实收入', 'User Rev')}
            </span>
            <span className='inline-flex items-center gap-1.5'>
              <span className='inline-block size-2.5 bg-[var(--ef-orange)]' />
              {pick(lang, '经营成本(含冒烟)', 'Op Cost')}
            </span>
            <span className='inline-flex items-center gap-1.5'>
              <span className='inline-block size-2.5 bg-[var(--ef-red)]' />
              {pick(lang, '冒烟成本', 'Smoke Test')}
            </span>
          </div>
        </div>

        <div className='ef-table-wrap'>
          <div className='flex min-w-[460px] items-end gap-2 pt-4' style={{ height: 190 }}>
            {chartDays.map((d) => {
              const dOpCost = d.op_cost_usd ?? d.cost_eff_usd
              const revH = d.user_revenue_usd > 0 ? Math.max(2, Math.round((d.user_revenue_usd / maxBarValue) * 130)) : 0
              const costH = dOpCost > 0 ? Math.max(2, Math.round((dOpCost / maxBarValue) * 130)) : 0
              const testH = d.test_cost_usd > 0 ? Math.min(costH, Math.max(2, Math.round((d.test_cost_usd / maxBarValue) * 130))) : 0
              const isSelected = d.day === selectedDay
              return (
                <button
                  key={d.day}
                  type='button'
                  onClick={() => {
                    setSelectedDay(d.day)
                    void loadSummary(d.day)
                  }}
                  title={`${d.day}\nRev: ${fmtUsd(d.user_revenue_usd)}\nOpCost: ${fmtUsd(dOpCost)} (Smoke: ${fmtUsd(d.test_cost_usd)})\nOwner(excl): ${fmtUsd(d.owner_cost_usd ?? 0)}\nProfit: ${fmtUsd(d.net_profit_usd)}`}
                  className={`flex flex-1 flex-col items-center gap-1.5 border p-1.5 transition-colors ${
                    isSelected
                      ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)]/10'
                      : 'border-transparent hover:border-[var(--ef-rule)]'
                  }`}
                >
                  <div className='flex h-[134px] w-full items-end justify-center gap-1'>
                    <div
                      className='w-2.5 bg-[var(--ef-green)] sm:w-3'
                      style={{ height: revH }}
                    />
                    <div className='relative w-2.5 bg-[var(--ef-orange)] sm:w-3' style={{ height: costH }}>
                      {testH > 0 && (
                        <div
                          className='absolute inset-x-0 bottom-0 bg-[var(--ef-red)]'
                          style={{ height: testH }}
                        />
                      )}
                    </div>
                  </div>
                  <span className='ef-mono text-[11px] font-bold text-[var(--ef-ink-2)]'>
                    {d.day.slice(5)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Channel Margin Breakdown Table */}
      <div className='ef-panel'>
        <div className='flex items-center justify-between border-b border-[var(--ef-rule)] px-4 py-3'>
          <div className='ef-eyebrow'>
            {pick(lang, `${selectedDay} 渠道毛利明细`, `${selectedDay} CHANNEL MARGINS`)}
          </div>
          <span className='ef-mono text-xs text-[var(--ef-ink-2)]'>
            {data.channels.length} {pick(lang, '条渠道记录', 'rows')}
          </span>
        </div>

        {/* Mobile Channel Margin Cards */}
        <div className='divide-y divide-[var(--ef-rule)] md:hidden'>
          {data.channels.map((row) => (
            <div
              key={`${row.day}-${row.channel_id}-${row.group_name}-m`}
              className='space-y-2 p-3.5 text-xs'
            >
              <div className='flex items-center justify-between gap-2'>
                <div className='min-w-0'>
                  <span className='ef-mono font-bold text-[var(--ef-ink)]'>ch#{row.channel_id}</span>
                  <span className='ml-1.5 text-[var(--ef-ink-2)]'>{row.group_name}</span>
                </div>
                <span
                  className={`ef-mono shrink-0 font-extrabold ${
                    row.net_profit_usd >= 0 ? 'text-[var(--ef-green)]' : 'text-[var(--ef-red)]'
                  }`}
                >
                  {fmtUsd(row.net_profit_usd)}
                </span>
              </div>
              <div className='ef-mono grid grid-cols-3 gap-2 border-t border-[var(--ef-rule)]/60 pt-2 text-[11px]'>
                <div>
                  <div className='text-[var(--ef-ink-3)]'>{pick(lang, '收入', 'Rev')}</div>
                  <div className='font-bold'>{fmtUsd(row.user_revenue_usd)}</div>
                </div>
                <div>
                  <div className='text-[var(--ef-ink-3)]'>{pick(lang, '经营成本', 'OpCost')}</div>
                  <div className='font-bold text-[var(--ef-orange)]'>{fmtUsd(row.op_cost_usd ?? row.cost_eff_usd)}</div>
                </div>
                <div>
                  <div className='text-[var(--ef-ink-3)]'>{pick(lang, '冒烟', 'Smoke')}</div>
                  <div className='font-bold text-[var(--ef-red)]'>{fmtUsd(row.test_cost_usd)}</div>
                </div>
              </div>
              <div className='ef-mono flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ef-ink-2)]'>
                <span>
                  {pick(lang, '客/测/自', 'C/S/O')}: {row.user_calls}/{row.test_calls}/{row.owner_calls ?? 0}
                </span>
                <span>
                  {pick(lang, '自用排除', 'Owner')}: {fmtUsd(row.owner_cost_usd ?? 0)}
                </span>
                <span>
                  {pick(lang, '实扣', 'Actual')}: {row.actual_cost_usd != null ? fmtUsd(row.actual_cost_usd) : '—'}
                </span>
              </div>
            </div>
          ))}
          {data.channels.length === 0 && (
            <div className='px-3 py-8 text-center text-xs text-[var(--ef-ink-2)]'>
              {pick(lang, '当日暂无调用记录', 'No calls recorded for this day')}
            </div>
          )}
        </div>

        <div className='ef-table-wrap hidden md:block'>
          <table className='w-full min-w-[860px] border-collapse text-left text-xs'>
            <thead>
              <tr className='ef-mono border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] text-[11px] uppercase text-[var(--ef-ink-2)]'>
                <th className='px-3 py-2.5'>{pick(lang, '渠道 / 分组', 'Channel / Group')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '调用 (客/测/自)', 'Calls (C/S/O)')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '真实收入', 'User Rev')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '经营成本', 'Op Cost')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '冒烟成本', 'Smoke')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '站长自用(排)', 'Owner(Excl)')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '上游实扣', 'Actual')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '平台净利润', 'Profit')}</th>
              </tr>
            </thead>
            <tbody>
              {data.channels.map((row) => (
                <tr
                  key={`${row.day}-${row.channel_id}-${row.group_name}`}
                  className='ef-mono border-b border-[var(--ef-rule)] last:border-b-0 hover:bg-[var(--ef-panel-muted)]/50'
                >
                  <td className='px-3 py-2.5 font-sans'>
                    <span className='ef-mono font-bold text-[var(--ef-ink)]'>ch#{row.channel_id}</span>
                    <span className='ml-2 text-[var(--ef-ink-2)]'>{row.group_name}</span>
                  </td>
                  <td className='px-3 py-2.5 text-right'>
                    {row.calls}{' '}
                    <span className='text-[var(--ef-ink-2)]'>
                      ({row.user_calls}/{row.test_calls}/{row.owner_calls ?? 0})
                    </span>
                  </td>
                  <td className='px-3 py-2.5 text-right font-bold'>{fmtUsd(row.user_revenue_usd)}</td>
                  <td className='px-3 py-2.5 text-right text-[var(--ef-orange)]'>{fmtUsd(row.op_cost_usd ?? row.cost_eff_usd)}</td>
                  <td className='px-3 py-2.5 text-right text-[var(--ef-red)]'>{fmtUsd(row.test_cost_usd)}</td>
                  <td className='px-3 py-2.5 text-right text-[var(--ef-ink-2)]'>{fmtUsd(row.owner_cost_usd ?? 0)}</td>
                  <td className='px-3 py-2.5 text-right'>
                    {row.actual_cost_usd != null ? fmtUsd(row.actual_cost_usd) : '—'}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-extrabold ${
                      row.net_profit_usd >= 0 ? 'text-[var(--ef-green)]' : 'text-[var(--ef-red)]'
                    }`}
                  >
                    {fmtUsd(row.net_profit_usd)}
                  </td>
                </tr>
              ))}
              {data.channels.length === 0 && (
                <tr>
                  <td colSpan={8} className='px-3 py-8 text-center text-[var(--ef-ink-2)]'>
                    {pick(lang, '当日暂无调用记录', 'No calls recorded for this day')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model x Context-Length Margin Breakdown */}
      <div className='ef-panel'>
        <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] px-4 py-3'>
          <div className='ef-eyebrow'>
            {pick(lang, '模型 × 上下文长度毛利分布', 'MODEL × CONTEXT MARGIN')}
          </div>
          <div className='flex items-center gap-1'>
            {(
              [
                ['all', pick(lang, '全部', 'All')],
                ['long', pick(lang, '仅 >272K', '>272K Only')],
                ['risk', pick(lang, '仅异常 (<15%)', 'Risk (<15%)')],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type='button'
                onClick={() => setBucketFilter(key)}
                className={`ef-mono px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  bucketFilter === key
                    ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Model x Context Cards */}
        <div className='divide-y divide-[var(--ef-rule)] md:hidden'>
          {filteredModelBuckets.map((row) => {
            const isLoss = row.est_profit_usd < 0
            const isThin = !isLoss && row.user_revenue_usd >= 0.5 && row.margin_pct < 15
            return (
              <div
                key={`${row.day}-${row.channel_id}-${row.model_name}-${row.context_bucket}-m`}
                className={`space-y-2 p-3.5 text-xs ${
                  isLoss
                    ? 'bg-[var(--ef-red)]/10'
                    : isThin
                      ? 'bg-[var(--ef-orange)]/10'
                      : ''
                }`}
              >
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <div className='flex min-w-0 flex-wrap items-center gap-1.5'>
                    <span className='ef-mono font-bold text-[var(--ef-ink)]'>ch#{row.channel_id}</span>
                    <span className='ef-mono truncate text-[var(--ef-ink)]'>{row.model_name}</span>
                    <span
                      className={`ef-mono px-1.5 py-0.5 text-[10px] font-bold ${
                        row.context_bucket === '>272k'
                          ? 'border border-[var(--ef-signal)]/60 bg-[var(--ef-signal)]/15 text-[var(--ef-ink)]'
                          : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                      }`}
                    >
                      {row.context_bucket}
                    </span>
                  </div>
                  <span
                    className={`ef-mono shrink-0 font-extrabold ${
                      isLoss
                        ? 'text-[var(--ef-red)]'
                        : isThin
                          ? 'text-[var(--ef-orange)]'
                          : 'text-[var(--ef-green)]'
                    }`}
                  >
                    {fmtUsd(row.est_profit_usd)} ({row.margin_pct.toFixed(1)}%)
                  </span>
                </div>
                <div className='ef-mono grid grid-cols-3 gap-2 border-t border-[var(--ef-rule)]/60 pt-2 text-[11px]'>
                  <div>
                    <div className='text-[var(--ef-ink-3)]'>{pick(lang, '客户调用', 'Calls')}</div>
                    <div className='font-bold'>{row.user_calls}</div>
                  </div>
                  <div>
                    <div className='text-[var(--ef-ink-3)]'>{pick(lang, '真实收入', 'Rev')}</div>
                    <div className='font-bold'>{fmtUsd(row.user_revenue_usd)}</div>
                  </div>
                  <div>
                    <div className='text-[var(--ef-ink-3)]'>{pick(lang, '估算成本', 'EstCost')}</div>
                    <div className='font-bold text-[var(--ef-orange)]'>{fmtUsd(row.user_cost_usd)}</div>
                  </div>
                </div>
              </div>
            )
          })}
          {filteredModelBuckets.length === 0 && (
            <div className='px-3 py-8 text-center text-xs text-[var(--ef-ink-2)]'>
              {pick(lang, '当前筛选下无记录', 'No records match current filter')}
            </div>
          )}
        </div>

        <div className='ef-table-wrap hidden md:block'>
          <table className='w-full min-w-[820px] border-collapse text-left text-xs'>
            <thead>
              <tr className='ef-mono border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] text-[11px] uppercase text-[var(--ef-ink-2)]'>
                <th className='px-3 py-2.5'>{pick(lang, '渠道', 'Channel')}</th>
                <th className='px-3 py-2.5'>{pick(lang, '模型', 'Model')}</th>
                <th className='px-3 py-2.5'>{pick(lang, '上下文分档', 'Context')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '客户调用', 'Calls')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '真实收入', 'User Rev')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '估算成本', 'Est Cost')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '估算毛利', 'Est Profit')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '毛利率', 'Margin')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredModelBuckets.map((row) => {
                const isLoss = row.est_profit_usd < 0
                const isThin = !isLoss && row.user_revenue_usd >= 0.5 && row.margin_pct < 15
                return (
                  <tr
                    key={`${row.day}-${row.channel_id}-${row.model_name}-${row.context_bucket}`}
                    className={`ef-mono border-b border-[var(--ef-rule)] last:border-b-0 ${
                      isLoss
                        ? 'bg-[var(--ef-red)]/10'
                        : isThin
                          ? 'bg-[var(--ef-orange)]/10'
                          : 'hover:bg-[var(--ef-panel-muted)]/50'
                    }`}
                  >
                    <td className='px-3 py-2.5 font-bold text-[var(--ef-ink)]'>
                      ch#{row.channel_id}
                    </td>
                    <td className='px-3 py-2.5'>{row.model_name}</td>
                    <td className='px-3 py-2.5'>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold ${
                          row.context_bucket === '>272k'
                            ? 'border border-[var(--ef-signal)]/60 bg-[var(--ef-signal)]/15 text-[var(--ef-ink)]'
                            : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                        }`}
                      >
                        {row.context_bucket}
                      </span>
                    </td>
                    <td className='px-3 py-2.5 text-right'>{row.user_calls}</td>
                    <td className='px-3 py-2.5 text-right font-bold'>{fmtUsd(row.user_revenue_usd)}</td>
                    <td className='px-3 py-2.5 text-right text-[var(--ef-orange)]'>{fmtUsd(row.user_cost_usd)}</td>
                    <td
                      className={`px-3 py-2.5 text-right font-extrabold ${
                        isLoss
                          ? 'text-[var(--ef-red)]'
                          : isThin
                            ? 'text-[var(--ef-orange)]'
                            : 'text-[var(--ef-green)]'
                      }`}
                    >
                      {fmtUsd(row.est_profit_usd)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-bold ${
                        isLoss
                          ? 'text-[var(--ef-red)]'
                          : isThin
                            ? 'text-[var(--ef-orange)]'
                            : 'text-[var(--ef-green)]'
                      }`}
                    >
                      {row.user_revenue_usd > 0 ? `${row.margin_pct.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                )
              })}
              {filteredModelBuckets.length === 0 && (
                <tr>
                  <td colSpan={8} className='px-3 py-8 text-center text-[var(--ef-ink-2)]'>
                    {pick(lang, '当前筛选下无记录', 'No records match current filter')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hot-Reloadable Cost Rules */}
      <div className='ef-panel'>
        <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] px-4 py-3'>
          <div className='ef-eyebrow'>{pick(lang, '可热更采购成本规则', 'HOT-RELOAD COST RULES')}</div>
          <span className='ef-mono text-xs text-[var(--ef-ink-2)]'>
            {pick(lang, '修改后对后续新同步的调用生效，不重启站点', 'Applies to newly synced calls without restart')}
          </span>
        </div>

        {/* Quick Add Rule Bar */}
        <div className='flex flex-wrap items-center gap-2 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40 px-4 py-3'>
          <input
            type='number'
            min='1'
            step='1'
            value={newRule.channel_id}
            onChange={(e) => setNewRule((prev) => ({ ...prev, channel_id: e.target.value }))}
            placeholder={pick(lang, '渠道ID', 'CH ID')}
            className='ef-input ef-mono w-20 py-1.5 text-xs'
          />
          <input
            type='text'
            value={newRule.model_name}
            onChange={(e) => setNewRule((prev) => ({ ...prev, model_name: e.target.value }))}
            placeholder={pick(lang, '模型名或 *', 'Model or *')}
            className='ef-input ef-mono w-full min-w-0 flex-1 py-1.5 text-xs sm:w-44 sm:flex-none'
          />
          <select
            value={newRule.cost_mode}
            onChange={(e) =>
              setNewRule((prev) => ({
                ...prev,
                cost_mode: e.target.value as 'ratio' | 'per_call',
              }))
            }
            className='ef-input ef-mono w-28 py-1.5 text-xs'
          >
            <option value='ratio'>ratio</option>
            <option value='per_call'>per_call</option>
          </select>
          <input
            type='number'
            min='0'
            step='0.0001'
            value={newRule.cost_value}
            onChange={(e) => setNewRule((prev) => ({ ...prev, cost_value: e.target.value }))}
            placeholder={pick(lang, '成本值', 'Cost')}
            className='ef-input ef-mono w-28 py-1.5 text-xs'
          />
          <input
            type='text'
            value={newRule.note}
            onChange={(e) => setNewRule((prev) => ({ ...prev, note: e.target.value }))}
            placeholder={pick(lang, '备注（可选）', 'Note (optional)')}
            className='ef-input w-full min-w-0 flex-1 py-1.5 text-xs sm:min-w-[160px]'
          />
          <button
            type='button'
            disabled={addingRule}
            onClick={() => void handleAddRule()}
            className='ef-btn-signal ef-cut-sm ef-mono shrink-0 px-3 py-1.5 text-xs uppercase'
          >
            {addingRule ? '...' : pick(lang, '+ 新增规则', '+ Add')}
          </button>
        </div>

        {/* Mobile Cost Rule Cards */}
        <div className='divide-y divide-[var(--ef-rule)] md:hidden'>
          {Object.entries(ruleDrafts).map(([key, draft]) => (
            <div key={`${key}-m`} className='space-y-2.5 p-3.5 text-xs'>
              <div className='ef-mono flex items-center justify-between gap-2'>
                <span className='font-bold text-[var(--ef-ink)]'>ch#{draft.channel_id}</span>
                <span className='truncate text-[var(--ef-ink-2)]'>{draft.model_name}</span>
              </div>
              <div className='grid grid-cols-2 gap-2'>
                <select
                  value={draft.cost_mode}
                  onChange={(e) =>
                    setRuleDrafts((prev) => ({
                      ...prev,
                      [key]: { ...draft, cost_mode: e.target.value as 'ratio' | 'per_call' },
                    }))
                  }
                  className='ef-input ef-mono py-1.5 text-xs'
                >
                  <option value='ratio'>ratio</option>
                  <option value='per_call'>per_call</option>
                </select>
                <input
                  type='number'
                  step='0.0001'
                  min='0'
                  value={draft.cost_value}
                  onChange={(e) =>
                    setRuleDrafts((prev) => ({
                      ...prev,
                      [key]: { ...draft, cost_value: parseFloat(e.target.value) || 0 },
                    }))
                  }
                  className='ef-input ef-mono py-1.5 text-xs'
                />
              </div>
              <input
                type='text'
                value={draft.note}
                onChange={(e) =>
                  setRuleDrafts((prev) => ({
                    ...prev,
                    [key]: { ...draft, note: e.target.value },
                  }))
                }
                className='ef-input py-1.5 text-xs'
              />
              <button
                type='button'
                disabled={savingKey === key}
                onClick={() => void handleSaveRule(key)}
                className='ef-btn-outline ef-mono flex min-h-[38px] w-full items-center justify-center gap-1.5 text-xs font-bold'
              >
                <Save className='size-3.5' />
                <span>{savingKey === key ? '...' : pick(lang, '保存规则', 'Save Rule')}</span>
              </button>
            </div>
          ))}
        </div>

        <div className='ef-table-wrap hidden md:block'>
          <table className='w-full min-w-[740px] border-collapse text-left text-xs'>
            <thead>
              <tr className='ef-mono border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] text-[11px] uppercase text-[var(--ef-ink-2)]'>
                <th className='px-3 py-2.5'>{pick(lang, '渠道', 'CH')}</th>
                <th className='px-3 py-2.5'>{pick(lang, '模型匹配', 'Model')}</th>
                <th className='px-3 py-2.5'>{pick(lang, '计价方式', 'Mode')}</th>
                <th className='px-3 py-2.5'>{pick(lang, '成本值', 'Value')}</th>
                <th className='px-3 py-2.5'>{pick(lang, '备注', 'Note')}</th>
                <th className='px-3 py-2.5 text-right'>{pick(lang, '操作', 'Action')}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(ruleDrafts).map(([key, draft]) => (
                <tr key={key} className='border-b border-[var(--ef-rule)] last:border-b-0'>
                  <td className='ef-mono px-3 py-2 font-bold'>ch#{draft.channel_id}</td>
                  <td className='ef-mono px-3 py-2 text-[var(--ef-ink-2)]'>{draft.model_name}</td>
                  <td className='px-3 py-2'>
                    <select
                      value={draft.cost_mode}
                      onChange={(e) =>
                        setRuleDrafts((prev) => ({
                          ...prev,
                          [key]: {
                            ...draft,
                            cost_mode: e.target.value as 'ratio' | 'per_call',
                          },
                        }))
                      }
                      className='ef-input ef-mono w-[112px] py-1 text-xs'
                    >
                      <option value='ratio'>ratio</option>
                      <option value='per_call'>per_call</option>
                    </select>
                  </td>
                  <td className='px-3 py-2'>
                    <input
                      type='number'
                      step='0.0001'
                      min='0'
                      value={draft.cost_value}
                      onChange={(e) =>
                        setRuleDrafts((prev) => ({
                          ...prev,
                          [key]: {
                            ...draft,
                            cost_value: parseFloat(e.target.value) || 0,
                          },
                        }))
                      }
                      className='ef-input ef-mono w-[104px] py-1 text-xs'
                    />
                  </td>
                  <td className='px-3 py-2'>
                    <input
                      type='text'
                      value={draft.note}
                      onChange={(e) =>
                        setRuleDrafts((prev) => ({
                          ...prev,
                          [key]: { ...draft, note: e.target.value },
                        }))
                      }
                      className='ef-input min-w-[200px] py-1 text-xs'
                    />
                  </td>
                  <td className='px-3 py-2 text-right'>
                    <button
                      type='button'
                      disabled={savingKey === key}
                      onClick={() => void handleSaveRule(key)}
                      className='ef-btn-outline ef-mono inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold'
                    >
                      <Save className='size-3.5' />
                      <span>{savingKey === key ? '...' : pick(lang, '保存', 'Save')}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
