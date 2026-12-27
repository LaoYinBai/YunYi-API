import {
  ChevronDown,
  ChevronUp,
  Download,
  Search,
  Zap,
} from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { EndfieldPagination } from '../EndfieldPagination'
import { EndfieldSelect } from '../EndfieldSelect'

import {
  calcCostSavings,
  exportLogsCsv,
  fetchAuditLogs,
  fetchLogs,
  formatQuota,
  formatRmb,
  formatTime,
  type LogItem,
  type SystemStatus,
  type UserInfo,
} from '../api'
import { pick, tr, type Lang } from '../i18n'

interface LogsPageProps {
  user: UserInfo
  status: SystemStatus
  lang: Lang
}

interface AuditItem {
  id: number
  created_at: number
  username?: string
  action?: string
  target_type?: string
  content?: string
}

type DateRangeKey = 'all' | 'today' | '7d' | '30d'

const LOG_TYPE_LABELS: Record<number, { zh: string; en: string; cls: string }> = {
  1: { zh: '充值', en: 'TOPUP', cls: 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]' },
  2: { zh: '消费', en: 'CONSUME', cls: 'bg-[var(--ef-blue)]/15 text-[var(--ef-blue)]' },
  3: { zh: '管理', en: 'MANAGE', cls: 'bg-[var(--ef-signal)]/20 text-[var(--ef-ink)]' },
  4: { zh: '系统', en: 'SYSTEM', cls: 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]' },
  5: { zh: '错误', en: 'ERROR', cls: 'bg-[var(--ef-red)]/15 text-[var(--ef-red)]' },
}

function getRangeTimestamps(range: DateRangeKey): {
  startTimestamp?: number
  endTimestamp?: number
} {
  if (range === 'all') return {}
  const now = Math.floor(Date.now() / 1000)
  if (range === 'today') {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return { startTimestamp: Math.floor(d.getTime() / 1000), endTimestamp: now }
  }
  if (range === '7d') return { startTimestamp: now - 7 * 86400, endTimestamp: now }
  return { startTimestamp: now - 30 * 86400, endTimestamp: now }
}

interface LogCacheMeta {
  cacheTokens: number
  cacheCreationTokens: number
  cacheRatio: number | null
}

function parseLogCacheMeta(other?: string): LogCacheMeta {
  if (!other) return { cacheTokens: 0, cacheCreationTokens: 0, cacheRatio: null }
  try {
    const parsed = JSON.parse(other) as Record<string, unknown>
    const cacheTokens = Math.max(0, Number(parsed.cache_tokens || 0) || 0)
    const cacheCreationTokens = Math.max(0, Number(parsed.cache_creation_tokens || 0) || 0)
    const cacheRatio =
      typeof parsed.cache_ratio === 'number' && Number.isFinite(parsed.cache_ratio)
        ? parsed.cache_ratio
        : null
    return { cacheTokens, cacheCreationTokens, cacheRatio }
  } catch {
    return { cacheTokens: 0, cacheCreationTokens: 0, cacheRatio: null }
  }
}

function formatCompactTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}k`
  return value.toLocaleString('en-US')
}

export function LogsPage({ user, status, lang }: LogsPageProps) {
  const isAdmin = user.role >= 10
  const [subTab, setSubTab] = useState<'usage' | 'audit'>('usage')
  const [scopeAll, setScopeAll] = useState(isAdmin)
  const [logs, setLogs] = useState<LogItem[]>([])
  const [audits, setAudits] = useState<AuditItem[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const pageSize = 20
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const [modelFilter, setModelFilter] = useState('')
  const [tokenFilter, setTokenFilter] = useState('')
  const [userFilter, setUserFilter] = useState(() =>
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('username') || ''
      : ''
  )
  const [channelFilter, setChannelFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState<number>(0)
  const [dateRange, setDateRange] = useState<DateRangeKey>('all')

  const quotaPerUnit = status.quota_per_unit || 500000
  const useAdminEndpoint = isAdmin && scopeAll
  const didMountFiltersRef = useRef(false)
  const reqSeqRef = useRef(0)

  const buildFilterParams = () => {
    const { startTimestamp, endTimestamp } = getRangeTimestamps(dateRange)
    const chanNum = Number(channelFilter)
    return {
      model: modelFilter.trim() || undefined,
      username: useAdminEndpoint && userFilter.trim() ? userFilter.trim() : undefined,
      tokenName: tokenFilter.trim() || undefined,
      type: typeFilter || undefined,
      channel:
        useAdminEndpoint && channelFilter.trim() && Number.isFinite(chanNum) && chanNum > 0
          ? chanNum
          : undefined,
      startTimestamp,
      endTimestamp,
    }
  }

  const load = async (targetPage = page) => {
    const seq = ++reqSeqRef.current
    setLoading(true)
    try {
      if (subTab === 'usage') {
        const res = await fetchLogs(useAdminEndpoint, {
          page: targetPage,
          size: pageSize,
          ...buildFilterParams(),
        })
        if (seq !== reqSeqRef.current) return
        const list = res?.data?.items ?? res?.data ?? []
        const items = Array.isArray(list) ? list : []
        setLogs(items)
        setTotal(typeof res?.data?.total === 'number' ? res.data.total : items.length)
      } else {
        const res = await fetchAuditLogs(useAdminEndpoint, targetPage, pageSize)
        if (seq !== reqSeqRef.current) return
        const list = res?.data?.items ?? res?.data ?? []
        const items = Array.isArray(list) ? list : []
        setAudits(items)
        setTotal(typeof res?.data?.total === 'number' ? res.data.total : items.length)
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    void load(page)
  }, [subTab, page, scopeAll, typeFilter, dateRange])

  useEffect(() => {
    if (!didMountFiltersRef.current) {
      didMountFiltersRef.current = true
      return
    }
    if (subTab !== 'usage') return
    const timer = window.setTimeout(() => {
      if (page !== 1) {
        setPage(1)
      } else {
        void load(1)
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [modelFilter, tokenFilter, userFilter, channelFilter])

  const handleSearch = () => {
    setPage(1)
    void load(1)
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const blob = await exportLogsCsv(useAdminEndpoint, buildFilterParams())
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `yunyi-logs-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }

  const colCount = useAdminEndpoint ? 9 : 8

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 05 · TELEMETRY_LOGS'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {tr(lang, 'logsTitle')}
          </h1>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          {isAdmin && (
            <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel)]'>
              <button
                type='button'
                onClick={() => {
                  setPage(1)
                  setScopeAll(true)
                }}
                className={`ef-mono px-3 py-2 text-xs font-bold uppercase ${
                  scopeAll
                    ? 'bg-[var(--ef-ink)] text-[var(--ef-paper)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, '全站', 'GLOBAL')}
              </button>
              <button
                type='button'
                onClick={() => {
                  setPage(1)
                  setScopeAll(false)
                }}
                className={`ef-mono border-l border-[var(--ef-rule)] px-3 py-2 text-xs font-bold uppercase ${
                  !scopeAll
                    ? 'bg-[var(--ef-ink)] text-[var(--ef-paper)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, '仅自己', 'SELF')}
              </button>
            </div>
          )}

          {/* Secondary Sub-Menu */}
          <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel)]'>
            <button
              type='button'
              onClick={() => {
                setPage(1)
                setSubTab('usage')
              }}
              className={`ef-mono px-4 py-2 text-xs font-bold uppercase ${
                subTab === 'usage'
                  ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              }`}
            >
              {tr(lang, 'tabUsageLogs')}
            </button>
            <button
              type='button'
              onClick={() => {
                setPage(1)
                setSubTab('audit')
              }}
              className={`ef-mono border-l border-[var(--ef-rule)] px-4 py-2 text-xs font-bold uppercase ${
                subTab === 'audit'
                  ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              }`}
            >
              {tr(lang, 'tabAuditLogs')}
            </button>
          </div>
        </div>
      </div>

      {subTab === 'usage' && (
        <div className='ef-panel space-y-3 p-4'>
          <div className='grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6'>
            <div className='relative'>
              <Search className='pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--ef-ink-2)]' />
              <input
                type='text'
                className='ef-input ef-mono pl-9'
                placeholder={tr(lang, 'filterModelPh')}
                value={modelFilter}
                onChange={(e) => setModelFilter(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>

            <input
              type='text'
              className='ef-input ef-mono'
              placeholder={pick(lang, '按密钥名称过滤...', 'Filter by key name...')}
              value={tokenFilter}
              onChange={(e) => setTokenFilter(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />

            {useAdminEndpoint && (
              <>
                <input
                  type='text'
                  className='ef-input ef-mono'
                  placeholder={pick(lang, '按用户名 / 备注过滤...', 'Filter by username / remark...')}
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
                <input
                  type='number'
                  className='ef-input ef-mono'
                  placeholder={pick(lang, '渠道 ID', 'Channel ID')}
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
              </>
            )}

            <EndfieldSelect
              value={String(typeFilter)}
              onValueChange={(v) => {
                setPage(1)
                setTypeFilter(Number(v))
              }}
              options={[
                { value: '0', label: pick(lang, '全部类型', 'All Types') },
                { value: '2', label: pick(lang, '消费记录', 'Consume') },
                { value: '1', label: pick(lang, '充值记录', 'Top-up') },
                { value: '3', label: pick(lang, '管理操作', 'Manage') },
                { value: '4', label: pick(lang, '系统日志', 'System') },
                { value: '5', label: pick(lang, '调用错误', 'Error') },
              ]}
            />

            <EndfieldSelect
              value={dateRange}
              onValueChange={(v) => {
                setPage(1)
                setDateRange(v as DateRangeKey)
              }}
              options={[
                { value: 'all', label: pick(lang, '全部时间', 'All Time') },
                { value: 'today', label: pick(lang, '今天', 'Today') },
                { value: '7d', label: pick(lang, '近 7 天', 'Last 7 Days') },
                { value: '30d', label: pick(lang, '近 30 天', 'Last 30 Days') },
              ]}
            />
          </div>

          <div className='flex flex-wrap items-center justify-between gap-2'>
            <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
              {pick(lang, '点击任意记录行可展开详情与报错内容', 'Click any row to inspect details & error payload')}
            </span>
            <div className='flex gap-2'>
              <button
                type='button'
                disabled={exporting}
                onClick={() => void handleExport()}
                className='ef-btn-outline inline-flex h-9 items-center gap-1.5 px-3.5 text-xs uppercase'
              >
                <Download className='size-3.5' />
                <span>{exporting ? 'EXPORTING...' : pick(lang, '导出 CSV', 'Export CSV')}</span>
              </button>
              <button
                type='button'
                onClick={handleSearch}
                className='ef-btn-ink ef-cut-sm h-9 px-4 text-xs uppercase'
              >
                {tr(lang, 'searchBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className='ef-panel overflow-x-auto'>
        {subTab === 'usage' && (() => {
          let totalPrompt = 0
          let totalCacheRead = 0
          let totalCacheWrite = 0
          for (const item of logs) {
            if (item.type !== 2) continue
            const cm = parseLogCacheMeta(item.other)
            totalPrompt += Math.max(0, Number(item.prompt_tokens || 0))
            totalCacheRead += cm.cacheTokens
            totalCacheWrite += cm.cacheCreationTokens
          }
          if (totalPrompt <= 0 || (totalCacheRead <= 0 && totalCacheWrite <= 0)) return null
          const rate = Math.min(100, (totalCacheRead / totalPrompt) * 100)
          return (
            <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 px-4 py-2 text-[11px]'>
              <span className='inline-flex items-center gap-1.5 font-bold text-[var(--ef-blue)]'>
                <Zap className='size-3.5 shrink-0' />
                <span>
                  {pick(
                    lang,
                    `本页缓存命中率 ${rate.toFixed(1)}%`,
                    `Page cache hit rate ${rate.toFixed(1)}%`
                  )}
                </span>
              </span>
              <span className='ef-mono text-[var(--ef-ink-2)]'>
                {pick(
                  lang,
                  `命中 ${formatCompactTokens(totalCacheRead)} / 输入 ${formatCompactTokens(totalPrompt)}${totalCacheWrite > 0 ? ` · 写入 ${formatCompactTokens(totalCacheWrite)}` : ''}`,
                  `Read ${formatCompactTokens(totalCacheRead)} / Prompt ${formatCompactTokens(totalPrompt)}${totalCacheWrite > 0 ? ` · Write ${formatCompactTokens(totalCacheWrite)}` : ''}`
                )}
              </span>
            </div>
          )
        })()}
        {subTab === 'usage' ? (
          <>
          {/* Mobile Usage Log Cards */}
          <div className='divide-y divide-[var(--ef-rule)] md:hidden'>
            {loading ? (
              <div className='ef-mono px-4 py-8 text-center text-xs text-[var(--ef-ink-2)]'>
                LOADING_LOGS...
              </div>
            ) : logs.length === 0 ? (
              <div className='ef-mono px-4 py-10 text-center text-xs text-[var(--ef-ink-2)]'>
                {tr(lang, 'noLogs')}
              </div>
            ) : (
              logs.map((l) => {
                const expanded = expandedId === l.id
                const meta = parseLogCacheMeta(l.other)
                const { actualRmb, savedRmb } = calcCostSavings(
                  l.quota,
                  quotaPerUnit,
                  status.usd_exchange_rate
                )
                return (
                  <div key={l.id} className='p-3.5 text-xs'>
                    <button
                      type='button'
                      onClick={() => setExpandedId(expanded ? null : l.id)}
                      className='w-full space-y-1.5 text-left'
                    >
                      <div className='flex items-start justify-between gap-2'>
                        <span className='ef-mono min-w-0 truncate font-bold text-[var(--ef-ink)]'>
                          {l.model_name || '—'}
                        </span>
                        <span className='ef-mono shrink-0 font-extrabold text-[var(--ef-ink)]'>
                          {formatQuota(l.quota, quotaPerUnit)}
                        </span>
                      </div>
                      {useAdminEndpoint && (l.username || l.user_remark) && (
                        <div className='flex flex-wrap items-center gap-1.5 text-[11px]'>
                          <span className='ef-mono text-[var(--ef-ink-2)]'>{l.username || '—'}</span>
                          {l.user_remark && (
                            <span className='border border-[var(--ef-signal)]/40 bg-[var(--ef-signal)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ef-ink)]'>
                              {l.user_remark}
                            </span>
                          )}
                        </div>
                      )}
                      <div className='ef-mono flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ef-ink-2)]'>
                        <span>
                          {l.use_time}s · {formatTime(l.created_at)}
                        </span>
                        <span>
                          {formatCompactTokens(l.prompt_tokens)}→{formatCompactTokens(l.completion_tokens)}
                          {meta.cacheTokens > 0 ? ` · C:${formatCompactTokens(meta.cacheTokens)}` : ''}
                        </span>
                      </div>
                      {l.type === 2 && l.quota > 0 && (
                        <div className='ef-mono text-[11px] text-[var(--ef-green)]'>
                          {formatRmb(actualRmb)} ({pick(lang, `省${formatRmb(savedRmb)}`, `-${formatRmb(savedRmb)}`)})
                        </div>
                      )}
                    </button>
                    {expanded && (
                      <div className='mt-2.5 space-y-1.5 border-t border-[var(--ef-rule)] pt-2.5 text-[11px]'>
                        <div className='ef-mono flex flex-wrap gap-x-3 gap-y-1 text-[var(--ef-ink-2)]'>
                          {useAdminEndpoint && (
                            <span>
                              {pick(lang, '用户', 'User')}: {l.username || '—'}
                              {l.user_remark ? ` (${l.user_remark})` : ''}
                            </span>
                          )}
                          <span>{pick(lang, '密钥', 'Key')}: {l.token_name || '—'}</span>
                          {useAdminEndpoint && l.channel ? <span>ch#{l.channel}</span> : null}
                        </div>
                        {l.content && (
                          <div className='break-all text-[var(--ef-ink)]'>{l.content}</div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
          <table className='hidden w-full min-w-[780px] text-left text-xs md:table'>
            <thead>
              <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                <th className='w-8 px-2 py-3' />
                <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colTime')}</th>
                <th className='ef-eyebrow px-3 py-3'>{pick(lang, '类型', 'TYPE')}</th>
                {useAdminEndpoint && (
                  <th className='ef-eyebrow px-3 py-3'>{pick(lang, '用户 / 备注', 'USER / REMARK')}</th>
                )}
                <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colKey')}</th>
                <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colModel')}</th>
                <th className='ef-eyebrow px-3 py-3'>Prompt / Completion</th>
                <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colDuration')}</th>
                <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colCost')}</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-[var(--ef-rule)]'>
              {loading ? (
                <tr>
                  <td colSpan={colCount} className='ef-mono px-4 py-8 text-center text-[var(--ef-ink-2)]'>
                    LOADING_LOGS...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={colCount} className='ef-mono px-4 py-10 text-center text-[var(--ef-ink-2)]'>
                    {tr(lang, 'noLogs')}
                  </td>
                </tr>
              ) : (
                logs.map((l) => {
                  const expanded = expandedId === l.id
                  const badge = LOG_TYPE_LABELS[l.type] || {
                    zh: `T${l.type}`,
                    en: `T${l.type}`,
                    cls: 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]',
                  }
                  const { actualRmb, officialRmb, savedRmb, fx } = calcCostSavings(
                    l.quota,
                    quotaPerUnit,
                    status.usd_exchange_rate
                  )
                  const showSavings = l.type === 2 && l.quota > 0
                  const cacheMeta = parseLogCacheMeta(l.other)
                  const cacheHitRate =
                    l.prompt_tokens > 0 && cacheMeta.cacheTokens > 0
                      ? Math.min(100, (cacheMeta.cacheTokens / l.prompt_tokens) * 100)
                      : 0
                  return (
                    <Fragment key={l.id}>
                      <tr
                        onClick={() => setExpandedId(expanded ? null : l.id)}
                        className='cursor-pointer hover:bg-[var(--ef-panel-muted)]/60'
                      >
                        <td className='px-2 py-2.5 text-[var(--ef-ink-2)]'>
                          {expanded ? (
                            <ChevronUp className='size-3.5' />
                          ) : (
                            <ChevronDown className='size-3.5' />
                          )}
                        </td>
                        <td className='ef-mono px-3 py-2.5 text-[var(--ef-ink-2)]'>
                          {formatTime(l.created_at)}
                        </td>
                        <td className='px-3 py-2.5'>
                          <span className={`ef-mono px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                            {lang === 'zh' ? badge.zh : badge.en}
                          </span>
                        </td>
                        {useAdminEndpoint && (
                          <td className='px-3 py-2.5'>
                            <div className='ef-mono'>{l.username || '—'}</div>
                            {l.user_remark && (
                              <div className='mt-0.5 inline-block border border-[var(--ef-signal)]/40 bg-[var(--ef-signal)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ef-ink)]'>
                                {l.user_remark}
                              </div>
                            )}
                          </td>
                        )}
                        <td className='px-3 py-2.5'>{l.token_name || '—'}</td>
                        <td className='ef-mono px-3 py-2.5 font-bold'>{l.model_name || '—'}</td>
                        <td className='ef-mono px-3 py-2.5'>
                          <div>
                            {l.prompt_tokens} / {l.completion_tokens}
                          </div>
                          {(cacheMeta.cacheTokens > 0 || cacheMeta.cacheCreationTokens > 0) && (
                            <div className='mt-1 flex flex-wrap items-center gap-1'>
                              {cacheMeta.cacheTokens > 0 && (
                                <span
                                  className='inline-flex items-center gap-1 border border-[var(--ef-blue)]/35 bg-[var(--ef-blue)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-blue)]'
                                  title={pick(
                                    lang,
                                    `缓存命中 ${cacheMeta.cacheTokens.toLocaleString('en-US')} tokens${cacheMeta.cacheRatio !== null ? `，缓存倍率 ×${cacheMeta.cacheRatio}` : ''}`,
                                    `Cache read ${cacheMeta.cacheTokens.toLocaleString('en-US')} tokens${cacheMeta.cacheRatio !== null ? `, ratio ×${cacheMeta.cacheRatio}` : ''}`
                                  )}
                                >
                                  <Zap className='size-2.5 shrink-0' />
                                  <span>
                                    {`${cacheMeta.cacheTokens.toLocaleString('en-US')} · ${cacheHitRate.toFixed(1)}%`}
                                  </span>
                                </span>
                              )}
                              {cacheMeta.cacheCreationTokens > 0 && (
                                <span className='border border-[var(--ef-rule)] bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px] text-[var(--ef-ink-2)]'>
                                  {pick(
                                    lang,
                                    `写 ${cacheMeta.cacheCreationTokens.toLocaleString('en-US')}`,
                                    `W ${cacheMeta.cacheCreationTokens.toLocaleString('en-US')}`
                                  )}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className='ef-mono px-3 py-2.5'>{l.use_time}s</td>
                        <td className='ef-mono px-3 py-2.5'>
                          <div className='font-bold'>{formatQuota(l.quota, quotaPerUnit)}</div>
                          {showSavings && (
                            <div className='mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]'>
                              <span className='text-[var(--ef-ink)]'>
                                {pick(lang, '实付', 'Paid')} {formatRmb(actualRmb)}
                              </span>
                              <span className='text-[var(--ef-ink-2)] line-through'>
                                {formatRmb(officialRmb)}
                              </span>
                              <span className='bg-[var(--ef-green)]/15 px-1 font-bold text-[var(--ef-green)]'>
                                {pick(lang, `省 ${formatRmb(savedRmb)}`, `-${formatRmb(savedRmb)}`)}
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                      {expanded && (
                        <tr className='bg-[var(--ef-panel-muted)]/50'>
                          <td colSpan={colCount} className='px-5 py-3'>
                            <div className='grid grid-cols-1 gap-3 text-xs sm:grid-cols-4'>
                              <div>
                                <div className='ef-eyebrow text-[10px]'>GROUP</div>
                                <div className='ef-mono mt-0.5'>{l.group || 'default'}</div>
                              </div>
                              <div>
                                <div className='ef-eyebrow text-[10px]'>STREAM</div>
                                <div className='ef-mono mt-0.5'>
                                  {l.is_stream ? 'SSE_STREAM' : 'STANDARD'}
                                </div>
                              </div>
                              {(cacheMeta.cacheTokens > 0 || cacheMeta.cacheRatio !== null) && (
                                <div>
                                  <div className='ef-eyebrow text-[10px]'>
                                    {pick(lang, '缓存命中 (CACHE READ)', 'CACHE READ')}
                                  </div>
                                  <div className='ef-mono mt-0.5 inline-flex flex-wrap items-center gap-1.5 font-bold text-[var(--ef-blue)]'>
                                    <Zap className='size-3 shrink-0' />
                                    <span>
                                      {`${cacheMeta.cacheTokens.toLocaleString('en-US')} tokens`}
                                      {cacheMeta.cacheTokens > 0 ? ` (${cacheHitRate.toFixed(1)}%)` : ''}
                                    </span>
                                    {cacheMeta.cacheRatio !== null && (
                                      <span className='border border-[var(--ef-blue)]/35 bg-[var(--ef-blue)]/10 px-1 py-0.5 text-[10px]'>
                                        {`×${cacheMeta.cacheRatio}`}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                              {cacheMeta.cacheCreationTokens > 0 && (
                                <div>
                                  <div className='ef-eyebrow text-[10px]'>
                                    {pick(lang, '缓存写入 (CACHE WRITE)', 'CACHE WRITE')}
                                  </div>
                                  <div className='ef-mono mt-0.5'>
                                    {`${cacheMeta.cacheCreationTokens.toLocaleString('en-US')} tokens`}
                                  </div>
                                </div>
                              )}
                              {showSavings && (
                                <div>
                                  <div className='ef-eyebrow text-[10px]'>
                                    {pick(lang, `实际支出对比 (1:${fx})`, `COST VS OFFICIAL (1:${fx})`)}
                                  </div>
                                  <div className='ef-mono mt-0.5 text-[11px]'>
                                    <span>{pick(lang, '实付 ', 'Paid ')}{formatRmb(actualRmb)}</span>
                                    <span className='mx-1.5 text-[var(--ef-ink-2)] line-through'>
                                      {formatRmb(officialRmb)}
                                    </span>
                                    <span className='font-bold text-[var(--ef-green)]'>
                                      {pick(lang, `节省 ${formatRmb(savedRmb)}`, `Saved ${formatRmb(savedRmb)}`)}
                                    </span>
                                  </div>
                                </div>
                              )}
                              {useAdminEndpoint && (
                                <div>
                                  <div className='ef-eyebrow text-[10px]'>CHANNEL</div>
                                  <div className='ef-mono mt-0.5'>
                                    {l.channel ? `#${l.channel}` : '—'}
                                    {l.channel_name ? ` (${l.channel_name})` : ''}
                                  </div>
                                </div>
                              )}
                              <div>
                                <div className='ef-eyebrow text-[10px]'>LOG_ID</div>
                                <div className='ef-mono mt-0.5'>#{l.id}</div>
                              </div>
                            </div>
                            {l.content && (
                              <div className='mt-3 border-t border-[var(--ef-rule)] pt-2.5'>
                                <div className='ef-eyebrow text-[10px]'>CONTENT // DETAIL</div>
                                <pre className='ef-mono mt-1 whitespace-pre-wrap break-all text-[11px] text-[var(--ef-ink-2)]'>
                                  {l.content}
                                </pre>
                              </div>
                            )}
                            {l.other && (
                              <div className='mt-2 border-t border-[var(--ef-rule)] pt-2'>
                                <div className='ef-eyebrow text-[10px]'>METADATA</div>
                                <pre className='ef-mono mt-1 whitespace-pre-wrap break-all text-[11px] text-[var(--ef-ink-2)]'>
                                  {l.other}
                                </pre>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
          </>
        ) : (
          <>
          {/* Mobile Audit Log Cards */}
          <div className='divide-y divide-[var(--ef-rule)] md:hidden'>
            {loading ? (
              <div className='ef-mono px-4 py-8 text-center text-xs text-[var(--ef-ink-2)]'>
                LOADING_AUDIT...
              </div>
            ) : audits.length === 0 ? (
              <div className='ef-mono px-4 py-10 text-center text-xs text-[var(--ef-ink-2)]'>
                {pick(lang, '暂无审计记录', 'No audit logs yet')}
              </div>
            ) : (
              audits.map((a) => (
                <div key={a.id} className='space-y-1 p-3.5 text-xs'>
                  <div className='flex items-center justify-between gap-2'>
                    <span className='ef-mono font-bold text-[var(--ef-ink)]'>{a.action || '—'}</span>
                    <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>{a.username || '—'}</span>
                  </div>
                  <div className='break-all text-[var(--ef-ink-2)]'>{a.content || '—'}</div>
                  <div className='ef-mono text-[11px] text-[var(--ef-ink-3)]'>{formatTime(a.created_at)}</div>
                </div>
              ))
            )}
          </div>
          <table className='hidden w-full min-w-[600px] text-left text-xs md:table'>
            <thead>
              <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                <th className='ef-eyebrow px-4 py-3'>{tr(lang, 'colTime')}</th>
                <th className='ef-eyebrow px-4 py-3'>{pick(lang, '操作者', 'Actor')}</th>
                <th className='ef-eyebrow px-4 py-3'>{pick(lang, '动作', 'Action')}</th>
                <th className='ef-eyebrow px-4 py-3'>{pick(lang, '详情', 'Detail')}</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-[var(--ef-rule)]'>
              {loading ? (
                <tr>
                  <td colSpan={4} className='ef-mono px-4 py-8 text-center text-[var(--ef-ink-2)]'>
                    LOADING_AUDIT...
                  </td>
                </tr>
              ) : audits.length === 0 ? (
                <tr>
                  <td colSpan={4} className='ef-mono px-4 py-10 text-center text-[var(--ef-ink-2)]'>
                    {pick(lang, '暂无审计记录', 'No audit logs yet')}
                  </td>
                </tr>
              ) : (
                audits.map((a) => (
                  <tr key={a.id} className='hover:bg-[var(--ef-panel-muted)]/60'>
                    <td className='ef-mono px-4 py-2.5 text-[var(--ef-ink-2)]'>
                      {formatTime(a.created_at)}
                    </td>
                    <td className='ef-mono px-4 py-2.5'>{a.username || '—'}</td>
                    <td className='ef-mono px-4 py-2.5 font-bold'>{a.action || '—'}</td>
                    <td className='px-4 py-2.5'>{a.content || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </>
        )}
      </div>

      <EndfieldPagination
        page={page}
        totalPages={Math.max(1, Math.ceil(total / pageSize))}
        totalItems={total}
        summaryText={
          total > 0
            ? pick(
                lang,
                `共 ${total.toLocaleString('en-US')} 条`,
                `${total.toLocaleString('en-US')} records`
              )
            : undefined
        }
        loading={loading}
        lang={lang}
        onPageChange={(next) => setPage(next)}
      />
    </div>
  )
}
