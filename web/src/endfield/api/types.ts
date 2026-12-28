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
  setting?: string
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
  user_remark?: string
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
  group_model_price?: Record<string, number>
  completion_ratio: number
  cache_ratio?: number
  create_cache_ratio?: number
  image_ratio?: number
  audio_ratio?: number
  audio_completion_ratio?: number
  enable_groups: string[]
  supported_endpoint_types?: string[]
  billing_mode?: string
  billing_expr?: string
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

export interface ModelHealthItem {
  model_name: string
  total: number
  success: number
  availability_pct: number
  avg_latency_ms: number
  recent: number[]
  group_degraded?: Record<string, string>
}

export interface ModelPricingSnapshotEntry {
  model_name: string
  configured?: Record<string, unknown>
  effective?: Record<string, unknown>
}

export type TicketCategory = 'billing' | 'model' | 'appeal' | 'other'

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
