import { ArrowRight, Box, Check, Copy, FileText, Key, Plus, QrCode, Radio, RefreshCw, Wallet } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import {
  calcCostSavings,
  fetchChannels,
  fetchLogs,
  fetchPricing,
  fetchQuotaData,
  fetchTokens,
  formatQuota,
  formatRmb,
  formatTime,
  type ChannelItem,
  type LogItem,
  type PricingItem,
  type QuotaDataItem,
  type SystemStatus,
  type TokenItem,
  type UserInfo,
} from '../api'
import { ContactAdminCard, ContactAdminQrModal } from '../ContactAdminCard'
import { scrambleElement } from '../fx'
import { pick, tr, type Lang } from '../i18n'
import {
  buildHeatmapCells,
  buildModelDistribution,
  buildPlatformSplit,
  buildTelemetrySummary,
  type HeatmapMode,
} from './overviewTelemetry'

interface OverviewPageProps {
  user: UserInfo
  status: SystemStatus
  lang: Lang
  onNavigate: (path: string) => void
  onRefreshUser: () => Promise<void>
  onOpenNotice: () => void
}

export function OverviewPage({
  user,
  status,
  lang,
  onNavigate,
  onRefreshUser,
  onOpenNotice,
}: OverviewPageProps) {
  const isAdmin = user.role >= 10
  const [scopeAll, setScopeAll] = useState(isAdmin)
  const [tokens, setTokens] = useState<TokenItem[]>([])
  const [logs, setLogs] = useState<LogItem[]>([])
  const [quotaRows, setQuotaRows] = useState<QuotaDataItem[]>([])
  const [models, setModels] = useState<PricingItem[]>([])
  const [channels, setChannels] = useState<ChannelItem[]>([])
  const [loading, setLoading] = useState(true)
  const [copiedBase, setCopiedBase] = useState(false)
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('day')
  const [hoveredCell, setHoveredCell] = useState<{ label: string; count: number } | null>(null)
  const [qrModalOpen, setQrModalOpen] = useState(false)
  const [showAllModels, setShowAllModels] = useState(false)

  const kpi1Ref = useRef<HTMLDivElement>(null)
  const kpi2Ref = useRef<HTMLDivElement>(null)
  const kpi3Ref = useRef<HTMLSpanElement>(null)
  const kpi4Ref = useRef<HTMLDivElement>(null)

  const quotaPerUnit = status.quota_per_unit || 500000
  const totalQuota = user.quota + user.used_quota
  const remainPct = totalQuota > 0 ? Math.min(100, Math.round((user.quota / totalQuota) * 100)) : 0
  const activeSegments = Math.round((remainPct / 100) * 16)
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/v1`
      : `${status.server_address || 'http://localhost:3000'}/v1`

  const loadData = async (useAllScope = scopeAll) => {
    setLoading(true)
    try {
      const nowSec = Math.floor(Date.now() / 1000)
      const maxDays = Number(status.log_max_range_days) || 365
      const spanDays = isAdmin && useAllScope ? 840 : Math.min(maxDays - 1, 360)
      const startSec = nowSec - spanDays * 86400

      const [tokRes, logRes, qRows, priceRes, chanRes] = await Promise.all([
        fetchTokens(1, 5),
        fetchLogs(isAdmin && useAllScope, { page: 1, size: 10 }),
        fetchQuotaData(isAdmin && useAllScope, startSec, nowSec),
        fetchPricing().catch(() => null),
        isAdmin ? fetchChannels(1, 5).catch(() => null) : Promise.resolve(null),
      ])
      const tokList = tokRes?.data?.items ?? tokRes?.data ?? []
      const logList = logRes?.data?.items ?? logRes?.data ?? []
      const modelList = priceRes?.data ?? []
      const chanList = chanRes?.data?.items ?? chanRes?.data ?? []
      setTokens(Array.isArray(tokList) ? tokList : [])
      setLogs(Array.isArray(logList) ? logList : [])
      setQuotaRows(qRows)
      setModels(Array.isArray(modelList) ? modelList : [])
      setChannels(Array.isArray(chanList) ? chanList : [])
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
      scrambleElement(kpi1Ref.current, 480)
      scrambleElement(kpi2Ref.current, 520)
      scrambleElement(kpi3Ref.current, 420)
      scrambleElement(kpi4Ref.current, 560)
    }, 80)
    return () => window.clearTimeout(timer)
  }, [loading, scopeAll])

  const handleCopyBase = () => {
    void navigator.clipboard?.writeText(baseUrl)
    setCopiedBase(true)
    window.setTimeout(() => setCopiedBase(false), 1500)
  }

  const telemetry = useMemo(() => buildTelemetrySummary(quotaRows, logs), [quotaRows, logs])

  const platformSplit = useMemo(() => buildPlatformSplit(quotaRows), [quotaRows])

  const modelDist = useMemo(() => buildModelDistribution(quotaRows), [quotaRows])

  const heatmapCells = useMemo(
    () => buildHeatmapCells(quotaRows, heatmapMode, lang),
    [quotaRows, heatmapMode, lang]
  )

  const cellColor = (tok: number) => {
    if (tok === 0) return 'bg-[var(--ef-chip)]'
    if (tok <= 2000) return 'bg-[var(--ef-blue)]/45'
    if (tok <= 20000) return 'bg-[var(--ef-blue)]'
    if (tok <= 100000) return 'bg-[var(--ef-green)]'
    return 'bg-[var(--ef-signal)]'
  }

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

  return (
    <div className='relative space-y-6'>
      {/* Page Header */}
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 01 · GATEWAY_TELEMETRY'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {tr(lang, 'overviewTitle')}
          </h1>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          {isAdmin && (
            <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel)]'>
              <button
                type='button'
                onClick={() => setScopeAll(true)}
                className={`ef-mono px-3 py-1.5 text-[11px] font-bold uppercase ${
                  scopeAll
                    ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, '全站数据', 'GLOBAL')}
              </button>
              <button
                type='button'
                onClick={() => setScopeAll(false)}
                className={`ef-mono border-l border-[var(--ef-rule)] px-3 py-1.5 text-[11px] font-bold uppercase ${
                  !scopeAll
                    ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, '仅自己', 'SELF')}
              </button>
            </div>
          )}
          <button
            type='button'
            onClick={() => setQrModalOpen(true)}
            className='ef-btn-outline ef-cut-sm inline-flex h-9 items-center gap-1.5 px-3 text-xs'
          >
            <QrCode className='size-3.5 text-[var(--ef-signal)]' />
            <span>{pick(lang, '站长微信', 'WeChat')}</span>
          </button>
          <button
            type='button'
            onClick={onOpenNotice}
            className='ef-btn-outline ef-cut-sm inline-flex h-9 items-center gap-1.5 px-3 text-xs'
          >
            <FileText className='size-3.5 text-[var(--ef-signal)]' />
            <span>{pick(lang, '进站须知', 'Notice')}</span>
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
            onClick={() => onNavigate('/keys')}
            className='ef-btn-signal ef-cut-btn inline-flex h-9 items-center gap-1.5 px-4 text-xs uppercase'
          >
            <Plus className='size-3.5' />
            <span>{tr(lang, 'issueKey')}</span>
          </button>
        </div>
      </div>

      {/* Row 1: 4 Compact KPI Blocks */}
      <div className='grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4'>
        <div
          onMouseEnter={() => scrambleElement(kpi1Ref.current, 360)}
          className='ef-panel ef-corner-box ef-assemble min-w-0 p-3.5 sm:p-5'
          style={{ animationDelay: '40ms' }}
        >
          <div className='flex flex-wrap items-center justify-between gap-1.5 sm:gap-2'>
            <div className='ef-eyebrow'>REMAINING_QUOTA</div>
            <button
              type='button'
              onClick={() => onNavigate('/wallet')}
              className='ef-btn-signal ef-cut-sm inline-flex shrink-0 items-center gap-1 px-2 py-0.5 text-[11px] font-bold uppercase sm:px-2.5'
            >
              <Wallet className='size-3' />
              <span>{pick(lang, '充值', 'Top Up')}</span>
            </button>
          </div>
          <div ref={kpi1Ref} className='ef-mono mt-2 truncate text-lg font-extrabold sm:text-2xl'>
            {formatQuota(user.quota, quotaPerUnit)}
          </div>
          <div className='mt-3 grid grid-cols-16 gap-0.5'>
            {Array.from({ length: 16 }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2 ${
                  idx < activeSegments ? 'bg-[var(--ef-signal)]' : 'bg-[var(--ef-chip)]'
                }`}
              />
            ))}
          </div>
          <div className='ef-mono mt-1.5 flex items-center justify-between text-[11px] text-[var(--ef-ink-2)]'>
            <span>
              {tr(lang, 'remainPct')} {remainPct}%
            </span>
            <button
              type='button'
              onClick={() => setQrModalOpen(true)}
              className='inline-flex items-center gap-1 font-semibold text-[var(--ef-ink)] hover:underline'
            >
              <QrCode className='size-3' />
              <span>{pick(lang, '微信充值', 'WeChat')}</span>
            </button>
          </div>
        </div>

        <div
          onMouseEnter={() => scrambleElement(kpi2Ref.current, 360)}
          className='ef-panel ef-assemble min-w-0 p-3.5 sm:p-5'
          style={{ animationDelay: '90ms' }}
        >
          <div className='ef-eyebrow'>
            {isAdmin && scopeAll ? 'GLOBAL_SPEND' : 'USED_QUOTA'}
          </div>
          {(() => {
            const rawQuota = isAdmin && scopeAll ? telemetry.totalQuotaAgg : user.used_quota
            const { actualRmb, officialRmb, savedRmb, fx } = calcCostSavings(
              rawQuota,
              quotaPerUnit,
              status.usd_exchange_rate
            )
            return (
              <>
                <div className='mt-2 flex min-w-0 flex-nowrap items-baseline justify-between gap-2'>
                  <div
                    ref={kpi2Ref}
                    className='ef-mono min-w-0 truncate text-lg font-extrabold text-[var(--ef-blue)] tabular-nums sm:text-2xl'
                  >
                    {formatQuota(rawQuota, quotaPerUnit)}
                  </div>
                  <span
                    title={pick(
                      lang,
                      `按外模 1 元 = $1 额度与参考汇率 1:${fx} 估算`,
                      `Estimated at ¥1=$1 vs 1:${fx} FX rate`
                    )}
                    className='ef-mono shrink-0 whitespace-nowrap bg-[var(--ef-green)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-green)]'
                  >
                    {pick(lang, `已省 ${formatRmb(savedRmb)}`, `SAVED ${formatRmb(savedRmb)}`)}
                  </span>
                </div>
                <div className='ef-mono mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ef-ink-2)]'>
                  <span>
                    {pick(lang, '实付 ', 'Paid ')}
                    <strong className='text-[var(--ef-ink)]'>{formatRmb(actualRmb)}</strong>
                  </span>
                  <span className='opacity-70'>·</span>
                  <span className='line-through opacity-75'>
                    {pick(lang, `官价 ${formatRmb(officialRmb)}`, `Orig ${formatRmb(officialRmb)}`)}
                  </span>
                </div>
              </>
            )
          })()}
          <div className='ef-mono mt-2.5 flex justify-between text-[11px] text-[var(--ef-ink-2)]'>
            <span>
              {tr(lang, 'totalRequests')}
              <strong className='text-[var(--ef-ink)]'>
                {isAdmin && scopeAll ? telemetry.totalCalls : user.request_count}
              </strong>
            </span>
            <span>
              AVG <strong className='text-[var(--ef-ink)]'>{telemetry.avgLatency}s</strong>
            </span>
          </div>
        </div>

        <div
          onMouseEnter={() => scrambleElement(kpi3Ref.current, 360)}
          className='ef-panel ef-assemble min-w-0 p-5'
          style={{ animationDelay: '140ms' }}
        >
          <div className='ef-eyebrow'>ACTIVE_KEYS &amp; TOKENS</div>
          <div className='ef-mono mt-2 flex items-baseline justify-between'>
            <div className='text-2xl font-extrabold'>
              <span ref={kpi3Ref} className='inline-block'>
                {tokens.filter((t) => t.status === 1).length}
              </span>
              <span className='ml-1.5 text-sm font-normal text-[var(--ef-ink-2)]'>
                / {tokens.length}
              </span>
            </div>
            <span className='text-xs text-[var(--ef-ink-2)]'>
              {telemetry.totalTokens.toLocaleString()} tok
            </span>
          </div>
          <div className='ef-mono mt-3 flex items-center justify-between text-[11px] text-[var(--ef-ink-2)]'>
            <button
              type='button'
              onClick={() => onNavigate('/keys')}
              className='inline-flex items-center gap-1 font-bold text-[var(--ef-ink)] hover:underline'
            >
              <span>{tr(lang, 'manageKeys')}</span>
              <ArrowRight className='size-3' />
            </button>
            {telemetry.cacheRead > 0 && (
              <span className='text-[var(--ef-green)]'>
                CACHE {telemetry.cacheRead.toLocaleString()} ({telemetry.cacheHitRate.toFixed(1)}%)
              </span>
            )}
          </div>
        </div>

        <div
          onMouseEnter={() => scrambleElement(kpi4Ref.current, 420)}
          className='ef-assemble border border-[#2f323a] bg-[#161616] p-5 text-[#ededed]'
          style={{ animationDelay: '190ms' }}
        >
          <div className='ef-mono text-[11px] font-bold tracking-widest text-[#a3a3a3] uppercase'>
            API_BASE_ENDPOINT
          </div>
          <div ref={kpi4Ref} className='ef-mono mt-2 truncate text-sm font-bold text-[#fffa00]' title={baseUrl}>
            {baseUrl}
          </div>
          <button
            type='button'
            onClick={handleCopyBase}
            className='ef-mono mt-3 inline-flex items-center gap-1.5 border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] hover:bg-white/10'
          >
            {copiedBase ? <Check className='size-3 text-[#00ffa2]' /> : <Copy className='size-3' />}
            <span>{copiedBase ? tr(lang, 'copiedBaseUrl') : tr(lang, 'copyBaseUrl')}</span>
          </button>
        </div>
      </div>

      {/* Row 2: Platform Split + Model Distribution Donut */}
      <div className='grid grid-cols-1 gap-6 lg:grid-cols-12'>
        <div className='ef-panel ef-assemble p-5 lg:col-span-5' style={{ animationDelay: '210ms' }}>
          <div className='mb-4 flex items-center justify-between border-b border-[var(--ef-rule)] pb-3'>
            <span className='ef-eyebrow text-[var(--ef-ink)]'>{'// PLATFORM_SPLIT'}</span>
            <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
              {platformSplit.length} {pick(lang, '个平台', 'platforms')}
            </span>
          </div>
          {platformSplit.length === 0 ? (
            <div className='ef-hatch ef-mono p-8 text-center text-xs text-[var(--ef-ink-2)]'>
              {pick(lang, '暂无平台调用数据', 'No platform usage yet')}
            </div>
          ) : (
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              {platformSplit.map((p) => (
                <div
                  key={p.name}
                  className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3.5'
                  style={{ borderLeft: `3px solid ${p.color}` }}
                >
                  <div className='flex items-center justify-between'>
                    <span className='ef-mono text-xs font-extrabold'>{p.name}</span>
                    <span className='ef-mono text-xs font-bold' style={{ color: p.color }}>
                      {formatQuota(p.quota, quotaPerUnit)}
                    </span>
                  </div>
                  <div className='ef-mono mt-2 flex justify-between text-[11px] text-[var(--ef-ink-2)]'>
                    <span>{p.calls} {pick(lang, '次', 'req')}</span>
                    <span>{p.tokens.toLocaleString()} tok</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className='ef-panel ef-assemble p-4 sm:p-5 lg:col-span-7' style={{ animationDelay: '240ms' }}>
          <div className='mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] pb-3'>
            <span className='ef-eyebrow text-[var(--ef-ink)]'>{'// MODEL_DISTRIBUTION'}</span>
            <div className='flex items-center gap-2'>
              <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                {pick(lang, `聚合 ${modelDist.sumCalls} 次调用`, `${modelDist.sumCalls} calls aggregated`)}
              </span>
              {modelDist.allItems.length > 6 && (
                <button
                  type='button'
                  onClick={() => setShowAllModels((v) => !v)}
                  className='ef-mono border border-[var(--ef-rule)] px-2 py-0.5 text-[10px] font-bold text-[var(--ef-ink-2)] hover:border-[var(--ef-ink)] hover:text-[var(--ef-ink)]'
                >
                  {showAllModels
                    ? pick(lang, '收起', 'Show Top 6')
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
                  <span className='text-sm font-extrabold'>{modelDist.sumCalls}</span>
                  <span className='text-[9px] text-[var(--ef-ink-2)]'>CALLS</span>
                </div>
              </div>

              {/* Mobile Model Cards with Cache Hit Rate */}
              <div className='w-full divide-y divide-[var(--ef-rule)] md:hidden'>
                {(showAllModels ? modelDist.allItems : modelDist.items).map((item) => {
                  const hitColor =
                    item.cacheHitRate >= 70
                      ? 'text-[var(--ef-green)]'
                      : item.cacheRead > 0
                        ? 'text-[var(--ef-blue)]'
                        : 'text-[var(--ef-ink-3)]'
                  const hitBarColor =
                    item.cacheHitRate >= 70 ? 'bg-[var(--ef-green)]' : 'bg-[var(--ef-blue)]'
                  return (
                    <div key={item.model} className='space-y-1.5 py-2.5 text-xs'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='ef-mono flex min-w-0 items-center font-semibold'>
                          <span
                            className='mr-2 inline-block size-2 shrink-0'
                            style={{ backgroundColor: item.color }}
                          />
                          <span className='truncate'>{item.model}</span>
                        </span>
                        <span className='ef-mono shrink-0 font-bold'>
                          {formatQuota(item.quota, quotaPerUnit)}
                        </span>
                      </div>
                      <div className='ef-mono flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ef-ink-2)]'>
                        <span>
                          {item.calls} {pick(lang, '次', 'req')} ({item.pct}%) · {item.tokens.toLocaleString()} tok
                        </span>
                        <span className={`font-bold ${hitColor}`}>
                          {item.cacheRead > 0
                            ? `${pick(lang, '缓存命中', 'Cache')} ${item.cacheHitRate.toFixed(1)}%`
                            : `${pick(lang, '缓存命中', 'Cache')} —`}
                        </span>
                      </div>
                      {item.cacheRead > 0 && (
                        <div className='h-1 w-full bg-[var(--ef-chip)]'>
                          <div
                            className={`h-full ${hitBarColor}`}
                            style={{ width: `${Math.max(2, item.cacheHitRate)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className='hidden w-full overflow-x-auto md:block'>
                <table className='w-full min-w-[500px] text-left text-xs'>
                  <thead>
                    <tr className='border-b border-[var(--ef-rule)] text-[var(--ef-ink-2)]'>
                      <th className='ef-eyebrow pb-2'>{tr(lang, 'colModel')}</th>
                      <th className='ef-eyebrow pb-2'>{pick(lang, '请求', 'Req')}</th>
                      <th className='ef-eyebrow pb-2'>Tokens</th>
                      <th className='ef-eyebrow pb-2 text-right'>{pick(lang, '缓存命中率', 'Cache Hit')}</th>
                      <th className='ef-eyebrow pb-2 text-right'>{tr(lang, 'colCost')}</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-[var(--ef-rule)]'>
                    {(showAllModels ? modelDist.allItems : modelDist.items).map((item) => {
                      const hitColor =
                        item.cacheHitRate >= 70
                          ? 'text-[var(--ef-green)]'
                          : item.cacheRead > 0
                            ? 'text-[var(--ef-blue)]'
                            : 'text-[var(--ef-ink-3)]'
                      return (
                        <tr key={item.model}>
                          <td className='ef-mono py-2 font-semibold'>
                            <span
                              className='mr-2 inline-block size-2'
                              style={{ backgroundColor: item.color }}
                            />
                            {item.model}
                          </td>
                          <td className='ef-mono py-2'>{item.calls} ({item.pct}%)</td>
                          <td className='ef-mono py-2 text-[var(--ef-ink-2)]'>
                            {item.tokens.toLocaleString()}
                          </td>
                          <td
                            className={`ef-mono py-2 text-right font-bold ${hitColor}`}
                            title={pick(
                              lang,
                              `缓存读取 ${item.cacheRead.toLocaleString()} / 总 Token ${item.tokens.toLocaleString()}${item.cacheWrite > 0 ? ` · 写入 ${item.cacheWrite.toLocaleString()}` : ''}`,
                              `Cache read ${item.cacheRead.toLocaleString()} / Total ${item.tokens.toLocaleString()}${item.cacheWrite > 0 ? ` · Write ${item.cacheWrite.toLocaleString()}` : ''}`
                            )}
                          >
                            {item.cacheRead > 0 ? (
                              <div className='leading-tight'>
                                <div>{item.cacheHitRate.toFixed(1)}%</div>
                                <div className='text-[10px] font-normal text-[var(--ef-ink-2)]'>
                                  {item.cacheRead >= 1_000_000
                                    ? `${(item.cacheRead / 1_000_000).toFixed(1)}M`
                                    : item.cacheRead >= 1_000
                                      ? `${(item.cacheRead / 1_000).toFixed(1)}K`
                                      : item.cacheRead}
                                </div>
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className='ef-mono py-2 text-right font-bold'>
                            {formatQuota(item.quota, quotaPerUnit)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Sub-page Previews */}
      <div className='grid grid-cols-1 gap-6 lg:grid-cols-12'>
        <div className='ef-panel lg:col-span-4'>
          <div className='flex items-center justify-between border-b border-[var(--ef-rule)] px-4 py-3'>
            <div className='flex items-center gap-2'>
              <Key className='size-4' />
              <span className='ef-eyebrow text-[var(--ef-ink)]'>{'// RECENT_KEYS'}</span>
            </div>
            <button
              type='button'
              onClick={() => onNavigate('/keys')}
              className='ef-mono text-xs font-bold hover:underline'
            >
              {tr(lang, 'allLink')}
            </button>
          </div>
          <div className='divide-y divide-[var(--ef-rule)]'>
            {loading ? (
              <div className='ef-mono p-5 text-xs text-[var(--ef-ink-2)]'>LOADING...</div>
            ) : tokens.length === 0 ? (
              <div className='ef-hatch p-6 text-center'>
                <div className='ef-mono text-xs text-[var(--ef-ink-2)]'>{tr(lang, 'noKeys')}</div>
                <button
                  type='button'
                  onClick={() => onNavigate('/keys')}
                  className='ef-btn-signal ef-cut-sm mt-3 px-4 py-1.5 text-xs'
                >
                  {tr(lang, 'createNow')}
                </button>
              </div>
            ) : (
              tokens.slice(0, 4).map((tok) => (
                <div key={tok.id} className='flex items-center justify-between gap-2 px-4 py-2.5'>
                  <div className='min-w-0'>
                    <div className='truncate text-xs font-semibold'>{tok.name}</div>
                    <div className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                      {pick(lang, '已用', 'Used')} {formatQuota(tok.used_quota, quotaPerUnit)}
                    </div>
                  </div>
                  <span
                    className={`ef-mono px-1.5 py-0.5 text-[10px] font-bold ${
                      tok.status === 1
                        ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                        : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                    }`}
                  >
                    {tok.status === 1 ? 'ACTIVE' : 'OFF'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className='ef-panel lg:col-span-5'>
          <div className='flex items-center justify-between border-b border-[var(--ef-rule)] px-4 py-3'>
            <span className='ef-eyebrow text-[var(--ef-ink)]'>{'// RECENT_DISPATCH_LOGS'}</span>
            <button
              type='button'
              onClick={() => onNavigate('/logs')}
              className='ef-mono text-xs font-bold hover:underline'
            >
              {tr(lang, 'fullLogs')}
            </button>
          </div>
          {/* Mobile Recent Logs Cards */}
          <div className='divide-y divide-[var(--ef-rule)] md:hidden'>
            {logs.length === 0 ? (
              <div className='ef-mono px-4 py-6 text-center text-xs text-[var(--ef-ink-2)]'>
                {tr(lang, 'noLogs')}
              </div>
            ) : (
              logs.slice(0, 4).map((l) => {
                const { actualRmb, savedRmb } = calcCostSavings(
                  l.quota,
                  quotaPerUnit,
                  status.usd_exchange_rate
                )
                return (
                  <div key={l.id} className='space-y-1 px-4 py-3 text-xs'>
                    <div className='flex items-center justify-between gap-2'>
                      <span className='ef-mono truncate font-bold text-[var(--ef-ink)]'>
                        {l.model_name || '—'}
                      </span>
                      <span className='ef-mono shrink-0 font-extrabold'>
                        {formatQuota(l.quota, quotaPerUnit)}
                      </span>
                    </div>
                    <div className='ef-mono flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ef-ink-2)]'>
                      <span>
                        {l.use_time}s · {formatTime(l.created_at)}
                      </span>
                      {l.quota > 0 && (
                        <span className='text-[var(--ef-green)]'>
                          {formatRmb(actualRmb)} ({pick(lang, `省${formatRmb(savedRmb)}`, `-${formatRmb(savedRmb)}`)})
                        </span>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <div className='hidden overflow-x-auto md:block'>
            <table className='w-full min-w-[580px] text-left text-xs'>
              <thead>
                <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                  <th className='ef-eyebrow px-3 py-2'>{tr(lang, 'colModel')}</th>
                  <th className='ef-eyebrow px-3 py-2'>{tr(lang, 'colDuration')}</th>
                  <th className='ef-eyebrow px-3 py-2'>{tr(lang, 'colCost')}</th>
                  <th className='ef-eyebrow px-3 py-2'>{tr(lang, 'colTime')}</th>
                </tr>
              </thead>
              <tbody className='divide-y divide-[var(--ef-rule)]'>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className='ef-mono px-3 py-6 text-center text-[var(--ef-ink-2)]'>
                      {tr(lang, 'noLogs')}
                    </td>
                  </tr>
                ) : (
                  logs.slice(0, 4).map((l) => {
                    const { actualRmb, officialRmb, savedRmb } = calcCostSavings(
                      l.quota,
                      quotaPerUnit,
                      status.usd_exchange_rate
                    )
                    return (
                      <tr key={l.id}>
                        <td className='ef-mono px-3 py-2 font-semibold'>{l.model_name || '—'}</td>
                        <td className='ef-mono px-3 py-2'>{l.use_time}s</td>
                        <td className='ef-mono px-3 py-2'>
                          <div className='font-bold'>{formatQuota(l.quota, quotaPerUnit)}</div>
                          {l.quota > 0 && (
                            <div className='text-[10px] text-[var(--ef-ink-2)]'>
                              <span>{formatRmb(actualRmb)}</span>
                              <span className='mx-1 line-through opacity-70'>
                                {formatRmb(officialRmb)}
                              </span>
                              <span className='text-[var(--ef-green)]'>
                                {pick(lang, `省${formatRmb(savedRmb)}`, `-${formatRmb(savedRmb)}`)}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className='ef-mono px-3 py-2 text-[var(--ef-ink-2)]'>
                          {formatTime(l.created_at)}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className='ef-panel lg:col-span-3'>
          {isAdmin ? (
            <>
              <div className='flex items-center justify-between border-b border-[var(--ef-rule)] px-4 py-3'>
                <div className='flex items-center gap-2'>
                  <Radio className='size-4' />
                  <span className='ef-eyebrow text-[var(--ef-ink)]'>{'// CHANNELS'}</span>
                </div>
                <button
                  type='button'
                  onClick={() => onNavigate('/admin')}
                  className='ef-mono text-xs font-bold hover:underline'
                >
                  {pick(lang, '调度 →', 'Manage →')}
                </button>
              </div>
              <div className='divide-y divide-[var(--ef-rule)]'>
                {channels.length === 0 ? (
                  <div className='ef-hatch p-5 text-center'>
                    <div className='ef-mono text-xs text-[var(--ef-ink-2)]'>
                      {pick(lang, '暂无上游渠道', 'No upstream channels')}
                    </div>
                    <button
                      type='button'
                      onClick={() => onNavigate('/admin')}
                      className='ef-btn-outline ef-cut-sm mt-3 px-3 py-1 text-xs'
                    >
                      {pick(lang, '去配置渠道', 'Configure')}
                    </button>
                  </div>
                ) : (
                  channels.slice(0, 4).map((c) => (
                    <div key={c.id} className='flex items-center justify-between gap-2 px-4 py-2.5 text-xs'>
                      <span className='truncate font-semibold'>{c.name}</span>
                      <span
                        className={`ef-mono px-1.5 py-0.5 text-[10px] font-bold ${
                          c.status === 1
                            ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                            : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                        }`}
                      >
                        {c.status === 1 ? 'ONLINE' : 'OFF'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <div className='flex items-center justify-between border-b border-[var(--ef-rule)] px-4 py-3'>
                <div className='flex items-center gap-2'>
                  <Box className='size-4' />
                  <span className='ef-eyebrow text-[var(--ef-ink)]'>{'// MODELS'}</span>
                </div>
                <button
                  type='button'
                  onClick={() => onNavigate('/pricing')}
                  className='ef-mono text-xs font-bold hover:underline'
                >
                  {pick(lang, `全部 (${models.length}) →`, `All (${models.length}) →`)}
                </button>
              </div>
              <div className='p-4'>
                {models.length === 0 ? (
                  <div className='ef-mono text-xs text-[var(--ef-ink-2)]'>
                    {pick(lang, '暂未配置可用模型', 'No models enabled')}
                  </div>
                ) : (
                  <div className='space-y-2 text-xs'>
                    {models.slice(0, 3).map((m) => (
                      <div key={m.model_name} className='flex justify-between'>
                        <span className='ef-mono truncate font-semibold'>{m.model_name}</span>
                        <span className='ef-mono text-[var(--ef-ink-2)]'>
                          {m.quota_type === 1 ? `$${m.model_price}` : `×${m.model_ratio}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type='button'
                  onClick={() => onNavigate('/pricing')}
                  className='ef-btn-outline ef-cut-sm mt-4 inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs uppercase'
                >
                  <Box className='size-3.5' />
                  <span>{pick(lang, '查看全部模型定价', 'View Model Pricing')}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Row 4: Constant-width 24-col Token Heatmap (Hour / Day / Week) */}
      <div className='ef-panel ef-assemble p-5' style={{ animationDelay: '260ms' }}>
        <div className='mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ef-rule)] pb-3'>
          <div>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>{'// TOKEN_ACTIVITY_HEATMAP'}</div>
            <div className='mt-0.5 text-xs text-[var(--ef-ink-2)]'>
              {hoveredCell
                ? `${hoveredCell.label} · ${hoveredCell.count.toLocaleString()} Tokens`
                : pick(
                    lang,
                    `全量聚合数据（累计 ${telemetry.totalTokens.toLocaleString()} Tokens）`,
                    `Aggregated volume (${telemetry.totalTokens.toLocaleString()} tokens)`
                  )}
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-3'>
            <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
              {(
                [
                  ['hour', pick(lang, '小时', 'HOUR')],
                  ['day', pick(lang, '天', 'DAY')],
                  ['week', pick(lang, '周', 'WEEK')],
                ] as Array<[HeatmapMode, string]>
              ).map(([m, lbl], idx) => (
                <button
                  key={m}
                  type='button'
                  onClick={() => setHeatmapMode(m)}
                  className={`ef-mono px-3.5 py-1 text-[11px] font-bold uppercase ${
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
              <span>LOW</span>
              <span className='size-2.5 bg-[var(--ef-chip)]' />
              <span className='size-2.5 bg-[var(--ef-blue)]/45' />
              <span className='size-2.5 bg-[var(--ef-blue)]' />
              <span className='size-2.5 bg-[var(--ef-green)]' />
              <span className='size-2.5 bg-[var(--ef-signal)]' />
              <span>HIGH</span>
            </div>
          </div>
        </div>

        <div
          className='grid gap-1.5'
          style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}
        >
          {heatmapCells.map((cell, idx) => (
            <div
              key={`${cell.label}-${idx}`}
              onMouseEnter={() => setHoveredCell(cell)}
              onMouseLeave={() => setHoveredCell(null)}
              title={`${cell.label}: ${cell.count.toLocaleString()} Tokens`}
              className={`aspect-square w-full transition-transform duration-100 hover:scale-110 ${cellColor(cell.count)}`}
            />
          ))}
        </div>
      </div>

      {/* Row 5: Admin Contact WeChat QR */}
      <ContactAdminCard lang={lang} />

      <ContactAdminQrModal
        open={qrModalOpen}
        lang={lang}
        onClose={() => setQrModalOpen(false)}
      />
    </div>
  )
}
