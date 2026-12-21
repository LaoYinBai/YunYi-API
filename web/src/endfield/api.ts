import {
  api,
  applyAuthBundle,
  bootstrapAuthentication,
  clearAuthentication,
} from '@/lib/api'

export interface AnnouncementItem {
  id?: number
  content: string
  publishDate?: string
  type?: 'default' | 'ongoing' | 'success' | 'warning' | 'error'
  extra?: string
}

export interface SystemStatus {
  system_name?: string
  logo?: string
  setup?: boolean
  version?: string
  server_address?: string
  quota_per_unit?: number
  display_in_currency?: boolean
  usd_exchange_rate?: number
  register_enabled?: boolean
  password_login_enabled?: boolean
  password_register_enabled?: boolean
  email_verification?: boolean
  contact_email?: string
  site_texts?: string | Record<string, { zh?: string; en?: string }>
  turnstile_check?: boolean
  turnstile_site_key?: string
  docs_link?: string
  announcements?: AnnouncementItem[]
  [key: string]: unknown
}

export interface UserInfo {
  id: number
  username: string
  display_name?: string
  email?: string
  role: number
  status: number
  quota: number
  used_quota: number
  request_count: number
  group?: string
  remark?: string
  aff_code?: string
  aff_count?: number
  aff_quota?: number
  aff_history_quota?: number
  aff_ratio?: number
}

export interface TokenItem {
  id: number
  name: string
  key: string
  status: number
  remain_quota: number
  used_quota: number
  unlimited_quota: boolean
  expired_time: number
  created_time: number
  accessed_time?: number
  group?: string
  model_limits_enabled?: boolean
  model_limits?: string
  allow_ips?: string
  allow_user_quota_query?: boolean
}

export interface LogItem {
  id: number
  created_at: number
  type: number
  username?: string
  token_name?: string
  model_name: string
  quota: number
  prompt_tokens: number
  completion_tokens: number
  use_time: number
  is_stream?: boolean
  channel?: number
  channel_name?: string
  content?: string
  group?: string
  other?: string
}

export interface QuotaDataItem {
  id?: number
  user_id?: number
  username?: string
  model_name: string
  created_at: number
  use_group?: string
  token_used: number
  count: number
  quota: number
  cache_read_tokens?: number
  cache_creation_tokens?: number
}

export interface ChannelItem {
  id: number
  type: number
  name: string
  status: number
  models: string
  group: string
  base_url?: string
  balance?: number
  used_quota?: number
  response_time?: number
  priority?: number
  weight?: number
  model_mapping?: string
  key?: string
}

export interface PricingItem {
  model_name: string
  quota_type: number
  model_ratio: number
  model_price: number
  completion_ratio: number
  cache_ratio?: number
  create_cache_ratio?: number
  image_ratio?: number
  audio_ratio?: number
  audio_completion_ratio?: number
  enable_groups: string[]
  supported_endpoint_types?: string[]
  description?: string
  owner_by?: string
}

export interface TopUpRecord {
  id: number
  amount: number
  money: number
  trade_no?: string
  payment_method?: string
  create_time: number
  complete_time?: number
  status: string
}

export interface SessionItem {
  sid: string
  ip?: string
  user_agent?: string
  created_at?: number
  last_active_at?: number
  current?: boolean
}

export const CHANNEL_TYPES: Array<{ value: number; label: string }> = [
  { value: 1, label: 'OpenAI' },
  { value: 14, label: 'Anthropic Claude' },
  { value: 24, label: 'Google Gemini' },
  { value: 59, label: 'Sub2API' },
  { value: 60, label: 'New API' },
  { value: 43, label: 'DeepSeek' },
  { value: 20, label: 'OpenRouter' },
  { value: 40, label: 'SiliconFlow' },
  { value: 3, label: 'Azure OpenAI' },
  { value: 41, label: 'Google Vertex AI' },
  { value: 33, label: 'AWS Bedrock' },
  { value: 57, label: 'ChatGPT Subscription (Codex)' },
  { value: 48, label: 'xAI (Grok)' },
  { value: 17, label: 'Aliyun DashScope (通义)' },
  { value: 45, label: 'VolcEngine (火山方舟)' },
  { value: 26, label: 'Zhipu v4 (智谱)' },
  { value: 25, label: 'Moonshot (Kimi)' },
  { value: 35, label: 'MiniMax' },
  { value: 42, label: 'Mistral' },
  { value: 27, label: 'Perplexity' },
  { value: 4, label: 'Ollama' },
  { value: 62, label: 'vLLM' },
  { value: 63, label: 'SGLang' },
  { value: 58, label: 'Advanced Custom' },
  { value: 8, label: 'Custom / OpenAI Compatible' },
]

