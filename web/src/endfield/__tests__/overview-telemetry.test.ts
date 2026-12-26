import { describe, expect, it } from 'vitest'

import { formatCompactNumber, formatQuota } from '../api/format'
import type { LogItem, QuotaDataItem, TokenItem } from '../api/types'
import {
  buildCacheDiagnostics,
  buildHeatmapCells,
  buildModelDistribution,
  buildOverviewMetrics,
  buildPlatformSplit,
  buildTrendSeries,
  detectPlatform,
  filterQuotaRowsByRange,
  filterUserTokens,
} from '../pages/overviewTelemetry'

const NOW_MS = new Date(2026, 11, 26, 15, 30, 0).getTime()
const NOW_SEC = Math.floor(NOW_MS / 1000)

function makeRow(overrides: Partial<QuotaDataItem>): QuotaDataItem {
  return {
    model_name: 'gpt-6.2-sol',
    created_at: NOW_SEC,
    use_group: 'GPT Pro',
    token_used: 1000,
    count: 1,
    quota: 500000, // $1
    cache_read_tokens: 0,
    cache_creation_tokens: 0,
    ...overrides,
  }
}

describe('format helpers', () => {
  it('formats large quotas with thousand separators and compact numbers cleanly', () => {
    expect(formatQuota(9999969.35 * 500000)).toBe('$9,999,969.35')
    expect(formatQuota(12.34 * 500000)).toBe('$12.34')
    expect(formatQuota(0.1234 * 500000)).toBe('$0.1234')
    expect(formatCompactNumber(429_285_789)).toBe('429.3M')
    expect(formatCompactNumber(12_340)).toBe('12.3K')
    expect(formatCompactNumber(512)).toBe('512')
  })
})

