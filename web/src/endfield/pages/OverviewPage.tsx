import {
  BookOpen,
  Box,
  FileText,
  Key,
  MessageSquare,
  Plus,
  QrCode,
  ReceiptText,
  RefreshCw,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import {
  calcCostSavings,
  fetchChannels,
  fetchLogs,
  fetchQuotaData,
  fetchTokens,
  formatCompactNumber,
  formatQuota,
  formatRmb,
  formatTime,
  type ChannelItem,
  type LogItem,
  type QuotaDataItem,
  type SystemStatus,
  type TokenItem,
  type UserInfo,
} from '../api'
import { ContactAdminCard, ContactAdminQrModal } from '../ContactAdminCard'
import { EndfieldSelect } from '../EndfieldSelect'
import { scrambleElement } from '../fx'
import { pick, tr, type Lang } from '../i18n'
import { OverviewStatusStrip } from './OverviewStatusStrip'
import {
  buildCacheDiagnostics,
  buildHeatmapCells,
  buildModelDistribution,
  buildOverviewMetrics,
  buildPlatformSplit,
  buildTrendSeries,
  filterQuotaRowsByRange,
  filterUserTokens,
  type HeatmapMode,
  type ModelSortKey,
  type TimeRangeKey,
} from './overviewTelemetry'
import { OverviewTrendChart } from './OverviewTrendChart'
import { REPORT_URL, type ReportSnapshot } from './quality-report-lib'

interface OverviewPageProps {
  user: UserInfo
  status: SystemStatus
  lang: Lang
  onNavigate: (path: string) => void
  onRefreshUser: () => Promise<void>
  onOpenNotice: () => void
}

const HEATMAP_LEVEL_CLASSES = [
  'bg-[var(--ef-chip)]',
  'bg-[var(--ef-blue)]/40',
  'bg-[var(--ef-blue)]',
  'bg-[var(--ef-green)]',
  'bg-[var(--ef-signal)]',
] as const

export function OverviewPage({
  user,
  status,
  lang,
  onNavigate,
  onRefreshUser,
  onOpenNotice,
}: OverviewPageProps) {
  const isAdmin = user.role >= 10
  const isRoot = user.role >= 100
  const [scopeAll, setScopeAll] = useState(isAdmin)
  const [timeRange, setTimeRange] = useState<TimeRangeKey>('7d')
  const [modelSort, setModelSort] = useState<ModelSortKey>('quota')
  const [cacheProviderFilter, setCacheProviderFilter] = useState('all')
  const [cacheModelFilter, setCacheModelFilter] = useState('all')
  const [tokens, setTokens] = useState<TokenItem[]>([])
  const [logs, setLogs] = useState<LogItem[]>([])
  const [quotaRows, setQuotaRows] = useState<QuotaDataItem[]>([])
  const [channels, setChannels] = useState<ChannelItem[]>([])
  const [qualityReport, setQualityReport] = useState<ReportSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('hour')
  const [hoveredCell, setHoveredCell] = useState<{ label: string; count: number } | null>(null)
  const [qrModalOpen, setQrModalOpen] = useState(false)
  const [showAllModels, setShowAllModels] = useState(false)

  const kpi1Ref = useRef<HTMLDivElement>(null)
  const kpi2Ref = useRef<HTMLDivElement>(null)
  const kpi3Ref = useRef<HTMLDivElement>(null)
  const kpi4Ref = useRef<HTMLDivElement>(null)

  const quotaPerUnit = status.quota_per_unit || 500000
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/v1`
      : `${status.server_address || 'http://localhost:3000'}/v1`

  const rangeLabelMap: Record<TimeRangeKey, string> = {
    today: pick(lang, '今日', 'Today'),
    '7d': pick(lang, '近 7 天', '7D'),
    '30d': pick(lang, '近 30 天', '30D'),
    all: pick(lang, '累计', 'All-Time'),
  }
  const rangeLabel = rangeLabelMap[timeRange]

  const loadData = async (useAllScope = scopeAll) => {
    setLoading(true)
    try {
      const nowSec = Math.floor(Date.now() / 1000)
      const maxDays = Number(status.log_max_range_days) || 365
      const spanDays = isAdmin && useAllScope ? 840 : Math.min(maxDays - 1, 360)
      const startSec = nowSec - spanDays * 86400

      const [tokRes, logRes, qRows, chanRes, reportRes] = await Promise.all([
        fetchTokens(1, 50),
        fetchLogs(isAdmin && useAllScope, { page: 1, size: 10 }),
        fetchQuotaData(isAdmin && useAllScope, startSec, nowSec),
        isAdmin ? fetchChannels(1, 100).catch(() => null) : Promise.resolve(null),
        fetch(REPORT_URL, { cache: 'no-store' })
          .then((r) => (r.ok ? (r.json() as Promise<ReportSnapshot>) : null))
          .catch(() => null),
      ])
      const tokList = tokRes?.data?.items ?? tokRes?.data ?? []
      const logList = logRes?.data?.items ?? logRes?.data ?? []
      const chanList = chanRes?.data?.items ?? chanRes?.data ?? []
      setTokens(Array.isArray(tokList) ? tokList : [])
      setLogs(Array.isArray(logList) ? logList : [])
      setQuotaRows(qRows)
      setChannels(Array.isArray(chanList) ? chanList : [])
      setQualityReport(reportRes)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData(scopeAll)
  }, [scopeAll])

  useEffect(() => {
    if (loading) return
    const timer = window.setTimeout(() => {
      scrambleElement(kpi1Ref.current, 420)
      scrambleElement(kpi2Ref.current, 460)
      scrambleElement(kpi3Ref.current, 400)
      scrambleElement(kpi4Ref.current, 460)
    }, 80)
    return () => window.clearTimeout(timer)
  }, [loading, scopeAll, timeRange])

  const visibleTokens = useMemo(() => filterUserTokens(tokens), [tokens])
  const activeKeyCount = useMemo(
    () => visibleTokens.filter((t) => t.status === 1).length,
    [visibleTokens]
  )

  const rangeRows = useMemo(
    () => filterQuotaRowsByRange(quotaRows, timeRange),
    [quotaRows, timeRange]
  )

  const metrics = useMemo(
    () => buildOverviewMetrics(quotaRows, rangeRows, logs, user.quota),
    [quotaRows, rangeRows, logs, user.quota]
  )

  const spendSavings = useMemo(
    () => calcCostSavings(metrics.totalQuota, quotaPerUnit, status.usd_exchange_rate),
    [metrics.totalQuota, quotaPerUnit, status.usd_exchange_rate]
  )

  const trendSeries = useMemo(
    () => buildTrendSeries(rangeRows, timeRange, quotaPerUnit, lang),
    [rangeRows, timeRange, quotaPerUnit, lang]
  )

  const cacheDiag = useMemo(
    () => buildCacheDiagnostics(rangeRows, cacheModelFilter, cacheProviderFilter, lang),
    [rangeRows, cacheModelFilter, cacheProviderFilter, lang]
  )

  useEffect(() => {
    if (
      cacheProviderFilter !== 'all' &&
      !cacheDiag.providers.some((p) => p.id === cacheProviderFilter)
    ) {
      setCacheProviderFilter('all')
    }
    if (cacheModelFilter !== 'all' && !cacheDiag.models.includes(cacheModelFilter)) {
      setCacheModelFilter('all')
    }
  }, [cacheDiag.providers, cacheDiag.models, cacheProviderFilter, cacheModelFilter])

  const platformSplit = useMemo(
    () => buildPlatformSplit(rangeRows, quotaRows, lang),
    [rangeRows, quotaRows, lang]
  )

  const modelDist = useMemo(
    () => buildModelDistribution(rangeRows, modelSort),
    [rangeRows, modelSort]
  )

  const heatmap = useMemo(
    () => buildHeatmapCells(quotaRows, heatmapMode, lang),
    [quotaRows, heatmapMode, lang]
  )

  const donutSegments = useMemo(() => {
    if (modelDist.items.length === 0) return []
    const r = 42
    const circ = 2 * Math.PI * r
    let offset = 0
    return modelDist.items.map((item) => {
      const len = (item.pct / 100) * circ
      const seg = { ...item, len, offset, circ }
      offset += len
      return seg
    })
  }, [modelDist])

  const isTrueBeginner = !loading && user.request_count === 0 && visibleTokens.length === 0 && quotaRows.length === 0
  const totalQuotaForBar = user.quota + user.used_quota
  const remainPct =
    totalQuotaForBar > 0 ? Math.min(100, Math.round((user.quota / totalQuotaForBar) * 100)) : 0
  const activeSegments = Math.round((remainPct / 100) * 16)

  const cacheProviderOptions = useMemo(
    () => [
      { value: 'all', label: pick(lang, '全部厂商', 'All Providers') },
      ...cacheDiag.providers.map((p) => ({ value: p.id, label: p.name })),
    ],
    [cacheDiag.providers, lang]
  )

  const cacheModelOptions = useMemo(
    () => [
      { value: 'all', label: pick(lang, '全部模型', 'All Models') },
      ...cacheDiag.models.map((m) => ({ value: m, label: m })),
    ],
    [cacheDiag.models, lang]
  )

  const cacheHitColor =
    cacheDiag.hitRate >= 70
      ? 'text-[var(--ef-green)]'
      : cacheDiag.hitRate > 0
        ? 'text-[var(--ef-blue)]'
        : 'text-[var(--ef-ink-2)]'

  const cacheHitBarBg =
    cacheDiag.hitRate >= 70 ? 'bg-[var(--ef-green)]' : 'bg-[var(--ef-blue)]'

  return (
    <div className='relative space-y-5 sm:space-y-6'>
      {/* Page Header & Unified Time Range Switcher */}
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 01 · OVERVIEW'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {tr(lang, 'overviewTitle')}
          </h1>
          <p className='mt-1 text-xs text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              '站内按 ¥1 = $1 额度结算 · 国内直连免代理 · 原生缓存自动省费',
              'Billed at ¥1 = $1 site credit · Direct access · Native prompt cache savings'
            )}
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          {isAdmin && (
            <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel)]'>
              <button
                type='button'
                onClick={() => setScopeAll(true)}
                className={`ef-mono px-2.5 py-1.5 text-[11px] font-bold ${
                  scopeAll
                    ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, '全站数据', 'Global')}
              </button>
              <button
                type='button'
                onClick={() => setScopeAll(false)}
                className={`ef-mono border-l border-[var(--ef-rule)] px-2.5 py-1.5 text-[11px] font-bold ${
                  !scopeAll
                    ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, '仅看自己', 'Only Me')}
              </button>
            </div>
          )}

          {/* Global Time Range Switcher */}
          <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel)]'>
            {(['today', '7d', '30d', 'all'] as TimeRangeKey[]).map((key, idx) => (
              <button
                key={key}
                type='button'
                onClick={() => setTimeRange(key)}
                className={`ef-mono px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  idx > 0 ? 'border-l border-[var(--ef-rule)]' : ''
                } ${
                  timeRange === key
                    ? 'bg-[var(--ef-ink)] text-[var(--ef-paper)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {rangeLabelMap[key]}
              </button>
            ))}
          </div>

          <button
            type='button'
            onClick={() => onNavigate('/docs')}
            className='ef-btn-outline ef-cut-sm inline-flex h-9 items-center gap-1.5 px-3 text-xs'
          >
            <BookOpen className='size-3.5 text-[var(--ef-signal)]' />
            <span>{pick(lang, '接入教程', 'Tutorials')}</span>
          </button>

          <button
            type='button'
            onClick={() => {
              void onRefreshUser()
              void loadData(scopeAll)
            }}
            className='ef-btn-outline ef-cut-sm inline-flex h-9 items-center gap-1.5 px-3 text-xs'
          >
            <RefreshCw className='size-3.5' />
            <span>{tr(lang, 'refreshTelemetry')}</span>
          </button>

          <button
            type='button'
            onClick={() => onNavigate('/keys?create=1')}
            className='ef-btn-signal ef-cut-btn inline-flex h-9 items-center gap-1.5 px-4 text-xs'
          >
            <Plus className='size-3.5' />
            <span>{tr(lang, 'issueKey')}</span>
          </button>
        </div>
      </div>

      {/* Beginner 3-Step Quickstart OR Compact Returning-User Shortcuts */}
      {isTrueBeginner ? (
        <section className='ef-panel ef-corner-box p-4 sm:p-5'>
          <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
            <div>
              <div className='ef-eyebrow'>{'// QUICK_START'}</div>
              <h2 className='mt-0.5 text-base font-extrabold text-[var(--ef-ink)]'>
                {pick(lang, '第一次来？3 步直接用上 AI', 'New here? Start in 3 easy steps')}
              </h2>
            </div>
            <span className='ef-mono bg-[var(--ef-signal)]/20 px-2 py-0.5 text-[11px] font-bold text-[var(--ef-ink)]'>
              {pick(lang, '零门槛上手', 'Beginner Guide')}
            </span>
          </div>
          <div className='grid grid-cols-1 gap-3 md:grid-cols-3'>
            <button
              type='button'
              onClick={() => onNavigate('/keys?create=1')}
              className='group flex items-start gap-3 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3.5 text-left transition-colors hover:border-[var(--ef-signal)]'
            >
              <span className='ef-mono ef-cut-sm shrink-0 bg-[var(--ef-signal)] px-2 py-0.5 text-xs font-extrabold text-[var(--ef-on-signal)]'>
                01
              </span>
              <div className='min-w-0'>
                <div className='text-sm font-extrabold text-[var(--ef-ink)] group-hover:underline'>
                  {pick(lang, '创建 API 密钥', 'Create an API Key')}
                </div>
                <div className='mt-1 text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '选好模型分组，支持一键导入 CC Switch', 'Pick a group & one-click import to CC Switch')}
                </div>
              </div>
            </button>
            <button
              type='button'
              onClick={() => onNavigate('/docs')}
              className='group flex items-start gap-3 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3.5 text-left transition-colors hover:border-[var(--ef-signal)]'
            >
              <span className='ef-mono ef-cut-sm shrink-0 bg-[var(--ef-ink)] px-2 py-0.5 text-xs font-extrabold text-[var(--ef-paper)]'>
                02
              </span>
              <div className='min-w-0'>
                <div className='text-sm font-extrabold text-[var(--ef-ink)] group-hover:underline'>
                  {pick(lang, '看保姆级接入教程', 'Follow Visual Tutorial')}
                </div>
                <div className='mt-1 text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '手把手红框图解，3 分钟完成配置', 'Step-by-step screenshots, ready in 3 minutes')}
                </div>
              </div>
            </button>
            <button
              type='button'
              onClick={() => onNavigate('/playground')}
              className='group flex items-start gap-3 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3.5 text-left transition-colors hover:border-[var(--ef-signal)]'
            >
              <span className='ef-mono ef-cut-sm shrink-0 bg-[var(--ef-ink)] px-2 py-0.5 text-xs font-extrabold text-[var(--ef-paper)]'>
                03
              </span>
              <div className='min-w-0'>
                <div className='text-sm font-extrabold text-[var(--ef-ink)] group-hover:underline'>
                  {pick(lang, '网页直接对话 / 生图', 'Chat & Generate Images')}
                </div>
                <div className='mt-1 text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '不用装任何软件，打开浏览器就能用', 'No setup needed—use right in your browser')}
                </div>
              </div>
            </button>
          </div>
        </section>
      ) : (
        <div className='flex flex-wrap items-center gap-2'>
          <span className='ef-mono mr-1 text-[11px] font-bold text-[var(--ef-ink-2)]'>
            {pick(lang, '常用快捷入口：', 'Quick actions:')}
          </span>
          <button
            type='button'
            onClick={() => onNavigate('/playground')}
            className='ef-btn-outline ef-cut-sm inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold'
          >
            <MessageSquare className='size-3.5 text-[var(--ef-signal)]' />
            <span>{pick(lang, '在线对话 / 生图', 'Chat & Image')}</span>
          </button>
          <button
            type='button'
            onClick={() => onNavigate('/pricing')}
            className='ef-btn-outline ef-cut-sm inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold'
          >
            <Box className='size-3.5 text-[var(--ef-blue)]' />
            <span>{pick(lang, '查模型价格', 'Model Prices')}</span>
          </button>
          <button
            type='button'
            onClick={() => onNavigate('/wallet')}
            className='ef-btn-outline ef-cut-sm inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold'
          >
            <Wallet className='size-3.5 text-[var(--ef-green)]' />
            <span>{pick(lang, '兑换码 / 充值', 'Top Up')}</span>
          </button>
          <button
            type='button'
            onClick={() => setQrModalOpen(true)}
            className='ef-btn-outline ef-cut-sm inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold'
          >
            <QrCode className='size-3.5' />
            <span>{pick(lang, '站长微信', 'WeChat')}</span>
          </button>
          <button
            type='button'
            onClick={onOpenNotice}
            className='ef-btn-outline ef-cut-sm inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold'
          >
            <FileText className='size-3.5' />
            <span>{pick(lang, '进站须知', 'Notice')}</span>
          </button>
          {isRoot && (
            <button
              type='button'
              onClick={() => onNavigate('/admin?tab=ledger')}
              className='ef-btn-outline ef-cut-sm inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold'
            >
              <ReceiptText className='size-3.5 text-[var(--ef-signal)]' />
              <span>{pick(lang, '管理与财务对账', 'Admin & Ledger')}</span>
            </button>
          )}
        </div>
      )}

      {/* Row 1: 4 Clear Chinese-First KPI Cards */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4'>
        {/* Card 1: Balance & Estimated Days Left */}
        <div
          onMouseEnter={() => scrambleElement(kpi1Ref.current, 320)}
          className='ef-panel ef-corner-box ef-assemble min-w-0 p-4 sm:p-5'
          style={{ animationDelay: '40ms' }}
        >
          <div className='flex items-start justify-between gap-2'>
            <div>
              <div className='ef-eyebrow'>BALANCE</div>
              <div className='mt-0.5 text-sm font-extrabold text-[var(--ef-ink)]'>
                {pick(lang, '当前可用余额', 'Available Balance')}
              </div>
            </div>
            <button
              type='button'
              onClick={() => onNavigate('/wallet')}
              className='ef-btn-signal ef-cut-sm inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[11px] font-bold'
            >
              <Wallet className='size-3' />
              <span>{pick(lang, '去充值', 'Top Up')}</span>
            </button>
          </div>
          <div ref={kpi1Ref} className='ef-mono mt-2.5 truncate text-xl font-extrabold sm:text-2xl'>
            {formatQuota(user.quota, quotaPerUnit)}
          </div>
          <div className='mt-2.5 grid grid-cols-16 gap-0.5'>
            {Array.from({ length: 16 }).map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 ${
                  idx < activeSegments ? 'bg-[var(--ef-signal)]' : 'bg-[var(--ef-chip)]'
                }`}
              />
            ))}
          </div>
          <div className='mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--ef-ink-2)]'>
            <span>
              {metrics.estimatedDaysLeft !== null
                ? metrics.estimatedDaysLeft > 365
                  ? pick(lang, '按近 7 天日均可用 > 1 年', 'Est. > 1 year left')
                  : pick(
                      lang,
                      `按近 7 天日均约可用 ${metrics.estimatedDaysLeft} 天`,
                      `Est. ~${metrics.estimatedDaysLeft}d left`
                    )
                : pick(lang, '站内 ¥1 = $1 · 永久有效', '¥1 = $1 · Never expires')}
            </span>
            <button
              type='button'
              onClick={() => setQrModalOpen(true)}
              className='inline-flex items-center gap-1 font-semibold text-[var(--ef-ink)] hover:underline'
            >
              <span>{pick(lang, '微信充值', 'WeChat')}</span>
            </button>
          </div>
        </div>

        {/* Card 2: Spend + Savings */}
        <div
          onMouseEnter={() => scrambleElement(kpi2Ref.current, 320)}
          className='ef-panel ef-assemble min-w-0 p-4 sm:p-5'
          style={{ animationDelay: '80ms' }}
        >
          <div className='flex items-start justify-between gap-2'>
            <div>
              <div className='ef-eyebrow'>{isAdmin && scopeAll ? 'GLOBAL_SPEND' : 'SPEND'}</div>
              <div className='mt-0.5 text-sm font-extrabold text-[var(--ef-ink)]'>
                {pick(lang, `${rangeLabel}消耗`, `${rangeLabel} Spend`)}
              </div>
            </div>
            <span
              title={pick(
                lang,
                `按 ¥1 = $1 额度与参考汇率 1:${spendSavings.fx} 对比官价估算`,
                `Estimated vs 1:${spendSavings.fx} official pricing`
              )}
              className='ef-mono shrink-0 whitespace-nowrap bg-[var(--ef-green)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-green)]'
            >
              {pick(lang, `省 ${formatRmb(spendSavings.savedRmb)}`, `Saved ${formatRmb(spendSavings.savedRmb)}`)}
            </span>
          </div>
          <div
            ref={kpi2Ref}
            className='ef-mono mt-2.5 truncate text-xl font-extrabold text-[var(--ef-blue)] sm:text-2xl'
          >
            {formatQuota(metrics.totalQuota, quotaPerUnit)}
          </div>
          <div className='ef-mono mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ef-ink-2)]'>
            <span>
              {pick(lang, '今日 ', 'Today ')}
              <strong className='text-[var(--ef-ink)]'>
                {formatQuota(metrics.todayQuota, quotaPerUnit)}
              </strong>
            </span>
            <span className='opacity-60'>·</span>
            <span>
              {pick(lang, '累计 ', 'All ')}
              <strong className='text-[var(--ef-ink)]'>
                {formatQuota(metrics.allTimeQuota, quotaPerUnit)}
              </strong>
            </span>
          </div>
          <div className='mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ef-ink-2)]'>
            <span>
              {pick(lang, `折合实付 ${formatRmb(spendSavings.actualRmb)}`, `Paid ${formatRmb(spendSavings.actualRmb)}`)}
            </span>
            <span className='opacity-60'>·</span>
            <span className='line-through opacity-75'>
              {pick(lang, `官价 ${formatRmb(spendSavings.officialRmb)}`, `Official ${formatRmb(spendSavings.officialRmb)}`)}
            </span>
          </div>
        </div>

        {/* Card 3: Requests & Recent Health */}
        <div
          onMouseEnter={() => scrambleElement(kpi3Ref.current, 320)}
          className='ef-panel ef-assemble min-w-0 p-4 sm:p-5'
          style={{ animationDelay: '120ms' }}
        >
          <div className='ef-eyebrow'>REQUESTS</div>
          <div className='mt-0.5 text-sm font-extrabold text-[var(--ef-ink)]'>
            {pick(lang, `${rangeLabel}调用次数`, `${rangeLabel} Requests`)}
          </div>
          <div ref={kpi3Ref} className='ef-mono mt-2.5 text-xl font-extrabold sm:text-2xl'>
            {metrics.totalCalls.toLocaleString('en-US')}
            <span className='ml-1 text-xs font-semibold text-[var(--ef-ink-2)]'>
              {pick(lang, '次', 'req')}
            </span>
          </div>
          <div className='ef-mono mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ef-ink-2)]'>
            <span>
              {pick(lang, '今日 ', 'Today ')}
              <strong className='text-[var(--ef-ink)]'>
                {metrics.todayCalls.toLocaleString('en-US')}
              </strong>
            </span>
            <span className='opacity-60'>·</span>
            <span>
              {pick(lang, '累计 ', 'All ')}
              <strong className='text-[var(--ef-ink)]'>
                {metrics.allTimeCalls.toLocaleString('en-US')}
              </strong>
            </span>
          </div>
          <div className='mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]'>
            {metrics.latencySampleCount === 0 ? (
              <span className='text-[var(--ef-ink-2)]'>{pick(lang, '暂无近期调用', 'No recent calls')}</span>
            ) : metrics.recentErrorCount > 0 ? (
              <span className='font-bold text-[var(--ef-red)]'>
                {pick(lang, `近 ${metrics.latencySampleCount} 次有 ${metrics.recentErrorCount} 次报错`, `${metrics.recentErrorCount} errors recently`)}
              </span>
            ) : (
              <span className='font-semibold text-[var(--ef-green)]'>
                {pick(lang, `近 ${metrics.latencySampleCount} 次全部正常`, `Last ${metrics.latencySampleCount} OK`)}
              </span>
            )}
            {metrics.latencySampleCount > 0 && (
              <span className='ef-mono text-[var(--ef-ink-2)]'>
                {pick(lang, `均耗时 ${metrics.avgLatency}s`, `Avg ${metrics.avgLatency}s`)}
              </span>
            )}
          </div>
        </div>

        {/* Card 4: Token Breakdown & Cache Hit Rate */}
        <div
          onMouseEnter={() => scrambleElement(kpi4Ref.current, 320)}
          className='ef-panel ef-assemble min-w-0 p-4 sm:p-5'
          style={{ animationDelay: '160ms' }}
        >
          <div className='flex items-start justify-between gap-2'>
            <div>
              <div className='ef-eyebrow'>TOKENS &amp; CACHE</div>
              <div className='mt-0.5 text-sm font-extrabold text-[var(--ef-ink)]'>
                {pick(lang, `${rangeLabel} Token 与缓存`, `${rangeLabel} Tokens & Cache`)}
              </div>
            </div>
            {metrics.cacheRead > 0 && (
              <span className='ef-mono shrink-0 bg-[var(--ef-green)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-green)]'>
                {pick(lang, `命中 ${metrics.cacheHitRate.toFixed(1)}%`, `${metrics.cacheHitRate.toFixed(1)}% Hit`)}
              </span>
            )}
          </div>
          <div
            ref={kpi4Ref}
            title={metrics.totalTokens.toLocaleString('en-US')}
            className='ef-mono mt-2.5 text-xl font-extrabold sm:text-2xl'
          >
            {formatCompactNumber(metrics.totalTokens)}
          </div>
          <div className='ef-mono mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ef-ink-2)]'>
            <span>
              {pick(lang, '常规 ', 'Reg ')}
              <strong className='text-[var(--ef-ink)]'>
                {formatCompactNumber(metrics.nonCacheTokens)}
              </strong>
            </span>
            <span className='opacity-60'>·</span>
            <span>
              {pick(lang, '缓存读 ', 'Cache ')}
              <strong className='text-[var(--ef-green)]'>
                {formatCompactNumber(metrics.cacheRead)}
              </strong>
            </span>
          </div>
          <div className='mt-1.5 text-[11px] text-[var(--ef-ink-2)]'>
            {pick(lang, '重复上下文命中缓存低至 0.1 倍计费', 'Cached reads billed as low as 0.1x')}
          </div>
        </div>
      </div>

      {/* Row 2 (P2): Trend Chart + Quick Connect & Service Status */}
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5'>
        <div className='lg:col-span-8 xl:col-span-9'>
          <OverviewTrendChart
            points={trendSeries.points}
            topModels={trendSeries.topModels}
            rangeLabel={rangeLabel}
            usdExchangeRate={status.usd_exchange_rate}
            lang={lang}
          />
        </div>
        <div className='lg:col-span-4 xl:col-span-3'>
          <OverviewStatusStrip
            baseUrl={baseUrl}
            isAdmin={isAdmin}
            channels={channels}
            qualityReport={qualityReport}
            lang={lang}
            onNavigate={onNavigate}
          />
        </div>
      </div>

      {/* Row 3 (P3): Actionable Details — My Keys + Recent Calls */}
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5'>
        <div className='ef-panel lg:col-span-4'>
          <div className='flex items-center justify-between border-b border-[var(--ef-rule)] px-4 py-3'>
            <div className='flex items-center gap-2'>
              <Key className='size-4 shrink-0 text-[var(--ef-signal)]' />
              <div>
                <div className='ef-eyebrow'>{'// MY_KEYS'}</div>
                <h2 className='text-sm font-extrabold text-[var(--ef-ink)]'>
                  {pick(lang, '我的 API 密钥', 'My API Keys')}
                  {visibleTokens.length > 0 && (
                    <span className='ef-mono ml-2 text-[11px] font-normal text-[var(--ef-ink-2)]'>
                      {pick(lang, `启用 ${activeKeyCount} / 共 ${visibleTokens.length}`, `${activeKeyCount}/${visibleTokens.length} active`)}
                    </span>
                  )}
                </h2>
              </div>
            </div>
            <button
              type='button'
              onClick={() => onNavigate('/keys')}
              className='ef-mono shrink-0 text-xs font-bold hover:underline'
            >
              {tr(lang, 'allLink')}
            </button>
          </div>
          <div className='divide-y divide-[var(--ef-rule)]'>
            {loading ? (
              <div className='ef-mono p-5 text-xs text-[var(--ef-ink-2)]'>
                {pick(lang, '加载中...', 'Loading...')}
              </div>
            ) : visibleTokens.length === 0 ? (
              <div className='ef-hatch p-6 text-center'>
                <div className='ef-mono text-xs text-[var(--ef-ink-2)]'>{tr(lang, 'noKeys')}</div>
                <button
                  type='button'
                  onClick={() => onNavigate('/keys?create=1')}
                  className='ef-btn-signal ef-cut-sm mt-3 px-4 py-1.5 text-xs'
                >
                  {tr(lang, 'createNow')}
                </button>
              </div>
            ) : (
              visibleTokens.slice(0, 6).map((tok) => (
                <div key={tok.id} className='flex items-center justify-between gap-2 px-4 py-2.5'>
                  <div className='min-w-0'>
                    <div className='flex items-center gap-1.5'>
                      <span className='truncate text-xs font-semibold text-[var(--ef-ink)]'>
                        {tok.name}
                      </span>
                      {tok.group && (
                        <span className='ef-mono shrink-0 bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px] text-[var(--ef-ink-2)]'>
                          {tok.group}
                        </span>
                      )}
                    </div>
                    <div className='ef-mono mt-0.5 text-[11px] text-[var(--ef-ink-2)]'>
                      {pick(lang, '已用 ', 'Used ')}
                      {formatQuota(tok.used_quota, quotaPerUnit)}
                      {' · '}
                      {tok.unlimited_quota
                        ? pick(lang, '跟随余额', 'Unlimited')
                        : `${pick(lang, '剩 ', 'Left ')}${formatQuota(tok.remain_quota, quotaPerUnit)}`}
                    </div>
                  </div>
                  <span
                    className={`ef-mono shrink-0 px-1.5 py-0.5 text-[10px] font-bold ${
                      tok.status === 1
                        ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                        : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                    }`}
                  >
                    {tok.status === 1 ? pick(lang, '启用中', 'Active') : pick(lang, '已停用', 'Off')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className='ef-panel lg:col-span-8'>
          <div className='flex items-center justify-between border-b border-[var(--ef-rule)] px-4 py-3'>
            <div>
              <div className='ef-eyebrow'>{'// RECENT_CALLS'}</div>
              <h2 className='text-sm font-extrabold text-[var(--ef-ink)]'>
                {pick(lang, '最近调用记录', 'Recent Calls')}
              </h2>
            </div>
            <button
              type='button'
              onClick={() => onNavigate('/logs')}
              className='ef-mono shrink-0 text-xs font-bold hover:underline'
            >
              {tr(lang, 'fullLogs')}
            </button>
          </div>
          <div className='divide-y divide-[var(--ef-rule)]'>
            {logs.length === 0 ? (
              <div className='ef-mono px-4 py-8 text-center text-xs text-[var(--ef-ink-2)]'>
                {tr(lang, 'noLogs')}
              </div>
            ) : (
              logs.slice(0, 6).map((l) => {
                const isErr = l.type === 5
                const { actualRmb, savedRmb } = calcCostSavings(
                  l.quota,
                  quotaPerUnit,
                  status.usd_exchange_rate
                )
                return (
                  <div
                    key={l.id}
                    className='flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs hover:bg-[var(--ef-panel-muted)]/40'
                  >
                    <div className='flex min-w-0 flex-1 items-start gap-2.5'>
                      <span
                        title={isErr ? pick(lang, '调用报错', 'Error') : pick(lang, '调用成功', 'Success')}
                        className={`mt-1.5 inline-block size-2 shrink-0 rounded-full ${
                          isErr ? 'bg-[var(--ef-red)]' : 'bg-[var(--ef-green)]'
                        }`}
                      />
                      <div className='min-w-0'>
                        <div className='flex flex-wrap items-center gap-1.5'>
                          <span className='ef-mono truncate font-bold text-[var(--ef-ink)]'>
                            {l.model_name || '—'}
                          </span>
                          {isAdmin && scopeAll && l.username && (
                            <span className='ef-mono bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px] text-[var(--ef-ink-2)]'>
                              {l.username}
                            </span>
                          )}
                          {isAdmin && scopeAll && l.user_remark && (
                            <span className='border border-[var(--ef-signal)]/40 bg-[var(--ef-signal)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ef-ink)]'>
                              {l.user_remark}
                            </span>
                          )}
                          {isErr && (
                            <span className='ef-mono bg-[var(--ef-red)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-red)]'>
                              {pick(lang, '失败', 'Failed')}
                            </span>
                          )}
                        </div>
                        <div className='ef-mono mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--ef-ink-2)]'>
                          <span>{formatTime(l.created_at)}</span>
                          <span>·</span>
                          <span>
                            {pick(lang, `耗时 ${l.use_time}s`, `${l.use_time}s`)}
                          </span>
                          {(l.prompt_tokens > 0 || l.completion_tokens > 0) && (
                            <>
                              <span>·</span>
                              <span>
                                {pick(
                                  lang,
                                  `入 ${formatCompactNumber(l.prompt_tokens)} / 出 ${formatCompactNumber(l.completion_tokens)}`,
                                  `In ${formatCompactNumber(l.prompt_tokens)} / Out ${formatCompactNumber(l.completion_tokens)}`
                                )}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className='ef-mono shrink-0 text-right'>
                      <div className='font-extrabold text-[var(--ef-ink)]'>
                        {formatQuota(l.quota, quotaPerUnit)}
                      </div>
                      {l.quota > 0 && (
                        <div className='text-[10px] text-[var(--ef-ink-2)]'>
                          <span>{formatRmb(actualRmb)}</span>
                          <span className='ml-1 text-[var(--ef-green)]'>
                            {pick(lang, `省${formatRmb(savedRmb)}`, `-${formatRmb(savedRmb)}`)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Row 4 (P4): Full-width horizontal Spend by Provider */}
      <div className='ef-panel ef-assemble p-4 sm:p-5' style={{ animationDelay: '220ms' }}>
        <div className='mb-3.5 flex items-center justify-between border-b border-[var(--ef-rule)] pb-3'>
          <div>
            <div className='ef-eyebrow'>{'// PLATFORM_SPLIT'}</div>
            <h2 className='mt-0.5 text-base font-extrabold text-[var(--ef-ink)]'>
              {pick(lang, '各厂商消耗', 'Spend by Provider')}
            </h2>
          </div>
          <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
            {platformSplit.length} {pick(lang, '个厂商', 'providers')}
          </span>
        </div>
        {platformSplit.length === 0 ? (
          <div className='ef-hatch ef-mono p-6 text-center text-xs text-[var(--ef-ink-2)]'>
            {pick(lang, `${rangeLabel}暂无厂商调用数据`, 'No provider usage yet')}
          </div>
        ) : (
          <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6'>
            {platformSplit.map((p) => (
              <div
                key={p.id}
                className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3'
                style={{ borderLeft: `3px solid ${p.color}` }}
              >
                <div className='flex items-center justify-between gap-2'>
                  <span className='truncate text-xs font-extrabold text-[var(--ef-ink)]'>
                    {p.name}
                  </span>
                  <span className='ef-mono shrink-0 text-xs font-bold' style={{ color: p.color }}>
                    {formatQuota(p.quota, quotaPerUnit)}
                  </span>
                </div>
                <div className='ef-mono mt-1.5 flex items-center justify-between gap-1 text-[11px] text-[var(--ef-ink-2)]'>
                  <span className='truncate'>
                    {pick(lang, '今日 ', 'Today ')}
                    <strong className='text-[var(--ef-ink)]'>
                      {formatQuota(p.todayQuota, quotaPerUnit)}
                    </strong>
                  </span>
                  <span className='shrink-0'>
                    {p.calls.toLocaleString('en-US')} {pick(lang, '次', 'req')}
                  </span>
                </div>
                <div className='ef-mono mt-1 text-[10px] text-[var(--ef-ink-2)]'>
                  {formatCompactNumber(p.tokens)} Token
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Row 5 (P5): Balanced Model Distribution (7 cols) + Cache Diagnostics & Square Heatmap (5 cols) */}
      <div className='grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-5'>
        <div className='ef-panel ef-assemble p-4 sm:p-5 lg:col-span-7' style={{ animationDelay: '260ms' }}>
          <div className='mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ef-rule)] pb-3'>
            <div>
              <div className='ef-eyebrow'>{'// MODEL_DISTRIBUTION'}</div>
              <h2 className='mt-0.5 text-base font-extrabold text-[var(--ef-ink)]'>
                {pick(lang, '常用模型分布', 'Top Models')}
              </h2>
            </div>
            <div className='flex flex-wrap items-center gap-2'>
              <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                {(
                  [
                    ['quota', pick(lang, '按消耗', 'Spend')],
                    ['calls', pick(lang, '按次数', 'Calls')],
                    ['tokens', pick(lang, '按 Token', 'Tokens')],
                  ] as Array<[ModelSortKey, string]>
                ).map(([key, label], idx) => (
                  <button
                    key={key}
                    type='button'
                    onClick={() => setModelSort(key)}
                    className={`ef-mono px-2 py-1 text-[10px] font-bold ${
                      idx > 0 ? 'border-l border-[var(--ef-rule)]' : ''
                    } ${
                      modelSort === key
                        ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                        : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {modelDist.allItems.length > 10 && (
                <button
                  type='button'
                  onClick={() => setShowAllModels((v) => !v)}
                  className='ef-mono border border-[var(--ef-rule)] px-2 py-1 text-[10px] font-bold text-[var(--ef-ink-2)] hover:border-[var(--ef-ink)] hover:text-[var(--ef-ink)]'
                >
                  {showAllModels
                    ? pick(lang, '仅看前 10', 'Top 10')
                    : pick(lang, `展开全部 (${modelDist.allItems.length})`, `All (${modelDist.allItems.length})`)}
                </button>
              )}
            </div>
          </div>

          {modelDist.items.length === 0 ? (
            <div className='ef-hatch ef-mono p-8 text-center text-xs text-[var(--ef-ink-2)]'>
              {tr(lang, 'noLogs')}
            </div>
          ) : (
            <div className='flex flex-col items-center gap-5 sm:flex-row sm:items-start'>
              <div className='relative shrink-0'>
                <svg viewBox='0 0 110 110' className='size-32 -rotate-90'>
                  <circle
                    cx='55'
                    cy='55'
                    r='42'
                    fill='none'
                    stroke='var(--ef-chip)'
                    strokeWidth='12'
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.model}
                      cx='55'
                      cy='55'
                      r='42'
                      fill='none'
                      stroke={seg.color}
                      strokeWidth='12'
                      strokeDasharray={`${seg.len} ${seg.circ}`}
                      strokeDashoffset={-seg.offset}
                    />
                  ))}
                </svg>
                <div className='ef-mono absolute inset-0 flex flex-col items-center justify-center text-center'>
                  <span className='text-sm font-extrabold'>
                    {modelDist.sumCalls.toLocaleString('en-US')}
                  </span>
                  <span className='text-[10px] text-[var(--ef-ink-2)]'>
                    {pick(lang, '次调用', 'calls')}
                  </span>
                </div>
              </div>

              <div className='w-full min-w-0 divide-y divide-[var(--ef-rule)]'>
                {(showAllModels ? modelDist.allItems : modelDist.items).map((item) => {
                  const hitColor =
                    item.cacheHitRate >= 70
                      ? 'text-[var(--ef-green)]'
                      : item.cacheRead > 0
                        ? 'text-[var(--ef-blue)]'
                        : 'text-[var(--ef-ink-2)]'
                  const { actualRmb, officialRmb } = calcCostSavings(
                    item.quota,
                    quotaPerUnit,
                    status.usd_exchange_rate
                  )
                  return (
                    <div
                      key={item.model}
                      className='flex flex-wrap items-center justify-between gap-2 py-2 text-xs'
                    >
                      <div className='min-w-0 flex-1'>
                        <div className='ef-mono flex min-w-0 items-center font-semibold'>
                          <span
                            className='mr-2 inline-block size-2 shrink-0'
                            style={{ backgroundColor: item.color }}
                          />
                          <span className='truncate'>{item.model}</span>
                        </div>
                        <div className='ef-mono mt-0.5 pl-4 text-[11px] text-[var(--ef-ink-2)]'>
                          <span>
                            {item.calls.toLocaleString('en-US')} {pick(lang, '次', 'req')} ({item.pctLabel})
                          </span>
                          <span className='mx-1.5 opacity-60'>·</span>
                          <span>{formatCompactNumber(item.tokens)} tok</span>
                          {item.cacheRead > 0 && (
                            <>
                              <span className='mx-1.5 opacity-60'>·</span>
                              <span className={`font-semibold ${hitColor}`}>
                                {pick(lang, `缓存 ${item.cacheHitRate.toFixed(1)}%`, `Cache ${item.cacheHitRate.toFixed(1)}%`)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className='ef-mono shrink-0 text-right'>
                        <div className='font-bold text-[var(--ef-ink)]'>
                          {formatQuota(item.quota, quotaPerUnit)}
                        </div>
                        {item.quota > 0 && (
                          <div className='text-[10px] text-[var(--ef-ink-2)]'>
                            <span>{formatRmb(actualRmb)}</span>
                            <span className='mx-1 line-through opacity-65'>
                              {formatRmb(officialRmb)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}

                {!showAllModels && modelDist.othersSummary && (
                  <div className='flex items-center justify-between gap-2 py-2 text-[11px] text-[var(--ef-ink-2)]'>
                    <span>
                      {pick(
                        lang,
                        `其余 ${modelDist.othersSummary.count} 个模型汇总`,
                        `${modelDist.othersSummary.count} other models`
                      )}
                    </span>
                    <span className='ef-mono font-semibold text-[var(--ef-ink)]'>
                      {modelDist.othersSummary.calls.toLocaleString('en-US')} {pick(lang, '次', 'req')} ·{' '}
                      {formatQuota(modelDist.othersSummary.quota, quotaPerUnit)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className='space-y-4 lg:col-span-5 lg:space-y-5'>
          {/* Prompt Cache Diagnostics (FIXED: onValueChange + Provider x Model) */}
          <section className='ef-panel ef-assemble p-4 sm:p-5' style={{ animationDelay: '220ms' }}>
            <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] pb-3'>
              <div>
                <div className='ef-eyebrow'>{'// CACHE_EFFICIENCY'}</div>
                <h2 className='mt-0.5 text-base font-extrabold text-[var(--ef-ink)]'>
                  {pick(lang, '缓存命中率诊断', 'Prompt Cache Diagnostics')}
                </h2>
              </div>
              <span className='ef-mono bg-[var(--ef-green)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--ef-green)]'>
                {pick(lang, '读取低至 0.1x', 'As low as 0.1x')}
              </span>
            </div>

            <div className='mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2'>
              <EndfieldSelect
                value={cacheProviderFilter}
                onValueChange={(next) => {
                  setCacheProviderFilter(next)
                  setCacheModelFilter('all')
                }}
                options={cacheProviderOptions}
                ariaLabel={pick(lang, '按厂商筛选缓存命中率', 'Filter cache by provider')}
              />
              <EndfieldSelect
                value={cacheModelFilter}
                onValueChange={setCacheModelFilter}
                options={cacheModelOptions}
                ariaLabel={pick(lang, '按模型筛选缓存命中率', 'Filter cache by model')}
              />
            </div>

            <div className='mt-4'>
              <div className='mb-1 flex items-baseline justify-between gap-2'>
                <span className='text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, `${rangeLabel}命中率（越高越省钱）`, `${rangeLabel} Hit Rate`)}
                </span>
                <span className={`ef-mono text-2xl font-extrabold ${cacheHitColor}`}>
                  {cacheDiag.totalTokens > 0 ? `${cacheDiag.hitRate.toFixed(1)}%` : '—'}
                </span>
              </div>
              <div className='h-2 w-full bg-[var(--ef-chip)]'>
                <div
                  className={`h-full transition-all duration-300 ${cacheHitBarBg}`}
                  style={{ width: `${Math.min(100, Math.max(0, cacheDiag.hitRate))}%` }}
                />
              </div>
            </div>

            <div className='ef-mono mt-3.5 grid grid-cols-3 gap-3 border-t border-[var(--ef-rule)] pt-3 text-xs'>
              <div>
                <div className='text-[11px] text-[var(--ef-ink-2)]'>
                  {pick(lang, '缓存读取', 'Cache Read')}
                </div>
                <div className='mt-0.5 font-extrabold text-[var(--ef-green)]'>
                  {formatCompactNumber(cacheDiag.cacheRead)}
                </div>
              </div>
              <div>
                <div className='text-[11px] text-[var(--ef-ink-2)]'>
                  {pick(lang, '缓存写入', 'Cache Write')}
                </div>
                <div className='mt-0.5 font-extrabold text-[var(--ef-ink)]'>
                  {formatCompactNumber(cacheDiag.cacheCreation)}
                </div>
              </div>
              <div>
                <div className='text-[11px] text-[var(--ef-ink-2)]'>
                  {pick(lang, '总 Token', 'Total Tok')}
                </div>
                <div className='mt-0.5 font-extrabold text-[var(--ef-ink)]'>
                  {formatCompactNumber(cacheDiag.totalTokens)}
                </div>
              </div>
            </div>
          </section>

          {/* Compact Square Activity Heatmap */}
          <div className='ef-panel ef-assemble p-4 sm:p-5' style={{ animationDelay: '280ms' }}>
            <div className='mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] pb-2.5'>
              <div>
                <div className='ef-eyebrow'>{'// USAGE_HEATMAP'}</div>
                <h2 className='mt-0.5 text-base font-extrabold text-[var(--ef-ink)]'>
                  {pick(lang, '使用活跃度', 'Usage Activity')}
                </h2>
              </div>

              <div className='flex flex-wrap items-center gap-2'>
                <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                  {(
                    [
                      ['hour', pick(lang, '小时', 'H')],
                      ['day', pick(lang, '天', 'D')],
                      ['week', pick(lang, '周', 'W')],
                    ] as Array<[HeatmapMode, string]>
                  ).map(([m, lbl], idx) => (
                    <button
                      key={m}
                      type='button'
                      onClick={() => setHeatmapMode(m)}
                      className={`ef-mono px-2.5 py-1 text-[11px] font-bold ${
                        idx > 0 ? 'border-l border-[var(--ef-rule)]' : ''
                      } ${
                        heatmapMode === m
                          ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                          : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className='ef-mono hidden items-center gap-1 text-[10px] text-[var(--ef-ink-2)] sm:flex'>
                  <span>{pick(lang, '少', 'Less')}</span>
                  {HEATMAP_LEVEL_CLASSES.map((cls, i) => (
                    <span key={i} className={`size-2 ${cls}`} />
                  ))}
                  <span>{pick(lang, '多', 'More')}</span>
                </div>
              </div>
            </div>

            <div className='mb-2 text-[11px] text-[var(--ef-ink-2)]'>
              {hoveredCell
                ? `${hoveredCell.label} · ${hoveredCell.count.toLocaleString('en-US')} Token`
                : pick(
                    lang,
                    heatmapMode === 'hour'
                      ? '近 7 天每小时用量 · 悬停看明细'
                      : heatmapMode === 'week'
                        ? '近 120 周每周用量 · 悬停看明细'
                        : '近 24 周每日用量 · 悬停看明细',
                    heatmapMode === 'hour'
                      ? 'Last 7 days hourly · hover for details'
                      : heatmapMode === 'week'
                        ? 'Last 120 weeks · hover for details'
                        : 'Last 24 weeks daily · hover for details'
                  )}
            </div>

            <div
              className='grid gap-1'
              style={{ gridTemplateColumns: `repeat(${heatmap.cols}, minmax(0, 1fr))` }}
            >
              {heatmap.cells.map((cell, idx) => (
                <div
                  key={`${cell.label}-${idx}`}
                  onMouseEnter={() => setHoveredCell(cell)}
                  onMouseLeave={() => setHoveredCell(null)}
                  title={`${cell.label}: ${cell.count.toLocaleString('en-US')} Tokens`}
                  className={`aspect-square w-full transition-transform duration-100 hover:scale-110 ${HEATMAP_LEVEL_CLASSES[cell.level]}`}
                />
              ))}
            </div>

            {heatmap.axisLabels.length > 0 && (
              <div className='ef-mono mt-2 flex items-center justify-between text-[10px] text-[var(--ef-ink-2)]'>
                {heatmap.axisLabels.map((lbl, idx) => (
                  <span key={`${lbl}-${idx}`}>{lbl}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 6: Admin Contact WeChat QR */}
      <ContactAdminCard lang={lang} />

      <ContactAdminQrModal
        open={qrModalOpen}
        lang={lang}
        onClose={() => setQrModalOpen(false)}
      />
    </div>
  )
}
