import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  fetchQualityReport,
  formatRate,
  isSnapshotExpired,
  REPORT_POLL_MS,
  statusLabel,
  type ReportSnapshot,
} from '../quality-report-lib'
import { QualityReportPage } from '../QualityReportPage'

function makeSnapshot(overrides: Partial<ReportSnapshot> = {}): ReportSnapshot {
  return {
    generated_at: '2026-12-22 03:13:14',
    valid_until: '2099-01-01 00:00:00',
    tool: 'ymqa 2.0.0',
    engines: { ccfingerprint: '2.11.0', dubias: 'lmfpd 0.0.1797840568792' },
    poll_interval_s: 300,
    models: [
      {
        model: 'gpt-6.3-astra',
        group: 'GPT企业分组',
        overall: 'HEALTHY',
        availability: 'up',
        capability: 'ok',
        identity: 'unknown',
        last_check: '2026-12-22 02:49:00',
        last_success: '2026-12-22 02:49:00',
        valid_until: '2099-01-01 00:00:00',
        availability_30d: 1,
        capability_30d: 0.986,
        days_with_data: 2,
        history: [
          { date: '2026-12-21', overall: 'HEALTHY' },
          { date: '2026-12-22', overall: 'HEALTHY' },
        ],
        items: {
          api_connectivity: { status: 'ok', detail: '延迟 0.5s' },
          knowledge_timeliness: { status: 'ok', detail: '知识截止 2026-04' },
          capability_random: { status: 'unknown', detail: '暂无数据（仅异常复测/抽检时运行）' },
          dubias_identity: { status: 'ok', detail: '指纹 gpt-6.3-astra（scored）' },
        },
        engine: 'ccfingerprint + Dubias',
      },
    ],
    ...overrides,
  }
}

function mockFetchJson(data: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => data,
  })
}

describe('statusLabel', () => {
  it('maps all six verdicts in zh and en', () => {
    expect(statusLabel('HEALTHY', 'zh')).toBe('未发现异常')
    expect(statusLabel('SUSPECTED', 'zh')).toBe('可疑')
    expect(statusLabel('DEGRADED', 'zh')).toBe('降级')
    expect(statusLabel('IDENTITY_MISMATCH', 'zh')).toBe('身份不符')
    expect(statusLabel('UNAVAILABLE', 'zh')).toBe('不可用')
    expect(statusLabel('UNKNOWN', 'zh')).toBe('未知')
    expect(statusLabel('HEALTHY', 'en')).toBe('No issues found')
    expect(statusLabel('UNKNOWN', 'en')).toBe('Unknown')
  })
})

describe('formatRate', () => {
  it('formats a fraction as a percentage with one decimal', () => {
    expect(formatRate(1, 'zh')).toBe('100.0%')
    expect(formatRate(0.986, 'zh')).toBe('98.6%')
  })

  it('shows unknown for null or non-finite values', () => {
    expect(formatRate(null, 'zh')).toBe('未知')
    expect(formatRate(Number.NaN, 'en')).toBe('Unknown')
  })
})

describe('isSnapshotExpired', () => {
  it('is expired only when valid_until is in the past', () => {
    expect(isSnapshotExpired(makeSnapshot(), Date.parse('2026-12-22T03:00:00'))).toBe(false)
    expect(isSnapshotExpired(makeSnapshot(), Date.parse('2099-01-02T00:00:00'))).toBe(true)
    expect(isSnapshotExpired(makeSnapshot({ valid_until: null }))).toBe(false)
    expect(isSnapshotExpired(null)).toBe(false)
  })
})

describe('fetchQualityReport', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetchJson(makeSnapshot()))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fetches the static snapshot with no-store and returns it', async () => {
    const snap = await fetchQualityReport()
    expect(snap.models).toHaveLength(1)
    expect(snap.models[0].model).toBe('gpt-6.3-astra')
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/test-results/ymqa-report.json',
      { cache: 'no-store' }
    )
  })

  it('throws on HTTP error', async () => {
    vi.stubGlobal('fetch', mockFetchJson(null, false, 404))
    await expect(fetchQualityReport()).rejects.toThrow('404')
  })

  it('throws when the payload has no models array', async () => {
    vi.stubGlobal('fetch', mockFetchJson({ generated_at: 'x' }))
    await expect(fetchQualityReport()).rejects.toThrow('no models array')
  })
})