export function getChannelTypeLabel(type: number): string {
  return CHANNEL_TYPES.find((c) => c.value === type)?.label || `Type ${type}`
}

// ============================================================================
// System & Public
// ============================================================================

export async function fetchStatus(): Promise<SystemStatus> {
  const res = await api.get('/api/status', { skipErrorHandler: true })
  return (res.data?.data ?? {}) as SystemStatus
}

export async function fetchNotice(): Promise<string> {
  try {
    const res = await api.get('/api/notice', { skipErrorHandler: true })
    return typeof res.data?.data === 'string' ? res.data.data : ''
  } catch {
    return ''
  }
}

export async function submitSetup(payload: {
  username: string
  password: string
  confirmPassword: string
  self_use_mode_enabled?: boolean
  demo_site_enabled?: boolean
}) {
  const res = await api.post('/api/setup', payload)
  return res.data
}

// ============================================================================
// Auth & Session
// ============================================================================

export async function loginUser(
  username: string,
  password: string,
  turnstile = ''
) {
  const url = turnstile
    ? `/api/user/login?turnstile=${encodeURIComponent(turnstile)}`
    : '/api/user/login'
  const res = await api.post(url, { username, password })
  if (res.data?.success && res.data?.data && !res.data?.data?.require_verification) {
    applyAuthBundle(res.data.data)
  }
  return res.data
}

export async function verify2FALogin(flowToken: string, code: string) {
  const res = await api.post('/api/user/login/2fa', {
    flow_token: flowToken,
    method: '2fa',
    code: code.trim(),
  })
  if (res.data?.success && res.data?.data) {
    applyAuthBundle(res.data.data)
  }
  return res.data
}

export async function sendPasswordResetEmail(email: string, turnstile = '') {
  const res = await api.get('/api/reset_password', {
    params: { email: email.trim(), turnstile: turnstile || undefined },
    skipErrorHandler: true,
  })
  return res.data
}

export async function resetPasswordWithToken(email: string, token: string) {
  const res = await api.post(
    '/api/user/reset',
    { email: email.trim(), token: token.trim() },
    { skipErrorHandler: true }
  )
  return res.data
}

export interface TwoFAStatusData {
  enabled: boolean
  backup_codes_remaining?: number
}

export interface TwoFASetupPayload {
  secret: string
  qr_code_data: string
  backup_codes: string[]
  flow_token: string
  expires_at: number
}

export async function fetch2FAStatus(): Promise<TwoFAStatusData> {
  try {
    const res = await api.get('/api/user/2fa/status', { skipErrorHandler: true })
    if (res.data?.success && res.data?.data) {
      return res.data.data as TwoFAStatusData
    }
  } catch {
    // ignore
  }
  return { enabled: false }
}

export async function requestSecurityProof(payload: {
  scope: '2fa.setup' | '2fa.disable' | '2fa.backup_codes' | 'admin.user.delete'
  method: 'password' | '2fa'
  password?: string
  code?: string
  context?: Record<string, unknown>
}) {
  const res = await api.post('/api/verify', payload, { skipErrorHandler: true })
  return res.data
}

export async function setup2FA(proofToken: string) {
  const res = await api.post('/api/user/2fa/setup', {}, {
    headers: { 'X-Security-Proof': proofToken },
    skipErrorHandler: true,
  })
  return res.data
}

export async function enable2FA(flowToken: string, code: string) {
  const res = await api.post(
    '/api/user/2fa/enable',
    { flow_token: flowToken, code: code.trim() },
    { skipErrorHandler: true }
  )
  if (res.data?.success && res.data?.data) {
    applyAuthBundle(res.data.data)
  }
  return res.data
}

export async function disable2FA(proofToken: string) {
  const res = await api.post(
    '/api/user/2fa/disable',
    {},
    {
      headers: { 'X-Security-Proof': proofToken },
      skipErrorHandler: true,
    }
  )
  if (res.data?.success && res.data?.data) {
    applyAuthBundle(res.data.data)
  }
  return res.data
}

export async function sendEmailVerificationCode(email: string, turnstile = '') {
  const res = await api.get(
    '/api/verification',
    { params: { email, turnstile }, skipErrorHandler: true }
  )
  return res.data
}

