import { Activity, ArrowRight, Check, Copy, Gauge, Radio, ShieldCheck } from 'lucide-react'
import { useState } from 'react'

import type { ChannelItem } from '../api'
import { pick, tr, type Lang } from '../i18n'
import type { ReportSnapshot } from './quality-report-lib'

interface OverviewStatusStripProps {
  baseUrl: string
  isAdmin: boolean
  channels: ChannelItem[]
  qualityReport: ReportSnapshot | null
  lang: Lang
  onNavigate: (path: string) => void
}

export function OverviewStatusStrip({
  baseUrl,
  isAdmin,
  channels,
  qualityReport,
  lang,
  onNavigate,
}: OverviewStatusStripProps) {
  const [copied, setCopied] = useState(false)
  const [pingMs, setPingMs] = useState<number | null>(null)
  const [pinging, setPinging] = useState(false)
  const [pingError, setPingError] = useState(false)

  const handleCopy = () => {
    void navigator.clipboard?.writeText(baseUrl)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  const handlePing = async () => {
    setPinging(true)
    setPingError(false)
    const start = performance.now()
    try {
      const res = await fetch('/api/status', { cache: 'no-store' })
      if (!res.ok) throw new Error('status error')
      const elapsed = Math.max(1, Math.round(performance.now() - start))
      setPingMs(elapsed)
    } catch {
      setPingError(true)
      setPingMs(null)
    } finally {
      setPinging(false)
    }
  }

  let pingBadge: { text: string; cls: string } | null = null
  if (pingMs !== null) {
    if (pingMs < 150) {
      pingBadge = { text: `${pingMs}ms · ${pick(lang, '流畅', 'Fast')}`, cls: 'text-[var(--ef-green)]' }
    } else if (pingMs < 400) {
      pingBadge = { text: `${pingMs}ms · ${pick(lang, '正常', 'Good')}`, cls: 'text-[var(--ef-blue)]' }
    } else {
      pingBadge = { text: `${pingMs}ms · ${pick(lang, '偏慢', 'Slow')}`, cls: 'text-[var(--ef-signal)]' }
    }
  }

  const qualityModels = qualityReport?.models ?? []
  const healthyModels = qualityModels.filter((m) => m.overall === 'HEALTHY').length
  const totalQualityModels = qualityModels.length

  const onlineChannels = channels.filter((c) => c.status === 1)
  const issueChannels = channels.filter((c) => c.status !== 1)

  return (
    <div className='ef-panel ef-assemble flex flex-col gap-3.5 p-4 sm:p-5' style={{ animationDelay: '210ms' }}>
      <div className='border-b border-[var(--ef-rule)] pb-3'>
        <div className='ef-eyebrow'>// QUICK_CONNECT & STATUS</div>
        <h2 className='mt-0.5 text-base font-extrabold tracking-tight text-[var(--ef-ink)]'>
          {pick(lang, '快速接入与服务状态', 'Quick Connect & Status')}
        </h2>
      </div>

      {/* API Base Endpoint */}
      <div className='border border-[var(--ef-rule)] bg-[var(--ef-cmd)] p-3.5 text-[#ededed]'>
        <div className='flex items-center justify-between gap-2'>
          <span className='text-xs font-bold text-white'>
            {pick(lang, 'API 接口地址', 'API Base URL')}
          </span>
          <span className='ef-mono bg-[#00ffa2]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00ffa2]'>
            {pick(lang, '国内直连', 'CN Direct')}
          </span>
        </div>
        <div className='ef-mono mt-1.5 truncate text-sm font-bold text-[#fffa00]' title={baseUrl}>
          {baseUrl}
        </div>
        <div className='mt-1 text-[11px] text-[#a3a3a3]'>
          {pick(
            lang,
            '填进 CC Switch / Claude Code / Cherry Studio 的接口地址',
            'Paste into your client Base URL setting'
          )}
        </div>
        <div className='mt-2.5 flex flex-wrap items-center gap-2'>
          <button
            type='button'
            onClick={handleCopy}
            className='ef-mono inline-flex items-center gap-1.5 border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold hover:bg-white/15'
          >
            {copied ? <Check className='size-3 text-[#00ffa2]' /> : <Copy className='size-3' />}
            <span>{copied ? tr(lang, 'copiedBaseUrl') : tr(lang, 'copyBaseUrl')}</span>
          </button>
          <button
            type='button'
            onClick={() => void handlePing()}
            disabled={pinging}
            className='ef-mono inline-flex items-center gap-1.5 border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] hover:bg-white/10 disabled:opacity-50'
          >
            <Gauge className='size-3 text-[#fffa00]' />
            <span>
              {pinging ? pick(lang, '测速中...', 'Testing...') : pick(lang, '测一下延迟', 'Test Latency')}
            </span>
          </button>
        </div>
        {pingBadge && (
          <div className={`ef-mono mt-2 flex items-center gap-1.5 text-[11px] font-bold ${pingBadge.cls}`}>
            <Activity className='size-3' />
            <span>{pick(lang, `当前连接延迟：${pingBadge.text}`, `Latency: ${pingBadge.text}`)}</span>
          </div>
        )}
        {pingError && (
          <div className='ef-mono mt-2 text-[11px] font-bold text-[var(--ef-red)]'>
            {pick(lang, '测速失败，请检查网络', 'Ping failed, check network')}
          </div>
        )}
      </div>

      {/* YMQA Daily Anti-Degradation Quality Check */}
      <button
        type='button'
        onClick={() => onNavigate('/quality')}
        className='group flex w-full items-center justify-between gap-3 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3 text-left transition-colors hover:border-[var(--ef-ink)]'
      >
        <div className='flex min-w-0 items-center gap-2.5'>
          <ShieldCheck
            className={`size-4 shrink-0 ${
              totalQualityModels > 0 && healthyModels < totalQualityModels
                ? 'text-[var(--ef-signal)]'
                : 'text-[var(--ef-green)]'
            }`}
          />
          <div className='min-w-0'>
            <div className='text-xs font-bold text-[var(--ef-ink)]'>
              {pick(lang, '每日防降智质检', 'Daily Quality Check')}
            </div>
            <div className='ef-mono truncate text-[11px] text-[var(--ef-ink-2)]'>
              {totalQualityModels > 0
                ? pick(
                    lang,
                    `最新快照：${healthyModels}/${totalQualityModels} 个主力模型正常`,
                    `Latest: ${healthyModels}/${totalQualityModels} models healthy`
                  )
                : pick(lang, '点击查看主力模型实测报告', 'View model test report')}
            </div>
          </div>
        </div>
        <ArrowRight className='size-3.5 shrink-0 text-[var(--ef-ink-2)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ef-ink)]' />
      </button>

      {/* Admin Global Channel Health Summary */}
      {isAdmin && (
        <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40 p-3'>
          <div className='mb-2 flex items-center justify-between gap-2'>
            <span className='flex items-center gap-1.5 text-xs font-bold text-[var(--ef-ink)]'>
              <Radio className='size-3.5 text-[var(--ef-green)]' />
              {pick(lang, '全站渠道健康', 'Channel Health')}
            </span>
            <button
              type='button'
              onClick={() => onNavigate('/admin')}
              className='ef-mono text-[11px] font-bold hover:underline'
            >
              {pick(lang, '管理 →', 'Manage →')}
            </button>
          </div>
          {channels.length === 0 ? (
            <div className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
              {pick(lang, '暂无渠道数据', 'No channels')}
            </div>
          ) : (
            <div className='space-y-2'>
              <div className='ef-mono flex flex-wrap items-center gap-2 text-[11px]'>
                <span className='bg-[var(--ef-green)]/15 px-1.5 py-0.5 font-bold text-[var(--ef-green)]'>
                  {pick(lang, `在线 ${onlineChannels.length}`, `Online ${onlineChannels.length}`)}
                </span>
                <span
                  className={`px-1.5 py-0.5 font-bold ${
                    issueChannels.length > 0
                      ? 'bg-[var(--ef-red)]/15 text-[var(--ef-red)]'
                      : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                  }`}
                >
                  {pick(lang, `停用/异常 ${issueChannels.length}`, `Off/Issue ${issueChannels.length}`)}
                </span>
                <span className='text-[var(--ef-ink-2)]'>
                  {pick(lang, `共 ${channels.length} 条`, `${channels.length} total`)}
                </span>
              </div>
              {issueChannels.length > 0 && (
                <div className='space-y-1 border-t border-[var(--ef-rule)] pt-2'>
                  {issueChannels.slice(0, 2).map((c) => (
                    <div key={c.id} className='flex items-center justify-between gap-2 text-[11px]'>
                      <span className='truncate text-[var(--ef-ink-2)]'>{c.name}</span>
                      <span className='ef-mono shrink-0 bg-[var(--ef-red)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-red)]'>
                        {pick(lang, '停用', 'OFF')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
