import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { pick, type Lang } from '../i18n'
import { ProviderIcon } from '../ProviderIcon'
import {
  fetchQualityReport,
  formatRate,
  isModelExpired,
  isSnapshotExpired,
  REPORT_POLL_MS,
  statusLabel,
  type ReportItem,
  type ReportModel,
  type ReportOverall,
  type ReportSnapshot,
} from './quality-report-lib'

// YMQA 模型质量报告页：每 GPT 模型一张检测卡。
//
// 数据由 ymqa.py 生成的公开快照提供（见 quality-report-lib.ts），
// 页面运行时拉取 + 每 5 分钟轮询；检测数据绝不写死进构建产物，
// 打开/刷新页面不触发任何模型调用（只读静态 JSON）。
// 没有数据的项显示未知/暂无数据；30 日历史只显示实际有的天数，
// 绝不用假条补齐。快照过期后所有状态按未知显示，不冒充健康。

function statusBadgeClass(overall: ReportOverall): string {
  switch (overall) {
    case 'HEALTHY':
      return 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
    case 'SUSPECTED':
      return 'bg-[var(--ef-orange)]/15 text-[var(--ef-orange)]'
    case 'DEGRADED':
    case 'IDENTITY_MISMATCH':
    case 'UNAVAILABLE':
      return 'bg-[var(--ef-red)]/15 text-[var(--ef-red)]'
    default:
      return 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
  }
}

function historyBarClass(overall: ReportOverall): string {
  switch (overall) {
    case 'HEALTHY':
      return 'bg-[var(--ef-green)]'
    case 'SUSPECTED':
      return 'bg-[var(--ef-orange)]'
    case 'DEGRADED':
    case 'IDENTITY_MISMATCH':
    case 'UNAVAILABLE':
      return 'bg-[var(--ef-red)]'
    default:
      return 'bg-[var(--ef-chip)]'
  }
}

function statusIconClass(overall: ReportOverall): string {
  switch (overall) {
    case 'HEALTHY':
      return 'text-[var(--ef-green)]'
    case 'SUSPECTED':
      return 'text-[var(--ef-orange)]'
    case 'DEGRADED':
    case 'IDENTITY_MISMATCH':
    case 'UNAVAILABLE':
      return 'text-[var(--ef-red)]'
    default:
      return 'text-[var(--ef-ink-3)]'
  }
}

function itemStatusText(item: ReportItem, lang: Lang): string {
  if (item.status === 'ok') return pick(lang, '正常', 'OK')
  if (item.status === 'bad') return pick(lang, '异常', 'Issue')
  return pick(lang, '未知', 'Unknown')
}

function itemStatusClass(status: ReportItem['status']): string {
  if (status === 'ok') return 'bg-[var(--ef-green)]'
  if (status === 'bad') return 'bg-[var(--ef-red)]'
  return 'bg-[var(--ef-chip)]'
}