export async function registerUser(
  username: string,
  password: string,
  email = '',
  affCode = '',
  turnstile = '',
  verificationCode = ''
) {
  const url = turnstile
    ? `/api/user/register?turnstile=${encodeURIComponent(turnstile)}`
    : '/api/user/register'
  const res = await api.post(url, {
    username,
    password,
    email,
    aff_code: affCode,
    verification_code: verificationCode || undefined,
  })
  return res.data
}

export async function logoutUser() {
  try {
    await api.post('/api/user/auth/logout', undefined, { skipErrorHandler: true })
  } finally {
    clearAuthentication()
  }
}

export async function restoreSession(): Promise<UserInfo | null> {
  try {
    const outcome = await bootstrapAuthentication()
    if (outcome.kind !== 'authenticated') return null
    const res = await api.get('/api/user/self', { skipErrorHandler: true })
    if (res.data?.success && res.data?.data) {
      return res.data.data as UserInfo
    }
    return null
  } catch {
    return null
  }
}

export async function fetchSelf(): Promise<UserInfo | null> {
  try {
    const res = await api.get('/api/user/self', { skipErrorHandler: true })
    return res.data?.success ? (res.data.data as UserInfo) : null
  } catch {
    return null
  }
}

export async function updateSelf(payload: {
  display_name?: string
  password?: string
  original_password?: string
}) {
  const res = await api.put('/api/user/self', payload)
  return res.data
}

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

// ============================================================================
// Aggregated Telemetry (/api/data)
// ============================================================================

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

// ============================================================================
// Tokens (API Keys)
// ============================================================================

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

// ============================================================================
// Pricing & Logs
// ============================================================================

export interface ModelHealthItem {
  model_name: string
  total: number
  success: number
  availability_pct: number
  avg_latency_ms: number
  recent: number[]
  group_degraded?: Record<string, string>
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

// ============================================================================
// Wallet, Aff & Sessions
// ============================================================================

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

export async function fetchLoginSessions(): Promise<SessionItem[]> {
  try {
    const res = await api.get('/api/user/sessions', { skipErrorHandler: true })
    const list = res.data?.data?.sessions ?? res.data?.data ?? []
    return Array.isArray(list) ? (list as SessionItem[]) : []
  } catch {
    return []
  }
}

export async function deleteLoginSession(sid: string) {
  const res = await api.delete(`/api/user/sessions/${encodeURIComponent(sid)}`)
  return res.data
}

export async function revokeOtherSessions() {
  const res = await api.post('/api/user/sessions/revoke-others')
  return res.data
}

// ============================================================================
// Admin: Channels
// ============================================================================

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

// ============================================================================
// Admin: Users
// ============================================================================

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

// ============================================================================
// Admin: Redemptions & Options & Pricing
// ============================================================================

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

export interface ModelPricingSnapshotEntry {
  model_name: string
  configured?: Record<string, unknown>
  effective?: Record<string, unknown>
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

// ============================================================================
// Formatting Helpers
// ============================================================================

export function formatQuota(quota: number, quotaPerUnit = 500000): string {
  const usd = quota / (quotaPerUnit || 500000)
  return `$${usd.toFixed(usd >= 10 ? 2 : 4)}`
}

export function formatRmb(rmb: number): string {
  if (!Number.isFinite(rmb) || rmb <= 0) return '¥0.00'
  if (rmb < 0.01) return `¥${rmb.toFixed(4)}`
  return `¥${rmb.toFixed(2)}`
}

export function calcCostSavings(
  quota: number,
  quotaPerUnit = 500000,
  usdExchangeRate = 7.3
) {
  const usd = Math.max(0, quota / (quotaPerUnit || 500000))
  const fx = usdExchangeRate && usdExchangeRate > 1 ? usdExchangeRate : 7.3
  // 站点外模 ¥1 = $1 美元额度，对比官方美元原价按 fx 汇率折算
  const actualRmb = usd
  const officialRmb = usd * fx
  const savedRmb = Math.max(0, officialRmb - actualRmb)
  return { usd, fx, actualRmb, officialRmb, savedRmb }
}

export type TicketCategory = 'billing' | 'model' | 'appeal' | 'other'

export async function submitTicket(payload: {
  category: TicketCategory
  subject: string
  message: string
  contact_email: string
}): Promise<ApiEnvelope> {
  const res = await fetch('/api/ticket', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return (await res.json()) as ApiEnvelope
}

export function formatTime(ts: number): string {
  if (!ts) return '—'
  const d = new Date(ts * 1000)
  return d.toLocaleString('zh-CN', { hour12: false })
}