describe('overviewTelemetry', () => {
  it('maps platforms cleanly without version suffixes or swallowed Gemini/image models', () => {
    expect(detectPlatform('qwen3.8-max', 'zh').name).toBe('通义千问')
    expect(detectPlatform('nano-banana-3', 'zh').name).toBe('Gemini')
    expect(detectPlatform('gpt-image-2', 'zh').name).toBe('OpenAI')
    expect(detectPlatform('hunyuan-image-alpha', 'zh').name).toBe('腾讯混元')
    expect(detectPlatform('glm-5.3-flash', 'zh').name).toBe('智谱 GLM')
    expect(detectPlatform('doubao-2.0-pro', 'zh').name).toBe('豆包')
    expect(detectPlatform('kimi-k3.1-pro', 'zh').name).toBe('Kimi')
  })

  it('filters out internal smoke test tokens starting with __', () => {
    const tokens = [
      { id: 1, name: '__smoke_test_Gemini' },
      { id: 2, name: 'Codex 开发' },
    ] as TokenItem[]
    expect(filterUserTokens(tokens).map((t) => t.name)).toEqual(['Codex 开发'])
  })

  it('filters quota rows by time range accurately', () => {
    const rows = [
      makeRow({ created_at: NOW_SEC - 3600 }), // today
      makeRow({ created_at: NOW_SEC - 3 * 86400 }), // within 7d
      makeRow({ created_at: NOW_SEC - 15 * 86400 }), // within 30d
      makeRow({ created_at: NOW_SEC - 90 * 86400 }), // older
    ]
    expect(filterQuotaRowsByRange(rows, 'today', NOW_MS)).toHaveLength(1)
    expect(filterQuotaRowsByRange(rows, '7d', NOW_MS)).toHaveLength(2)
    expect(filterQuotaRowsByRange(rows, '30d', NOW_MS)).toHaveLength(3)
    expect(filterQuotaRowsByRange(rows, 'all', NOW_MS)).toHaveLength(4)
  })

  it('computes overview metrics including estimated days left and recent errors', () => {
    const rows = [
      makeRow({ created_at: NOW_SEC - 60, quota: 3_500_000, token_used: 1000, cache_read_tokens: 800 }), // $7 today
      makeRow({ created_at: NOW_SEC - 2 * 86400, quota: 3_500_000, token_used: 1000, cache_read_tokens: 200 }), // $7 in 7d
    ]
    const logs = [
      { id: 1, type: 2, use_time: 10 } as LogItem,
      { id: 2, type: 5, use_time: 2 } as LogItem,
    ]
    // user quota = $28 -> avg daily 7d spend = $2 -> est 14 days
    const m = buildOverviewMetrics(rows, rows, logs, 28 * 500000, NOW_MS)
    expect(m.todayQuota).toBe(3_500_000)
    expect(m.estimatedDaysLeft).toBe(14)
    expect(m.cacheHitRate).toBe(50)
    expect(m.recentErrorCount).toBe(1)
    expect(m.avgLatency).toBe('6.0')
  })

  it('sorts model distribution by quota/calls/tokens and shows <1% & othersSummary', () => {
    const rows = [
      makeRow({ model_name: 'a-big-spend', quota: 100_000_000, count: 1, token_used: 10 }),
      makeRow({ model_name: 'b-many-calls', quota: 100_000, count: 500, token_used: 20 }),
      makeRow({ model_name: 'c-tok', quota: 100_000, count: 2, token_used: 999_999 }),
      makeRow({ model_name: 'm4', quota: 1000 }),
      makeRow({ model_name: 'm5', quota: 1000 }),
      makeRow({ model_name: 'm6', quota: 1000 }),
      makeRow({ model_name: 'm7', quota: 1000 }),
      makeRow({ model_name: 'm8', quota: 1000 }),
      makeRow({ model_name: 'm9', quota: 1000 }),
      makeRow({ model_name: 'm10', quota: 1000 }),
      makeRow({ model_name: 'm11', quota: 1000 }),
    ]
    const byQuota = buildModelDistribution(rows, 'quota')
    expect(byQuota.items).toHaveLength(10)
    expect(byQuota.items[0].model).toBe('a-big-spend')
    expect(byQuota.allItems.find((i) => i.model === 'm11')?.pctLabel).toBe('<1%')
    expect(byQuota.othersSummary?.count).toBe(1)

    const byCalls = buildModelDistribution(rows, 'calls')
    expect(byCalls.items[0].model).toBe('b-many-calls')

    const byTokens = buildModelDistribution(rows, 'tokens')
    expect(byTokens.items[0].model).toBe('c-tok')
  })

  it('builds continuous 7d daily trend series and hourly today series', () => {
    const rows = [
      makeRow({ model_name: 'gpt-6.2-sol', created_at: NOW_SEC - 300, quota: 500000, token_used: 1000, cache_read_tokens: 900 }),
    ]
    const daily = buildTrendSeries(rows, '7d', 500000, 'zh', NOW_MS)
    expect(daily.points).toHaveLength(7)
    expect(daily.topModels[0].label).toBe('gpt-6.2-sol')
    expect(daily.points[6].totalUsd).toBe(1)
    expect(daily.points[6].cacheHitRate).toBe(90)

    const hourly = buildTrendSeries(rows, 'today', 500000, 'zh', NOW_MS)
    expect(hourly.points.length).toBe(16) // 00:00..15:00
  })

  it('computes platform split todayQuota, cache diagnostics, and dynamic heatmap levels', () => {
    const rows = [
      makeRow({ model_name: 'nano-banana-3', use_group: 'Image', quota: 500000, token_used: 1000, cache_read_tokens: 0 }),
      makeRow({ model_name: 'claude-opus-5-6', use_group: 'ccmax', quota: 1_000_000, token_used: 10000, cache_read_tokens: 8000 }),
    ]
    const split = buildPlatformSplit(rows, rows, 'zh', NOW_MS)
    expect(split.map((s) => s.name)).toEqual(['Claude', 'Gemini'])
    expect(split[0].todayQuota).toBe(1_000_000)

    const diag = buildCacheDiagnostics(rows, 'all', 'claude', 'zh')
    expect(diag.hitRate).toBe(80)
    expect(diag.models).toEqual(['claude-opus-5-6'])
    expect(diag.providers.map((p) => p.id).sort()).toEqual(['claude', 'gemini'])

    const diagAll = buildCacheDiagnostics(rows, 'claude-opus-5-6', 'all', 'zh')
    expect(diagAll.hitRate).toBe(80)
    expect(diagAll.models).toEqual(['claude-opus-5-6', 'nano-banana-3'])

    const hm = buildHeatmapCells(rows, 'day', 'zh', NOW_MS)
    expect(hm.cells).toHaveLength(168)
    expect(hm.cols).toBe(24)
    expect(hm.axisLabels).toHaveLength(5)
    expect(hm.maxCount).toBe(11000)
    expect(hm.cells.some((c) => c.level === 4)).toBe(true)

    const hmHour = buildHeatmapCells(rows, 'hour', 'zh', NOW_MS)
    expect(hmHour.cells).toHaveLength(168)
    expect(hmHour.cols).toBe(24)

    const hmWeek = buildHeatmapCells(rows, 'week', 'zh', NOW_MS)
    expect(hmWeek.cells).toHaveLength(120)
    expect(hmWeek.cols).toBe(24)
  })
})
