import { api } from '@/lib/api'

import type { ChannelItem, ModelPricingSnapshotEntry } from './types'

export async function fetchChannels(page = 1, size = 50) {
  const res = await api.get('/api/channel/', { params: { p: page, size } })
  return res.data
}

export async function fetchAdminGroups(): Promise<string[]> {
  try {
    const res = await api.get('/api/group/', { skipErrorHandler: true })
    return Array.isArray(res.data?.data) ? (res.data.data as string[]) : ['default']
  } catch {
    return ['default']
  }
}

export async function createChannel(payload: {
  type: number
  name: string
  key: string
  models: string
  group: string
  base_url?: string
  priority?: number
  weight?: number
  model_mapping?: string
}) {
  const res = await api.post('/api/channel/', {
    mode: 'single',
    channel: payload,
  })
  return res.data
}

export async function updateChannel(payload: Partial<ChannelItem> & { id: number }) {
  const res = await api.put('/api/channel/', payload)
  return res.data
}

export async function testChannel(id: number) {
  const res = await api.get(`/api/channel/test/${id}`)
  return res.data
}

export async function testAllChannels() {
  const res = await api.get('/api/channel/test')
  return res.data
}

export async function updateChannelBalance(id: number) {
  const res = await api.get(`/api/channel/update_balance/${id}`)
  return res.data
}

export async function fetchChannelUpstreamModels(id: number) {
  const res = await api.get(`/api/channel/fetch_models/${id}`)
  return res.data
}

export async function previewChannelModels(payload: {
  type: number
  key: string
  base_url?: string
}) {
  const res = await api.post('/api/channel/fetch_models', payload)
  return res.data
}

export async function fetchPresetModelsByType(): Promise<Record<string, string[]>> {
  try {
    const res = await api.get('/api/models', { skipErrorHandler: true })
    return (res.data?.data ?? {}) as Record<string, string[]>
  } catch {
    return {}
  }
}

export async function deleteChannel(id: number) {
  const res = await api.delete(`/api/channel/${id}`)
  return res.data
}

export async function fetchUsers(page = 1, size = 20, keyword = '') {
  if (keyword.trim()) {
    const res = await api.get('/api/user/search', {
      params: { keyword: keyword.trim(), p: page, size },
    })
    return res.data
  }
  const res = await api.get('/api/user/', { params: { p: page, size } })
  return res.data
}

export async function createUser(payload: {
  username: string
  password: string
  display_name?: string
}) {
  const res = await api.post('/api/user/', payload)
  return res.data
}

export async function updateUser(payload: {
  id: number
  username: string
  display_name?: string
  password?: string
  quota?: number
  group?: string
  remark?: string
  aff_code?: string
  aff_ratio?: number
}) {
  const res = await api.put('/api/user/', payload)
  return res.data
}

export async function manageUser(
  id: number,
  action: 'enable' | 'disable' | 'promote' | 'demote'
) {
  const res = await api.post('/api/user/manage', { id, action })
  return res.data
}

export async function deleteUser(id: number, proofToken?: string) {
  const res = await api.delete(`/api/user/${id}`, {
    headers: proofToken ? { 'X-Security-Proof': proofToken } : undefined,
    skipErrorHandler: true,
  })
  return res.data
}

export async function fetchRedemptions(page = 1, size = 20, keyword = '') {
  if (keyword.trim()) {
    const res = await api.get('/api/redemption/search', {
      params: { keyword: keyword.trim(), p: page, size },
    })
    return res.data
  }
  const res = await api.get('/api/redemption/', { params: { p: page, size } })
  return res.data
}

export async function createRedemption(payload: {
  name: string
  quota: number
  count: number
}) {
  const res = await api.post('/api/redemption/', payload)
  return res.data
}

export async function deleteRedemption(id: number) {
  const res = await api.delete(`/api/redemption/${id}`)
  return res.data
}

export async function deleteInvalidRedemptions() {
  const res = await api.delete('/api/redemption/invalid')
  return res.data
}

export async function fetchOptions() {
  const res = await api.get('/api/option/')
  return res.data
}

export async function updateOption(key: string, value: string) {
  const res = await api.put('/api/option/', { key, value })
  return res.data
}

