import type { LogItem, QuotaDataItem } from '../api'
import { pick, type Lang } from '../i18n'

export type HeatmapMode = 'hour' | 'day' | 'week'

const DONUT_COLORS = ['#38bdf8', '#00ffa2', '#fffa00', '#fb923c', '#a78bfa', '#94a3b8']

export function detectPlatform(modelName: string): { name: string; color: string } {
  const m = (modelName || '').toLowerCase()
  if (m.includes('claude') || m.includes('anthropic')) {
    return { name: 'Claude', color: '#00ffa2' }
  }
  if (
    m.includes('gpt') ||
    m.includes('o1') ||
    m.includes('o3') ||
    m.includes('o4') ||
    m.includes('openai')
  ) {
    return { name: 'OpenAI', color: '#38bdf8' }
  }
  if (m.includes('gemini') || m.includes('google')) {
    return { name: 'Gemini', color: '#fb923c' }
  }
  if (m.includes('deepseek')) {
    return { name: 'DeepSeek', color: '#a78bfa' }
  }
  if (m.includes('qwen') || m.includes('glm') || m.includes('llama') || m.includes('grok')) {
    return { name: m.split('-')[0].toUpperCase(), color: '#fffa00' }
  }
  return { name: 'Other', color: '#94a3b8' }
}

export function buildTelemetrySummary(quotaRows: QuotaDataItem[], logs: LogItem[]) {
  let totalTokens = 0
  let totalCalls = 0
  let totalQuotaAgg = 0
  let cacheRead = 0
  for (const q of quotaRows) {
    totalTokens += q.token_used || 0
    totalCalls += q.count || 0
    totalQuotaAgg += q.quota || 0
    cacheRead += q.cache_read_tokens || 0
  }
  let totalTime = 0
  for (const l of logs) {
    totalTime += l.use_time || 0
  }
  const avgLatency = logs.length > 0 ? (totalTime / logs.length).toFixed(2) : '0.00'
  const cacheHitRate =
    totalTokens > 0 && cacheRead > 0 ? Math.min(100, (cacheRead / totalTokens) * 100) : 0
  return { totalTokens, totalCalls, totalQuotaAgg, cacheRead, cacheHitRate, avgLatency }
}

export function buildPlatformSplit(quotaRows: QuotaDataItem[]) {
  const map = new Map<
    string,
    { name: string; color: string; calls: number; tokens: number; quota: number }
  >()
  for (const q of quotaRows) {
    const p = detectPlatform(q.model_name)
    const prev = map.get(p.name) || {
      name: p.name,
      color: p.color,
      calls: 0,
      tokens: 0,
      quota: 0,
    }
    prev.calls += q.count || 0
    prev.tokens += q.token_used || 0
    prev.quota += q.quota || 0
    map.set(p.name, prev)
  }
  return Array.from(map.values()).sort((a, b) => b.quota - a.quota || b.tokens - a.tokens)
}

export function buildModelDistribution(quotaRows: QuotaDataItem[]) {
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
  for (const q of quotaRows) {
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
  }
  const allItems = Array.from(map.values())
    .sort((a, b) => b.tokens - a.tokens || b.calls - a.calls)
    .map((item, idx) => ({
      ...item,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
      pct: sumCalls > 0 ? Math.round((item.calls / sumCalls) * 100) : 0,
      cacheHitRate:
        item.tokens > 0 && item.cacheRead > 0
          ? Math.min(100, (item.cacheRead / item.tokens) * 100)
          : 0,
    }))
  return { items: allItems.slice(0, 6), allItems, sumCalls }
}

export function buildHeatmapCells(
  quotaRows: QuotaDataItem[],
  heatmapMode: HeatmapMode,
  lang: Lang
): Array<{ label: string; count: number }> {
  const now = new Date()
  const cells: Array<{ label: string; count: number }> = []
  const pad = (n: number) => String(n).padStart(2, '0')
  const fmtDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

  if (heatmapMode === 'hour') {
    const counts = new Map<string, number>()
    for (const q of quotaRows) {
      if (!q.created_at) continue
      const d = new Date(q.created_at * 1000)
      const key = `${fmtDate(d)} ${pad(d.getHours())}:00`
      counts.set(key, (counts.get(key) || 0) + (q.token_used || 0))
    }
    const curHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours())
    const startMs = curHour.getTime() - (24 * 7 - 1) * 3600 * 1000
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 24; c++) {
        const d = new Date(startMs + (c * 7 + r) * 3600 * 1000)
        const label = `${fmtDate(d)} ${pad(d.getHours())}:00`
        cells.push({ label, count: counts.get(label) || 0 })
      }
    }
    return cells
  }

  if (heatmapMode === 'week') {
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
    const totalWeeks = 24 * 5
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 24; c++) {
        const offsetWeeks = totalWeeks - 1 - (c * 5 + r)
        const ws = new Date(curWeekStart)
        ws.setDate(curWeekStart.getDate() - offsetWeeks * 7)
        const key = fmtDate(ws)
        cells.push({
          label: `${key} (${pick(lang, '周', 'W')})`,
          count: countsByWeek.get(key) || 0,
        })
      }
    }
    return cells
  }

  const countsByDate = new Map<string, number>()
  for (const q of quotaRows) {
    if (!q.created_at) continue
    const key = fmtDate(new Date(q.created_at * 1000))
    countsByDate.set(key, (countsByDate.get(key) || 0) + (q.token_used || 0))
  }
  const start = new Date(now)
  start.setDate(now.getDate() - 24 * 7 + 1)
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 24; c++) {
      const cur = new Date(start)
      cur.setDate(start.getDate() + c * 7 + r)
      const key = fmtDate(cur)
      cells.push({ label: key, count: countsByDate.get(key) || 0 })
    }
  }
  return cells
}
