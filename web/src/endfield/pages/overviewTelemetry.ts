import type { LogItem, QuotaDataItem, TokenItem } from '../api'
import { pick, type Lang } from '../i18n'

export type TimeRangeKey = 'today' | '7d' | '30d' | 'all'
export type ModelSortKey = 'quota' | 'calls' | 'tokens'
export type HeatmapMode = 'hour' | 'day' | 'week'

export const DONUT_COLORS = [
  '#38bdf8',
  '#00ffa2',
  '#fffa00',
  '#fb923c',
  '#a78bfa',
  '#f472b6',
  '#22d3ee',
  '#34d399',
  '#fb7185',
  '#94a3b8',
]

const DAY_MS = 86_400_000

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function fmtShortDate(d: Date): string {
  return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`
}

function startOfLocalDay(ms: number): number {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

export function detectPlatform(
  modelName: string,
  lang: Lang = 'zh'
): { id: string; name: string; color: string } {
  const m = (modelName || '').toLowerCase()
  if (m.includes('claude') || m.includes('anthropic')) {
    return { id: 'claude', name: 'Claude', color: '#00ffa2' }
  }
  if (
    m.includes('gpt') ||
    m.includes('o1') ||
    m.includes('o3') ||
    m.includes('o4') ||
    m.includes('openai') ||
    m.includes('dall-e') ||
    m.includes('sora') ||
    m.includes('chatgpt') ||
    m.includes('codex')
  ) {
    return { id: 'openai', name: 'OpenAI', color: '#38bdf8' }
  }
  if (
    m.includes('gemini') ||
    m.includes('google') ||
    m.includes('imagen') ||
    m.includes('veo') ||
    m.includes('nano-banana') ||
    m.includes('banana')
  ) {
    return { id: 'gemini', name: 'Gemini', color: '#fb923c' }
  }
  if (m.includes('deepseek')) {
    return { id: 'deepseek', name: 'DeepSeek', color: '#a78bfa' }
  }
  if (m.includes('qwen') || m.includes('qwq')) {
    return { id: 'qwen', name: lang === 'zh' ? '通义千问' : 'Qwen', color: '#fffa00' }
  }
  if (m.includes('glm') || m.includes('chatglm')) {
    return { id: 'glm', name: lang === 'zh' ? '智谱 GLM' : 'GLM', color: '#f472b6' }
  }
  if (m.includes('doubao') || m.includes('seed')) {
    return { id: 'doubao', name: lang === 'zh' ? '豆包' : 'Doubao', color: '#22d3ee' }
  }
  if (m.includes('hunyuan')) {
    return { id: 'hunyuan', name: lang === 'zh' ? '腾讯混元' : 'Hunyuan', color: '#60a5fa' }
  }
  if (m.includes('kimi') || m.includes('moonshot')) {
    return { id: 'kimi', name: 'Kimi', color: '#34d399' }
  }
  if (m.includes('minimax')) {
    return { id: 'minimax', name: 'MiniMax', color: '#fb7185' }
  }
  if (m.includes('grok')) {
    return { id: 'grok', name: 'Grok', color: '#e2e8f0' }
  }
  return { id: 'other', name: lang === 'zh' ? '其他模型' : 'Other', color: '#94a3b8' }
}

export function filterUserTokens(tokens: TokenItem[]): TokenItem[] {
  return tokens.filter((t) => !(t.name || '').startsWith('__'))
}

export function filterQuotaRowsByRange(
  rows: QuotaDataItem[],
  range: TimeRangeKey,
  nowMs = Date.now()
): QuotaDataItem[] {
  if (range === 'all') return rows
  const todayStart = startOfLocalDay(nowMs)
  const minMs =
    range === 'today'
      ? todayStart
      : range === '7d'
        ? todayStart - 6 * DAY_MS
        : todayStart - 29 * DAY_MS
  return rows.filter((r) => (r.created_at || 0) * 1000 >= minMs)
}

export function buildOverviewMetrics(
  allRows: QuotaDataItem[],
  rangeRows: QuotaDataItem[],
  logs: LogItem[],
  userQuota: number,
  nowMs = Date.now()
) {
  const sum = (items: QuotaDataItem[]) => {
    let totalTokens = 0
    let totalCalls = 0
    let totalQuota = 0
    let cacheRead = 0
    let cacheCreation = 0
    for (const q of items) {
      totalTokens += q.token_used || 0
      totalCalls += q.count || 0
      totalQuota += q.quota || 0
      cacheRead += q.cache_read_tokens || 0
      cacheCreation += q.cache_creation_tokens || 0
    }
    const nonCacheTokens = Math.max(0, totalTokens - cacheRead - cacheCreation)
    const cacheHitRate =
      totalTokens > 0 && cacheRead > 0 ? Math.min(100, (cacheRead / totalTokens) * 100) : 0
    return { totalTokens, totalCalls, totalQuota, cacheRead, cacheCreation, nonCacheTokens, cacheHitRate }
  }

  const current = sum(rangeRows)
  const today = sum(filterQuotaRowsByRange(allRows, 'today', nowMs))
  const recent7d = sum(filterQuotaRowsByRange(allRows, '7d', nowMs))
  const allTime = sum(allRows)

  const avgDaily7dQuota = recent7d.totalQuota / 7
  const estimatedDaysLeft =
    avgDaily7dQuota > 0 && userQuota > 0 ? Math.max(1, Math.round(userQuota / avgDaily7dQuota)) : null

  let totalTime = 0
  let recentErrorCount = 0
  let recentSuccessCount = 0
  for (const l of logs) {
    totalTime += l.use_time || 0
    if (l.type === 5) {
      recentErrorCount += 1
    } else {
      recentSuccessCount += 1
    }
  }
  const avgLatency = logs.length > 0 ? (totalTime / logs.length).toFixed(1) : '0.0'

  return {
    ...current,
    todayQuota: today.totalQuota,
    todayCalls: today.totalCalls,
    todayTokens: today.totalTokens,
    allTimeQuota: allTime.totalQuota,
    allTimeCalls: allTime.totalCalls,
    allTimeTokens: allTime.totalTokens,
    estimatedDaysLeft,
    avgLatency,
    latencySampleCount: logs.length,
    recentErrorCount,
    recentSuccessCount,
  }
}

export function buildPlatformSplit(
  rangeRows: QuotaDataItem[],
  allRows: QuotaDataItem[],
  lang: Lang = 'zh',
  nowMs = Date.now()
) {
  const todayRows = filterQuotaRowsByRange(allRows, 'today', nowMs)
  const todayMap = new Map<string, number>()
  for (const q of todayRows) {
    const p = detectPlatform(q.model_name, lang)
    todayMap.set(p.id, (todayMap.get(p.id) || 0) + (q.quota || 0))
  }

  const map = new Map<
    string,
    { id: string; name: string; color: string; calls: number; tokens: number; quota: number; todayQuota: number }
  >()
  for (const q of rangeRows) {
    const p = detectPlatform(q.model_name, lang)
    const prev = map.get(p.id) || {
      id: p.id,
      name: p.name,
      color: p.color,
      calls: 0,
      tokens: 0,
      quota: 0,
      todayQuota: todayMap.get(p.id) || 0,
    }
    prev.calls += q.count || 0
    prev.tokens += q.token_used || 0
    prev.quota += q.quota || 0
    map.set(p.id, prev)
  }
  return Array.from(map.values()).sort((a, b) => b.quota - a.quota || b.calls - a.calls || b.tokens - a.tokens)
}

export interface ModelDistItem {
  model: string
  calls: number
  tokens: number
  quota: number
  cacheRead: number
  cacheWrite: number
  color: string
  pct: number
  pctLabel: string
  cacheHitRate: number
}

export function buildModelDistribution(
  rangeRows: QuotaDataItem[],
  sortBy: ModelSortKey = 'quota',
  topLimit = 10
) {
  const map = new Map<
    string,
    {
      model: string
      calls: number
      tokens: number
      quota: number
      cacheRead: number
      cacheWrite: number
    }
  >()
  let sumCalls = 0
  let sumQuota = 0
  let sumTokens = 0
  for (const q of rangeRows) {
    const name = q.model_name || 'unknown'
    const prev = map.get(name) || {
      model: name,
      calls: 0,
      tokens: 0,
      quota: 0,
      cacheRead: 0,
      cacheWrite: 0,
    }
    prev.calls += q.count || 0
    prev.tokens += q.token_used || 0
    prev.quota += q.quota || 0
    prev.cacheRead += q.cache_read_tokens || 0
    prev.cacheWrite += q.cache_creation_tokens || 0
    map.set(name, prev)
    sumCalls += q.count || 0
    sumQuota += q.quota || 0
    sumTokens += q.token_used || 0
  }

  const allItems: ModelDistItem[] = Array.from(map.values())
    .sort((a, b) => {
      if (sortBy === 'calls') return b.calls - a.calls || b.quota - a.quota
      if (sortBy === 'tokens') return b.tokens - a.tokens || b.calls - a.calls
      return b.quota - a.quota || b.calls - a.calls || b.tokens - a.tokens
    })
    .map((item, idx) => {
      const denom = sortBy === 'quota' && sumQuota > 0 ? sumQuota : sortBy === 'tokens' && sumTokens > 0 ? sumTokens : sumCalls
      const numer = sortBy === 'quota' && sumQuota > 0 ? item.quota : sortBy === 'tokens' && sumTokens > 0 ? item.tokens : item.calls
      const rawPct = denom > 0 ? (numer / denom) * 100 : 0
      const pctLabel = rawPct > 0 && rawPct < 1 ? '<1%' : `${Math.round(rawPct)}%`
      return {
        ...item,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        pct: rawPct,
        pctLabel,
        cacheHitRate:
          item.tokens > 0 && item.cacheRead > 0
            ? Math.min(100, (item.cacheRead / item.tokens) * 100)
            : 0,
      }
    })

  const rest = allItems.slice(topLimit)
  const othersSummary =
    rest.length > 0
      ? {
          count: rest.length,
          calls: rest.reduce((acc, i) => acc + i.calls, 0),
          tokens: rest.reduce((acc, i) => acc + i.tokens, 0),
          quota: rest.reduce((acc, i) => acc + i.quota, 0),
        }
      : null

  return { items: allItems.slice(0, topLimit), allItems, othersSummary, sumCalls, sumQuota, sumTokens }
}

export interface TrendModelSeries {
  key: string
  label: string
  color: string
}

export interface TrendPoint {
  bucketKey: string
  label: string
  fullLabel: string
  totalUsd: number
  totalTokens: number
  nonCacheTokens: number
  cacheReadTokens: number
  cacheHitRate: number
  [modelKey: string]: string | number
}

export function buildTrendSeries(
  rangeRows: QuotaDataItem[],
  range: TimeRangeKey,
  quotaPerUnit = 500000,
  lang: Lang = 'zh',
  nowMs = Date.now()
): { points: TrendPoint[]; topModels: TrendModelSeries[] } {
  const unit = quotaPerUnit || 500000
  const modelTotals = new Map<string, number>()
  for (const q of rangeRows) {
    const name = q.model_name || 'unknown'
    modelTotals.set(name, (modelTotals.get(name) || 0) + (q.quota || 0))
  }
  const rankedModels = Array.from(modelTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name)

  const topNames = rankedModels.slice(0, 5)
  const hasOther = rankedModels.length > 5
  const topModels: TrendModelSeries[] = topNames.map((name, idx) => ({
    key: `m_${idx}`,
    label: name,
    color: DONUT_COLORS[idx % DONUT_COLORS.length],
  }))
  if (hasOther) {
    topModels.push({
      key: 'm_other',
      label: lang === 'zh' ? '其他模型' : 'Other',
      color: '#64748b',
    })
  }

  const nameToKey = new Map<string, string>()
  topNames.forEach((name, idx) => nameToKey.set(name, `m_${idx}`))

  const bucketForDate = (d: Date, mode: 'hour' | 'day' | 'week') => {
    if (mode === 'hour') {
      const hour = `${pad2(d.getHours())}:00`
      return { key: `${fmtDate(d)} ${hour}`, label: hour, fullLabel: `${fmtDate(d)} ${hour}` }
    }
    if (mode === 'week') {
      const day = d.getDay()
      const diff = day === 0 ? -6 : 1 - day
      const ws = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff)
      const k = fmtDate(ws)
      return { key: k, label: fmtShortDate(ws), fullLabel: `${k} (${lang === 'zh' ? '当周' : 'Week'})` }
    }
    const k = fmtDate(d)
    return { key: k, label: fmtShortDate(d), fullLabel: k }
  }

  let mode: 'hour' | 'day' | 'week' = 'day'
  if (range === 'today') {
    mode = 'hour'
  } else if (range === 'all' && rangeRows.length > 0) {
    const timestamps = rangeRows.map((r) => (r.created_at || 0) * 1000).filter((t) => t > 0)
    if (timestamps.length > 0) {
      const spanDays = (Math.max(...timestamps) - Math.min(...timestamps)) / DAY_MS
      if (spanDays > 45) mode = 'week'
    }
  }

  const buckets = new Map<string, TrendPoint>()
  const makeEmpty = (b: { key: string; label: string; fullLabel: string }): TrendPoint => {
    const pt: TrendPoint = {
      bucketKey: b.key,
      label: b.label,
      fullLabel: b.fullLabel,
      totalUsd: 0,
      totalTokens: 0,
      nonCacheTokens: 0,
      cacheReadTokens: 0,
      cacheHitRate: 0,
    }
    for (const tm of topModels) {
      pt[tm.key] = 0
    }
    return pt
  }

  // Seed continuous timeline slots for today / 7d / 30d
  if (range === 'today') {
    const todayStart = startOfLocalDay(nowMs)
    const curHour = new Date(nowMs).getHours()
    for (let h = 0; h <= curHour; h++) {
      const d = new Date(todayStart + h * 3600_000)
      const b = bucketForDate(d, 'hour')
      buckets.set(b.key, makeEmpty(b))
    }
  } else if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30
    const todayStart = startOfLocalDay(nowMs)
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(todayStart - i * DAY_MS)
      const b = bucketForDate(d, 'day')
      buckets.set(b.key, makeEmpty(b))
    }
  }

  for (const q of rangeRows) {
    if (!q.created_at) continue
    const b = bucketForDate(new Date(q.created_at * 1000), mode)
    let pt = buckets.get(b.key)
    if (!pt) {
      if (range === 'today' || range === '7d' || range === '30d') continue
      pt = makeEmpty(b)
      buckets.set(b.key, pt)
    }
    const usd = (q.quota || 0) / unit
    const tok = q.token_used || 0
    const cRead = q.cache_read_tokens || 0
    const cCreate = q.cache_creation_tokens || 0
    const nonCache = Math.max(0, tok - cRead - cCreate)

    pt.totalUsd = Number((pt.totalUsd + usd).toFixed(6))
    pt.totalTokens += tok
    pt.cacheReadTokens += cRead
    pt.nonCacheTokens += nonCache

    const mKey = nameToKey.get(q.model_name || 'unknown') ?? (hasOther ? 'm_other' : undefined)
    if (mKey) {
      pt[mKey] = Number((((pt[mKey] as number) || 0) + usd).toFixed(6))
    }
  }

  const points = Array.from(buckets.values())
    .sort((a, b) => a.bucketKey.localeCompare(b.bucketKey))
    .map((pt) => ({
      ...pt,
      cacheHitRate:
        pt.totalTokens > 0 && pt.cacheReadTokens > 0
          ? Number(Math.min(100, (pt.cacheReadTokens / pt.totalTokens) * 100).toFixed(1))
          : 0,
    }))

  return { points, topModels }
}

export function buildCacheDiagnostics(
  rangeRows: QuotaDataItem[],
  modelFilter: string,
  providerFilter: string,
  lang: Lang = 'zh'
) {
  const providerMap = new Map<string, string>()
  const modelSet = new Set<string>()
  for (const q of rangeRows) {
    const p = detectPlatform(q.model_name, lang)
    if (!providerMap.has(p.id)) {
      providerMap.set(p.id, p.name)
    }
    if (providerFilter === 'all' || p.id === providerFilter) {
      if (q.model_name) modelSet.add(q.model_name)
    }
  }

  let totalTokens = 0
  let cacheRead = 0
  let cacheCreation = 0
  let calls = 0
  for (const q of rangeRows) {
    const p = detectPlatform(q.model_name, lang)
    if (providerFilter !== 'all' && p.id !== providerFilter) continue
    if (modelFilter !== 'all' && q.model_name !== modelFilter) continue
    totalTokens += q.token_used || 0
    cacheRead += q.cache_read_tokens || 0
    cacheCreation += q.cache_creation_tokens || 0
    calls += q.count || 0
  }

  const hitRate =
    totalTokens > 0 && cacheRead > 0 ? Math.min(100, (cacheRead / totalTokens) * 100) : 0

  return {
    providers: Array.from(providerMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    models: Array.from(modelSet).sort((a, b) => a.localeCompare(b)),
    totalTokens,
    cacheRead,
    cacheCreation,
    calls,
    hitRate,
  }
}

export function buildHeatmapCells(
  quotaRows: QuotaDataItem[],
  heatmapMode: HeatmapMode,
  lang: Lang,
  nowMs = Date.now()
): {
  cells: Array<{ label: string; count: number; level: 0 | 1 | 2 | 3 | 4 }>
  axisLabels: string[]
  maxCount: number
  cols: number
} {
  const now = new Date(nowMs)
  const rawCells: Array<{ label: string; count: number }> = []
  const axisLabels: string[] = []
  const cols = heatmapMode === 'hour' ? 24 : 16

  if (heatmapMode === 'hour') {
    const counts = new Map<string, number>()
    for (const q of quotaRows) {
      if (!q.created_at) continue
      const d = new Date(q.created_at * 1000)
      const key = `${fmtDate(d)} ${pad2(d.getHours())}:00`
      counts.set(key, (counts.get(key) || 0) + (q.token_used || 0))
    }
    const curHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours())
    const startMs = curHour.getTime() - (cols * 7 - 1) * 3600_000
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < cols; c++) {
        const d = new Date(startMs + (c * 7 + r) * 3600_000)
        const label = `${fmtDate(d)} ${pad2(d.getHours())}:00`
        rawCells.push({ label, count: counts.get(label) || 0 })
      }
    }
    for (let i = 0; i < 5; i++) {
      const col = Math.round((i / 4) * (cols - 1))
      const d = new Date(startMs + col * 7 * 3600_000)
      axisLabels.push(`${fmtShortDate(d)} ${pad2(d.getHours())}:00`)
    }
  } else if (heatmapMode === 'week') {
    const getWeekStart = (d: Date) => {
      const day = d.getDay()
      const diff = day === 0 ? -6 : 1 - day
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff)
    }
    const countsByWeek = new Map<string, number>()
    for (const q of quotaRows) {
      if (!q.created_at) continue
      const key = fmtDate(getWeekStart(new Date(q.created_at * 1000)))
      countsByWeek.set(key, (countsByWeek.get(key) || 0) + (q.token_used || 0))
    }
    const curWeekStart = getWeekStart(now)
    const totalWeeks = cols * 5
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < cols; c++) {
        const offsetWeeks = totalWeeks - 1 - (c * 5 + r)
        const ws = new Date(curWeekStart)
        ws.setDate(curWeekStart.getDate() - offsetWeeks * 7)
        const key = fmtDate(ws)
        rawCells.push({
          label: `${key} (${pick(lang, '周', 'W')})`,
          count: countsByWeek.get(key) || 0,
        })
      }
    }
    for (let i = 0; i < 5; i++) {
      const col = Math.round((i / 4) * (cols - 1))
      const offsetWeeks = totalWeeks - 1 - col * 5
      const ws = new Date(curWeekStart)
      ws.setDate(curWeekStart.getDate() - offsetWeeks * 7)
      axisLabels.push(fmtShortDate(ws))
    }
  } else {
    const countsByDate = new Map<string, number>()
    for (const q of quotaRows) {
      if (!q.created_at) continue
      const key = fmtDate(new Date(q.created_at * 1000))
      countsByDate.set(key, (countsByDate.get(key) || 0) + (q.token_used || 0))
    }
    const start = new Date(now)
    start.setDate(now.getDate() - cols * 7 + 1)
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < cols; c++) {
        const cur = new Date(start)
        cur.setDate(start.getDate() + c * 7 + r)
        const key = fmtDate(cur)
        rawCells.push({ label: key, count: countsByDate.get(key) || 0 })
      }
    }
    for (let i = 0; i < 5; i++) {
      const col = Math.round((i / 4) * (cols - 1))
      const cur = new Date(start)
      cur.setDate(start.getDate() + col * 7)
      axisLabels.push(fmtShortDate(cur))
    }
  }

  let maxCount = 0
  for (const cell of rawCells) {
    if (cell.count > maxCount) maxCount = cell.count
  }

  const cells = rawCells.map((cell) => {
    let level: 0 | 1 | 2 | 3 | 4 = 0
    if (cell.count > 0 && maxCount > 0) {
      const ratio = cell.count / maxCount
      if (ratio >= 0.75) level = 4
      else if (ratio >= 0.45) level = 3
      else if (ratio >= 0.18) level = 2
      else level = 1
    }
    return { ...cell, level }
  })

  return { cells, axisLabels, maxCount, cols }
}