export async function resetModelRatios() {
  const res = await api.post('/api/option/rest_model_ratio')
  return res.data
}

export async function fetchModelPricingConfig(): Promise<ModelPricingSnapshotEntry[]> {
  try {
    const res = await api.get('/api/option/model_pricing', { skipErrorHandler: true })
    const entries = res.data?.data?.entries
    return Array.isArray(entries) ? (entries as ModelPricingSnapshotEntry[]) : []
  } catch {
    return []
  }
}

export interface LedgerDaySummary {
  day: string
  calls: number
  user_calls: number
  test_calls: number
  owner_calls: number
  user_revenue_usd: number
  user_cost_usd: number
  test_cost_usd: number
  owner_cost_usd: number
  op_cost_usd: number
  est_cost_usd: number
  actual_cost_usd: number
  cost_eff_usd: number
  net_profit_usd: number
  reconcile_diff_usd: number
  has_actual: boolean
}

export interface LedgerChannelRow {
  day: string
  channel_id: number
  group_name: string
  calls: number
  user_calls: number
  test_calls: number
  owner_calls: number
  prompt_tokens: number
  completion_tokens: number
  cache_tokens: number
  user_revenue_usd: number
  user_cost_usd: number
  test_cost_usd: number
  owner_cost_usd: number
  op_cost_usd: number
  est_cost_usd: number
  actual_cost_usd: number | null
  cost_eff_usd: number
  reconcile_diff_usd: number | null
  net_profit_usd: number
  reconciled_at: string
}

export interface LedgerPeriodStats {
  total_days: number
  total_user_revenue_usd: number
  total_op_cost_usd: number
  total_smoke_cost_usd: number
  total_owner_cost_usd: number
  total_net_profit_usd: number
  avg_daily_revenue_usd: number
  avg_daily_op_cost_usd: number
  avg_daily_profit_usd: number
  recent7_days: number
  recent7_net_profit_usd: number
  recent7_avg_daily_profit_usd: number
}

export interface LedgerCostRule {
  channel_id: number
  model_name: string
  cost_mode: 'ratio' | 'per_call'
  cost_value: number
  note: string
  updated_at: string
}

export interface LedgerModelContextRow {
  day: string
  channel_id: number
  group_name: string
  model_name: string
  context_bucket: string
  user_calls: number
  prompt_tokens: number
  completion_tokens: number
  cache_tokens: number
  user_revenue_usd: number
  user_cost_usd: number
  est_profit_usd: number
  margin_pct: number
}

export interface LedgerMarginAlert {
  day: string
  severity: 'danger' | 'warning'
  kind: 'channel_negative_margin' | 'channel_reconcile_drift' | 'model_context_margin'
  channel_id: number
  group_name: string
  model_name?: string
  context_bucket?: string
  revenue_usd: number
  cost_usd: number
  profit_usd: number
  margin_pct: number
  reconcile_diff_usd?: number
  message: string
}

export interface AdminLedgerSummaryResponse {
  available: boolean
  selected_day: string
  days: LedgerDaySummary[]
  channels: LedgerChannelRow[]
  rules: LedgerCostRule[]
  period_stats?: LedgerPeriodStats
  model_buckets?: LedgerModelContextRow[]
  margin_alerts?: LedgerMarginAlert[]
}

export async function fetchAdminLedgerSummary(day?: string, days = 14) {
  const res = await api.get('/api/admin/ledger/summary', {
    params: { ...(day ? { day } : {}), days },
  })
  return res.data as { success: boolean; data?: AdminLedgerSummaryResponse; message?: string }
}

export async function updateAdminLedgerRule(payload: {
  channel_id: number
  model_name: string
  cost_mode: 'ratio' | 'per_call'
  cost_value: number
  note: string
}) {
  const res = await api.put('/api/admin/ledger/rule', payload)
  return res.data as { success: boolean; message?: string }
}

export async function reconcileAdminLedger(day?: string) {
  const res = await api.post('/api/admin/ledger/reconcile', null, {
    params: day ? { day } : undefined,
  })
  return res.data as { success: boolean; data?: AdminLedgerSummaryResponse; message?: string }
}
