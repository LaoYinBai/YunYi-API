import { api } from '@/lib/api'

import type {
  ModelHealthItem,
  QuotaDataItem,
  TicketCategory,
  TokenItem,
  TopUpRecord,
} from './types'

export async function fetchUserGroups(): Promise<
  Record<string, { desc: string; ratio: number | string }>
> {
  try {
    const res = await api.get('/api/user/self/groups', { skipErrorHandler: true })
    return (res.data?.data ?? {}) as Record<string, { desc: string; ratio: number | string }>
  } catch {
    return {}
  }
}

export async function fetchUserModels(): Promise<string[]> {
  try {
    const res = await api.get('/api/user/models', { skipErrorHandler: true })
    return Array.isArray(res.data?.data) ? (res.data.data as string[]) : []
  } catch {
    return []
  }
}

export async function fetchUserModelsByGroup(group: string): Promise<string[]> {
  try {
    const res = await api.get('/api/user/models', {
      params: { group },
      skipErrorHandler: true,
    })
    return Array.isArray(res.data?.data) ? (res.data.data as string[]) : []
  } catch {
    return []
  }
}

export async function fetchQuotaData(
  isAdmin: boolean,
  startTimestamp: number,
  endTimestamp: number,
  username = ''
): Promise<QuotaDataItem[]> {
  const url = isAdmin ? '/api/data/' : '/api/data/self'
  const res = await api.get(url, {
    params: {
      start_timestamp: startTimestamp,
      end_timestamp: endTimestamp,
      username: isAdmin && username ? username : undefined,
    },
    skipErrorHandler: true,
  })
  return Array.isArray(res.data?.data) ? (res.data.data as QuotaDataItem[]) : []
}

export async function fetchTokens(page = 1, size = 50) {
  const res = await api.get('/api/token/', { params: { p: page, size } })
  return res.data
}

export async function createToken(payload: {
  name: string
  remain_quota: number
  unlimited_quota: boolean
  expired_time: number
  group?: string
  model_limits_enabled?: boolean
  model_limits?: string
  allow_ips?: string
  allow_user_quota_query?: boolean
}) {
  const res = await api.post('/api/token/', payload)
  return res.data
}

export async function updateToken(
  payload: Partial<TokenItem> & { id: number },
  statusOnly = false
) {
  const res = await api.put(
    `/api/token/${statusOnly ? '?status_only=true' : ''}`,
    payload
  )
  return res.data
}

export async function deleteToken(id: number) {
  const res = await api.delete(`/api/token/${id}`)
  return res.data
}

export async function revealTokenKey(id: number): Promise<string | null> {
  const res = await api.post(`/api/token/${id}/key`)
  return res.data?.success ? (res.data.data?.key ?? res.data.data ?? null) : null
}

export async function fetchModelHealth(): Promise<ModelHealthItem[]> {
  try {
    const res = await api.get('/api/pricing/health', { skipErrorHandler: true })
    return res.data?.success && Array.isArray(res.data?.data)
      ? (res.data.data as ModelHealthItem[])
      : []
  } catch {
    return []
  }
}

export async function fetchPricing() {
  const res = await api.get('/api/pricing', { skipErrorHandler: true })
  return res.data
}

export async function fetchLogs(
  isAdmin: boolean,
  params: {
    page?: number
    size?: number
    model?: string
    username?: string
    tokenName?: string
    type?: number
    channel?: number
    startTimestamp?: number
    endTimestamp?: number
  } = {}
) {
  const url = isAdmin ? '/api/log/' : '/api/log/self'
  const res = await api.get(url, {
    params: {
      p: params.page ?? 1,
      size: params.size ?? 20,
      model_name: params.model || undefined,
      username: isAdmin && params.username ? params.username : undefined,
      token_name: params.tokenName || undefined,
      type: params.type || undefined,
      channel: isAdmin && params.channel ? params.channel : undefined,
      start_timestamp: params.startTimestamp || undefined,
      end_timestamp: params.endTimestamp || undefined,
    },
  })
  return res.data
}

export async function fetchAuditLogs(isAdmin: boolean, page = 1, size = 20) {
  const url = isAdmin ? '/api/audit' : '/api/audit/self'
  const res = await api.get(url, { params: { p: page, size } })
  return res.data
}

export async function exportLogsCsv(
  isAdmin: boolean,
  params: {
    model?: string
    username?: string
    tokenName?: string
    type?: number
    channel?: number
    startTimestamp?: number
    endTimestamp?: number
  } = {}
): Promise<Blob> {
  const url = isAdmin ? '/api/log/export' : '/api/log/self/export'
  const res = await api.get(url, {
    params: {
      model_name: params.model || undefined,
      username: isAdmin && params.username ? params.username : undefined,
      token_name: params.tokenName || undefined,
      type: params.type || undefined,
      channel: isAdmin && params.channel ? params.channel : undefined,
      start_timestamp: params.startTimestamp || undefined,
      end_timestamp: params.endTimestamp || undefined,
    },
    responseType: 'blob',
  })
  return res.data as Blob
}

export async function redeemCode(key: string) {
  const res = await api.post('/api/user/topup', { key })
  return res.data
}

export async function fetchTopUpHistory(): Promise<TopUpRecord[]> {
  try {
    const res = await api.get('/api/user/topup/self', { skipErrorHandler: true })
    const data = res.data?.data
    return Array.isArray(data) ? (data as TopUpRecord[]) : []
  } catch {
    return []
  }
}

export async function fetchAffCode(): Promise<string> {
  try {
    const res = await api.get('/api/user/aff', { skipErrorHandler: true })
    return typeof res.data?.data === 'string' ? res.data.data : ''
  } catch {
    return ''
  }
}

export async function transferAffQuota(quota: number) {
  const res = await api.post('/api/user/aff_transfer', { quota })
  return res.data
}

export async function submitTicket(payload: {
  category: TicketCategory
  subject: string
  message: string
  contact_email: string
}): Promise<{ success: boolean; message?: string }> {
  const res = await api.post('/api/ticket', payload, { skipErrorHandler: true })
  return res.data as { success: boolean; message?: string }
}

export interface PlaygroundSearchResult {
  title: string
  url: string
  content: string
}

export async function searchPlaygroundWeb(
  query: string
): Promise<{ success: boolean; message?: string; data?: { query: string; results: PlaygroundSearchResult[] } }> {
  const res = await api.post(
    '/api/user/web_search',
    { query },
    { skipErrorHandler: true }
  )
  return res.data as {
    success: boolean
    message?: string
    data?: { query: string; results: PlaygroundSearchResult[] }
  }
}