function ModelCard({ model, lang, expired }: { model: ReportModel; lang: Lang; expired: boolean }) {
  const isExpired = expired || isModelExpired(model)
  const overall: ReportOverall = isExpired ? 'UNKNOWN' : model.overall
  const identityStatus: ReportItem['status'] = isExpired ? 'unknown' : model.items.dubias_identity.status
  const identityLabel =
    identityStatus === 'ok'
      ? pick(lang, '一致', 'Match')
      : identityStatus === 'bad'
        ? pick(lang, '不符', 'Mismatch')
        : pick(lang, '未知', 'Unknown')
  const identityColor =
    identityStatus === 'ok'
      ? 'text-[var(--ef-green)]'
      : identityStatus === 'bad'
        ? 'text-[var(--ef-red)]'
        : ''
  const toDisplayItem = (item: ReportItem): ReportItem =>
    isExpired ? { status: 'unknown', detail: '' } : item
  return (
    <div className='ef-panel ef-corner-box relative flex flex-col gap-4 overflow-hidden p-5'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <ShieldCheck className={`size-5 shrink-0 ${statusIconClass(overall)}`} />
          <h3 className='ef-mono truncate text-base font-extrabold'>{model.model}</h3>
        </div>
        <span
          className={`ef-mono shrink-0 px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass(overall)}`}
        >
          {statusLabel(overall, lang)}
        </span>
      </div>

      <p className='text-xs text-[var(--ef-ink-2)]'>
        {model.group}
        {' · '}
        {pick(lang, '最近检测于 ', 'Last checked ')}
        {model.last_check ?? pick(lang, '未知', 'Unknown')}
      </p>

      <div className='grid grid-cols-3 gap-1.5 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-2.5 sm:gap-2 sm:p-3'>
        <div>
          <div className='ef-eyebrow text-[10px]'>{pick(lang, '30日可用率', '30D UPTIME')}</div>
          <div className='ef-mono mt-1 text-sm font-extrabold sm:text-base'>
            {isExpired ? pick(lang, '未知', 'Unknown') : formatRate(model.availability_30d, lang)}
          </div>
        </div>
        <div>
          <div className='ef-eyebrow text-[10px]'>{pick(lang, '能力通过率', 'CAPABILITY')}</div>
          <div className='ef-mono mt-1 text-sm font-extrabold sm:text-base'>
            {isExpired ? pick(lang, '未知', 'Unknown') : formatRate(model.capability_30d, lang)}
          </div>
        </div>
        <div>
          <div className='ef-eyebrow text-[10px]'>{pick(lang, '身份指纹', 'IDENTITY')}</div>
          <div className={`ef-mono mt-1 truncate text-base font-extrabold ${identityColor}`}>
            {identityLabel}
          </div>
        </div>
      </div>

      <div>
        <div className='ef-eyebrow mb-1.5 text-[10px]'>
          {pick(lang, '过去 30 日检测记录', 'LAST 30 DAYS')}
          {model.days_with_data > 0 && (
            <span className='ml-1.5 normal-case'>
              {pick(lang, `（${model.days_with_data} 天有数据）`, `(${model.days_with_data} days)`)}
            </span>
          )}
        </div>
        {model.history.length === 0 ? (
          <p className='text-xs text-[var(--ef-ink-2)]'>
            {pick(lang, '暂无检测记录', 'No detection records yet')}
          </p>
        ) : (
          <div className='overflow-hidden bg-[var(--ef-chip)]/40 p-px'>
            <div
              className='flex h-2 gap-0.5'
              role='list'
              aria-label={pick(lang, '过去 30 日检测记录', 'Last 30 days')}
            >
              {model.history.map((d) => (
                <div
                  key={d.date}
                  role='listitem'
                  title={`${d.date} · ${statusLabel(isExpired ? 'UNKNOWN' : d.overall, lang)}`}
                  className={`h-full w-2.5 max-w-[10px] shrink-0 ${historyBarClass(isExpired ? 'UNKNOWN' : d.overall)}`}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <ul className='space-y-1.5 border-t border-[var(--ef-rule)] pt-3 text-xs'>
        {(
          [
            [pick(lang, 'API 连通性', 'API connectivity'), toDisplayItem(model.items.api_connectivity)],
            [pick(lang, '知识时效检测', 'Knowledge timeliness'), toDisplayItem(model.items.knowledge_timeliness)],
            [pick(lang, '随机能力检测', 'Random capability'), toDisplayItem(model.items.capability_random)],
            [pick(lang, 'Dubias 身份指纹', 'Dubias identity'), toDisplayItem(model.items.dubias_identity)],
          ] as Array<[string, ReportItem]>
        ).map(([label, item]) => (
          <li key={label} className='flex items-center gap-2'>
            <span
              className={`size-2 shrink-0 rounded-full ${itemStatusClass(item.status)}`}
            />
            <span className='shrink-0 font-bold'>{label}</span>
            <span className='min-w-0 truncate text-[var(--ef-ink-2)]'>
              {itemStatusText(item, lang)}
              {item.detail && item.detail !== '暂无数据' ? ` · ${item.detail}` : ''}
            </span>
          </li>
        ))}
      </ul>

      <p className='ef-mono border-t border-[var(--ef-rule)] pt-3 text-[11px] text-[var(--ef-ink-3)]'>
        {pick(lang, '检测引擎：', 'Engines: ')}
        {model.engine}
      </p>
    </div>
  )
}

export function QualityReportPage({
  lang,
  onNavigate,
}: {
  lang: Lang
  onNavigate?: (path: string) => void
}) {
  const [snap, setSnap] = useState<ReportSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL')

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const data = await fetchQualityReport()
        if (!alive) return
        setSnap(data)
        setError(null)
      } catch (e) {
        if (!alive) return
        setError(e instanceof Error ? e.message : 'fetch failed')
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), REPORT_POLL_MS)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  const expired = isSnapshotExpired(snap)
  const models = snap?.models ?? []
  const groups = useMemo(
    () => Array.from(new Set(models.map((m) => m.group).filter(Boolean))),
    [models]
  )
  const visibleModels =
    selectedGroup === 'ALL' ? models : models.filter((m) => m.group === selectedGroup)

  let body: React.ReactNode
  if (loading) {
    body = (
      <div className='ef-mono flex min-h-[40vh] items-center justify-center text-xs tracking-widest text-[var(--ef-ink-2)] uppercase'>
        LOADING_REPORT...
      </div>
    )
  } else if (error) {
    body = (
      <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel)] p-6 text-center'>
        <p className='text-sm font-bold'>
          {pick(lang, '检测数据暂不可用', 'Detection data unavailable')}
        </p>
        <p className='mt-1.5 text-xs text-[var(--ef-ink-2)]'>
          {pick(
            lang,
            '无法拉取检测报告数据，请稍后刷新重试。刷新页面不会产生任何模型调用。',
            'Could not fetch the quality report. Please refresh later. Refreshing makes no model calls.'
          )}
        </p>
        <p className='ef-mono mt-2 text-[11px] text-[var(--ef-ink-3)]'>{error}</p>
      </div>
    )
  } else if (models.length === 0) {
    body = (
      <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel)] p-6 text-center'>
        <p className='text-sm font-bold'>{pick(lang, '暂无检测数据', 'No detection data yet')}</p>
        <p className='mt-1.5 text-xs text-[var(--ef-ink-2)]'>
          {pick(
            lang,
            '尚未完成任何一轮检测，数据为空。下一轮检测完成后，本页会自动出现各模型卡片。',
            'No detection round has finished yet. Model cards will appear here automatically after the next round.'
          )}
        </p>
      </div>
    )
  } else {
    body = (
      <div className='grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {visibleModels.map((m) => (
          <ModelCard key={`${m.group}:${m.model}`} model={m} lang={lang} expired={expired} />
        ))}
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>// QUALITY_REPORT</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {pick(lang, '模型质量报告', 'Model Quality Report')}
          </h1>
          <p className='mt-1.5 text-xs text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              'YMQA 自动检测结果：每 GPT 模型一张卡。数据由检测脚本生成，页面每 5 分钟自动刷新；打开与刷新页面不产生任何模型调用。',
              'YMQA automated results: one card per GPT model. Data is generated by the detection script and auto-refreshes every 5 minutes; opening or refreshing this page makes no model calls.'
            )}
          </p>
          {snap?.generated_at && (
            <p className='ef-mono mt-1.5 text-[11px] text-[var(--ef-ink-3)]'>
              {pick(lang, '数据更新于 ', 'Data updated at ')}
              {snap.generated_at}
            </p>
          )}
        </div>
        <div className='flex items-center gap-2'>
          {onNavigate && (
            <button
              type='button'
              onClick={() => onNavigate('/pricing')}
              className='ef-btn-outline ef-cut-sm inline-flex h-10 items-center gap-1.5 px-3 text-xs'
            >
              <ArrowLeft className='size-3.5' />
              <span>{pick(lang, '返回模型广场', 'Model Catalog')}</span>
            </button>
          )}
          <div className='ef-cut-sm border border-[var(--ef-rule)] bg-[var(--ef-panel)] px-4 py-2'>
            <span className='ef-eyebrow mr-2'>GPT_MODELS</span>
            <span className='ef-mono text-lg font-extrabold'>{visibleModels.length}</span>
          </div>
        </div>
      </div>

      {groups.length > 1 && (
        <div className='flex flex-wrap items-center gap-2'>
          <button
            type='button'
            onClick={() => setSelectedGroup('ALL')}
            className={`ef-mono border px-3 py-1.5 text-[11px] font-bold uppercase transition-colors ${
              selectedGroup === 'ALL'
                ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                : 'border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
            }`}
          >
            {pick(lang, '全部', 'ALL')}
          </button>
          {groups.map((grp) => {
            const active = selectedGroup === grp
            return (
              <button
                key={grp}
                type='button'
                onClick={() => setSelectedGroup(grp)}
                className={`ef-mono inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  active
                    ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                <ProviderIcon hints={[grp]} size={14} className='shrink-0' />
                <span>{grp}</span>
              </button>
            )
          })}
        </div>
      )}

      {expired && (
        <div className='border border-[var(--ef-orange)] bg-[var(--ef-orange)]/10 px-4 py-3 text-xs text-[var(--ef-ink)]'>
          {pick(
            lang,
            '检测数据已过期（超过有效期），以下状态均按未知显示，不代表模型健康。请等待下一轮检测更新数据。',
            'Detection data is expired (past its validity window); all statuses below are shown as unknown and do not indicate model health. Wait for the next detection round.'
          )}
        </div>
      )}

      {body}

      <p className='text-[11px] leading-relaxed text-[var(--ef-ink-3)]'>
        {pick(
          lang,
          '数据来源：YMQA 检测（ccfingerprint 知识截止 + IQ Quick + Dubias 身份指纹），全部走站内 API 检测，结果由脚本写入公开快照后由本页拉取；本页不触发任何模型调用。30 日历史仅含实际检测到的天数，缺失的天不补。',
          'Source: YMQA detection (ccfingerprint knowledge cutoff + IQ Quick + Dubias identity fingerprint), all probed via the site API. Results are written to a public snapshot by script and fetched by this page; this page makes no model calls. The 30-day history contains only days actually measured.'
        )}
      </p>
    </div>
  )
}
