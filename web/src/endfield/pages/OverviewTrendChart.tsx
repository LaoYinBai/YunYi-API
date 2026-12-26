import { useState } from 'react'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { formatCompactNumber, formatRmb } from '../api'
import { pick, type Lang } from '../i18n'
import type { TrendModelSeries, TrendPoint } from './overviewTelemetry'

interface OverviewTrendChartProps {
  points: TrendPoint[]
  topModels: TrendModelSeries[]
  rangeLabel: string
  usdExchangeRate?: number
  lang: Lang
}

type ChartMode = 'spend' | 'tokens'

export function OverviewTrendChart({
  points,
  topModels,
  rangeLabel,
  usdExchangeRate = 7.3,
  lang,
}: OverviewTrendChartProps) {
  const [mode, setMode] = useState<ChartMode>('spend')
  const hasData = points.some((p) => p.totalUsd > 0 || p.totalTokens > 0)
  const fx = usdExchangeRate && usdExchangeRate > 1 ? usdExchangeRate : 7.3

  return (
    <div className='ef-panel ef-assemble flex flex-col p-4 sm:p-5' style={{ animationDelay: '180ms' }}>
      <div className='mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ef-rule)] pb-3'>
        <div>
          <div className='ef-eyebrow'>{'// TREND_ANALYTICS'}</div>
          <h2 className='mt-0.5 text-base font-extrabold tracking-tight text-[var(--ef-ink)]'>
            {pick(lang, `${rangeLabel}用量与消耗趋势`, `${rangeLabel} Usage & Spend Trend`)}
          </h2>
        </div>

        <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
          <button
            type='button'
            onClick={() => setMode('spend')}
            className={`ef-mono px-2.5 py-1 text-[11px] font-bold transition-colors ${
              mode === 'spend'
                ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
            }`}
          >
            {pick(lang, '按模型消耗', 'By Model')}
          </button>
          <button
            type='button'
            onClick={() => setMode('tokens')}
            className={`ef-mono border-l border-[var(--ef-rule)] px-2.5 py-1 text-[11px] font-bold transition-colors ${
              mode === 'tokens'
                ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
            }`}
          >
            {pick(lang, 'Token 与缓存率', 'Tokens & Cache')}
          </button>
        </div>
      </div>

      {!hasData ? (
        <div className='ef-hatch ef-mono flex h-[240px] flex-col items-center justify-center gap-1.5 text-center text-xs text-[var(--ef-ink-2)] sm:h-[260px] xl:h-[300px]'>
          <span>{pick(lang, `${rangeLabel}暂无调用数据`, `No usage in ${rangeLabel}`)}</span>
          <span className='text-[11px] opacity-75'>
            {pick(lang, '发起一次对话或切换「全部」时间查看历史曲线', 'Send a request or switch range to All')}
          </span>
        </div>
      ) : (
        <>
          <div className='h-[240px] w-full min-w-0 sm:h-[260px] xl:h-[300px]'>
            <ResponsiveContainer width='100%' height='100%'>
              {mode === 'spend' ? (
                <BarChart data={points} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray='3 3' stroke='var(--ef-rule)' vertical={false} />
                  <XAxis
                    dataKey='label'
                    tick={{ fill: 'var(--ef-ink-2)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--ef-rule)' }}
                    tickLine={false}
                    minTickGap={18}
                  />
                  <YAxis
                    tick={{ fill: 'var(--ef-ink-2)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => (v >= 1 ? `$${v.toFixed(1)}` : `$${v.toFixed(2)}`)}
                  />
                  <Tooltip
                    cursor={{ fill: 'color-mix(in srgb, var(--ef-ink) 6%, transparent)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null
                      const pt = payload[0]?.payload as TrendPoint | undefined
                      if (!pt) return null
                      return (
                        <div className='ef-mono min-w-[200px] border border-[var(--ef-rule)] bg-[var(--ef-panel)] p-2.5 text-xs shadow-xl'>
                          <div className='mb-1.5 border-b border-[var(--ef-rule)] pb-1 font-bold text-[var(--ef-ink)]'>
                            {pt.fullLabel}
                          </div>
                          <div className='space-y-1'>
                            {payload
                              .filter((entry) => Number(entry.value || 0) > 0)
                              .map((entry) => (
                                <div key={String(entry.dataKey)} className='flex items-center justify-between gap-3'>
                                  <span className='flex min-w-0 items-center gap-1.5 text-[var(--ef-ink-2)]'>
                                    <span
                                      className='inline-block size-2 shrink-0'
                                      style={{ backgroundColor: String(entry.color || '#94a3b8') }}
                                    />
                                    <span className='truncate'>{String(entry.name || '')}</span>
                                  </span>
                                  <span className='shrink-0 font-bold text-[var(--ef-ink)]'>
                                    ${Number(entry.value || 0).toFixed(4)}
                                  </span>
                                </div>
                              ))}
                          </div>
                          <div className='mt-1.5 flex items-center justify-between border-t border-[var(--ef-rule)] pt-1 font-bold text-[var(--ef-ink)]'>
                            <span>{pick(lang, '合计', 'Total')}</span>
                            <span className='text-[var(--ef-blue)]'>
                              ${pt.totalUsd.toFixed(4)}
                              <span className='ml-1.5 text-[10px] font-normal text-[var(--ef-green)]'>
                                {pick(lang, `省 ${formatRmb(Math.max(0, pt.totalUsd * (fx - 1)))}`, `-${formatRmb(Math.max(0, pt.totalUsd * (fx - 1)))}`)}
                              </span>
                            </span>
                          </div>
                        </div>
                      )
                    }}
                  />
                  {topModels.map((m) => (
                    <Bar
                      key={m.key}
                      dataKey={m.key}
                      name={m.label}
                      stackId='spend'
                      fill={m.color}
                      maxBarSize={36}
                    />
                  ))}
                </BarChart>
              ) : (
                <ComposedChart data={points} margin={{ top: 8, right: 4, left: -6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray='3 3' stroke='var(--ef-rule)' vertical={false} />
                  <XAxis
                    dataKey='label'
                    tick={{ fill: 'var(--ef-ink-2)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--ef-rule)' }}
                    tickLine={false}
                    minTickGap={18}
                  />
                  <YAxis
                    yAxisId='left'
                    tick={{ fill: 'var(--ef-ink-2)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => formatCompactNumber(v)}
                  />
                  <YAxis
                    yAxisId='right'
                    orientation='right'
                    domain={[0, 100]}
                    tick={{ fill: 'var(--ef-ink-2)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `${v}%`}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null
                      const pt = payload[0]?.payload as TrendPoint | undefined
                      if (!pt) return null
                      return (
                        <div className='ef-mono min-w-[200px] border border-[var(--ef-rule)] bg-[var(--ef-panel)] p-2.5 text-xs shadow-xl'>
                          <div className='mb-1.5 border-b border-[var(--ef-rule)] pb-1 font-bold text-[var(--ef-ink)]'>
                            {pt.fullLabel}
                          </div>
                          <div className='space-y-1'>
                            <div className='flex items-center justify-between gap-3'>
                              <span className='flex items-center gap-1.5 text-[var(--ef-ink-2)]'>
                                <span className='inline-block size-2 bg-[#00ffa2]' />
                                {pick(lang, '缓存读取', 'Cache Read')}
                              </span>
                              <span className='font-bold text-[var(--ef-ink)]'>
                                {formatCompactNumber(pt.cacheReadTokens)}
                              </span>
                            </div>
                            <div className='flex items-center justify-between gap-3'>
                              <span className='flex items-center gap-1.5 text-[var(--ef-ink-2)]'>
                                <span className='inline-block size-2 bg-[#38bdf8]' />
                                {pick(lang, '常规 Token', 'Regular Tokens')}
                              </span>
                              <span className='font-bold text-[var(--ef-ink)]'>
                                {formatCompactNumber(pt.nonCacheTokens)}
                              </span>
                            </div>
                            <div className='flex items-center justify-between gap-3 border-t border-[var(--ef-rule)] pt-1'>
                              <span className='flex items-center gap-1.5 text-[var(--ef-ink-2)]'>
                                <span className='inline-block size-2 bg-[#fffa00]' />
                                {pick(lang, '缓存命中率', 'Cache Hit Rate')}
                              </span>
                              <span className='font-bold text-[var(--ef-green)]'>
                                {pt.cacheHitRate.toFixed(1)}%
                              </span>
                            </div>
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Area
                    yAxisId='left'
                    type='monotone'
                    dataKey='cacheReadTokens'
                    stackId='tok'
                    stroke='#00ffa2'
                    fill='#00ffa2'
                    fillOpacity={0.22}
                    strokeWidth={2}
                  />
                  <Area
                    yAxisId='left'
                    type='monotone'
                    dataKey='nonCacheTokens'
                    stackId='tok'
                    stroke='#38bdf8'
                    fill='#38bdf8'
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId='right'
                    type='monotone'
                    dataKey='cacheHitRate'
                    stroke='#fffa00'
                    strokeWidth={2}
                    strokeDasharray='4 3'
                    dot={{ r: 2.5, fill: '#fffa00' }}
                    activeDot={{ r: 4 }}
                  />
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className='mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--ef-rule)] pt-2.5 text-[11px] text-[var(--ef-ink-2)]'>
            {mode === 'spend' ? (
              topModels.map((m) => (
                <span key={m.key} className='ef-mono inline-flex items-center gap-1.5'>
                  <span className='inline-block size-2 shrink-0' style={{ backgroundColor: m.color }} />
                  <span className='max-w-[160px] truncate'>{m.label}</span>
                </span>
              ))
            ) : (
              <>
                <span className='ef-mono inline-flex items-center gap-1.5'>
                  <span className='inline-block size-2 bg-[#00ffa2]' />
                  {pick(lang, '缓存读取（省费）', 'Cache Read')}
                </span>
                <span className='ef-mono inline-flex items-center gap-1.5'>
                  <span className='inline-block size-2 bg-[#38bdf8]' />
                  {pick(lang, '常规 Token', 'Regular Tokens')}
                </span>
                <span className='ef-mono inline-flex items-center gap-1.5'>
                  <span className='inline-block h-0.5 w-3 bg-[#fffa00]' />
                  {pick(lang, '缓存命中率（右轴）', 'Cache Hit Rate (right axis)')}
                </span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
