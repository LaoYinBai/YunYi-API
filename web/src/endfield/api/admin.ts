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
