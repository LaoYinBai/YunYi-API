import { pick, type Lang } from '../i18n'

// YMQA 报告页的数据层：快照类型、状态映射、过期判断与拉取。
// 与 QualityReportPage 组件分离（react/only-export-components）。
//
// 数据来源：ymqa.py 每轮检测结束写入的公开快照
// /var/www/test-results/ymqa-report.json，由 Caddy 静态服务在
// https://yunyi.silvite.cn/test-results/ymqa-report.json。
// 页面运行时拉取 + 每 5 分钟轮询；检测数据绝不写死进构建产物，
// 打开/刷新页面不触发任何模型调用（只读静态 JSON）。

export const REPORT_URL = '/test-results/ymqa-report.json'
export const REPORT_POLL_MS = 300_000

export type ReportOverall =
  | 'HEALTHY'
  | 'SUSPECTED'
  | 'DEGRADED'
  | 'IDENTITY_MISMATCH'
  | 'UNAVAILABLE'
  | 'UNKNOWN'

export interface ReportItem {
  status: 'ok' | 'bad' | 'unknown'
  detail: string
}

export interface ReportHistoryDay {
  date: string
  overall: ReportOverall
}

export interface ReportModel {
  model: string
  group: string
  overall: ReportOverall
  availability: string
  capability: string
  identity: string
  last_check: string | null
  last_success: string | null
  valid_until: string | null
  availability_30d: number | null
  capability_30d: number | null
  days_with_data: number
  history: ReportHistoryDay[]
  items: {
    api_connectivity: ReportItem
    knowledge_timeliness: ReportItem
    capability_random: ReportItem
    dubias_identity: ReportItem
  }
  engine: string
}

export interface ReportSnapshot {
  generated_at: string | null
  valid_until: string | null
  tool: string
  engines: Record<string, string>
  poll_interval_s: number
  models: ReportModel[]
}

export function statusLabel(overall: ReportOverall, lang: Lang): string {
  switch (overall) {
    case 'HEALTHY':
      return pick(lang, '未发现异常', 'No issues found')
    case 'SUSPECTED':
      return pick(lang, '可疑', 'Suspicious')
    case 'DEGRADED':
      return pick(lang, '降级', 'Degraded')
    case 'IDENTITY_MISMATCH':
      return pick(lang, '身份不符', 'Identity mismatch')
    case 'UNAVAILABLE':
      return pick(lang, '不可用', 'Unavailable')
    default:
      return pick(lang, '未知', 'Unknown')
  }
}

export function formatRate(value: number | null, lang: Lang): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return pick(lang, '未知', 'Unknown')
  }
  return `${(value * 100).toFixed(1)}%`
}

function parseSnapshotTime(value: string | null): number | null {
  if (!value) return null
  // Snapshot times are server-local (Asia/Shanghai, the HK relay's
  // timezone) without an offset marker; parse them as +08:00 so the
  // expiry comparison is correct in any browser timezone.
  const ms = Date.parse(`${value.replace(' ', 'T')}+08:00`)
  return Number.isFinite(ms) ? ms : null
}

export function isSnapshotExpired(
  snap: ReportSnapshot | null,
  nowMs: number = Date.now()
): boolean {
  if (!snap) return false
  const until = parseSnapshotTime(snap.valid_until)
  return until !== null && nowMs > until
}

export function isModelExpired(
  model: ReportModel | null,
  nowMs: number = Date.now()
): boolean {
  if (!model) return false
  const until = parseSnapshotTime(model.valid_until)
  return until !== null && nowMs > until
}

export async function fetchQualityReport(): Promise<ReportSnapshot> {
  const res = await fetch(REPORT_URL, { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`report fetch failed: ${res.status}`)
  }
  const data: unknown = await res.json()
  if (!data || typeof data !== 'object' || !Array.isArray((data as ReportSnapshot).models)) {
    throw new Error('report snapshot has no models array')
  }
  return data as ReportSnapshot
}