describe('QualityReportPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('renders one card per model with metrics, history of actual days only, and items', async () => {
    vi.stubGlobal('fetch', mockFetchJson(makeSnapshot()))
    const { unmount } = render(<QualityReportPage lang='zh' />)
    await waitFor(() => expect(screen.getByText('gpt-6.3-astra')).toBeTruthy())
    expect(screen.getByText('未发现异常')).toBeTruthy()
    expect(screen.getByText('100.0%')).toBeTruthy()
    expect(screen.getByText('98.6%')).toBeTruthy()
    expect(screen.getByText('一致')).toBeTruthy()
    expect(screen.getByText('GPT企业分组 · 最近检测于 2026-12-22 02:49:00')).toBeTruthy()
    // History bar: exactly the 2 actual days, never padded to 30.
    const bar = screen.getByRole('list', { name: '过去 30 日检测记录' })
    expect(bar.children).toHaveLength(2)
    expect(screen.getByText('API 连通性')).toBeTruthy()
    expect(screen.getByText('Dubias 身份指纹')).toBeTruthy()
    expect(screen.getByText(/检测引擎：ccfingerprint \+ Dubias/)).toBeTruthy()
    unmount()
  })

  it('shows unknown for a model with no data and does not fabricate numbers', async () => {
    const snap = makeSnapshot()
    snap.models[0].overall = 'UNKNOWN'
    snap.models[0].availability_30d = null
    snap.models[0].capability_30d = null
    snap.models[0].history = []
    snap.models[0].items.dubias_identity = { status: 'unknown', detail: '暂无数据' }
    vi.stubGlobal('fetch', mockFetchJson(snap))
    const { unmount } = render(<QualityReportPage lang='zh' />)
    await waitFor(() => expect(screen.getByText('gpt-6.3-astra')).toBeTruthy())
    expect(screen.getAllByText('未知').length).toBeGreaterThan(0)
    expect(screen.getByText('暂无检测记录')).toBeTruthy()
    expect(screen.queryByText('100.0%')).toBeNull()
    unmount()
  })

  it('shows all statuses as unknown when the snapshot is expired', async () => {
    const snap = makeSnapshot({ valid_until: '2026-12-22 00:00:00' })
    vi.stubGlobal('fetch', mockFetchJson(snap))
    const { unmount } = render(<QualityReportPage lang='zh' />)
    await waitFor(() => expect(screen.getByText('gpt-6.3-astra')).toBeTruthy())
    expect(screen.getByText('检测数据已过期（超过有效期），以下状态均按未知显示，不代表模型健康。请等待下一轮检测更新数据。')).toBeTruthy()
    expect(screen.getAllByText('未知').length).toBeGreaterThan(0)
    expect(screen.queryByText('未发现异常')).toBeNull()
    unmount()
  })

  it('shows an unavailable state when the fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))
    const { unmount } = render(<QualityReportPage lang='zh' />)
    await waitFor(() => expect(screen.getByText('检测数据暂不可用')).toBeTruthy())
    unmount()
  })

  it('polls the snapshot on the 5-minute interval', async () => {
    const fetchMock = mockFetchJson(makeSnapshot())
    vi.stubGlobal('fetch', fetchMock)
    const setIntervalSpy = vi.spyOn(window, 'setInterval')
    const { unmount } = render(<QualityReportPage lang='zh' />)
    await waitFor(() => expect(screen.getByText('gpt-6.3-astra')).toBeTruthy())
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), REPORT_POLL_MS)
    const poll = setIntervalSpy.mock.calls[0][0] as () => void
    poll()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    unmount()
  })
})
