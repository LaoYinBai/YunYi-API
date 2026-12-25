import { Check, Copy, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'

import {
  fetchUserModelsByGroup,
  revealTokenKey,
  updateToken,
  type SystemStatus,
  type TokenItem,
} from './api'
import { getGroupCategory } from './catalog'
import { EndfieldModal } from './EndfieldModal'
import { EndfieldSelect } from './EndfieldSelect'
import { pick, type Lang } from './i18n'
import { ProviderIcon } from './ProviderIcon'

type CCSwitchApp =
  | 'claude'
  | 'claude-desktop'
  | 'codex'
  | 'gemini'
  | 'agy'
  | 'grokbuild'
  | 'opencode'
  | 'openclaw'
  | 'hermes'
  | 'pi'
  | 'mcode'
  | 'kimi'
  | 'dsh'
  | 'omp'
  | 'copilot'
  | 'workbuddy'
  | 'zcode'

interface AppPreset {
  id: CCSwitchApp
  label: string
  apiFormat: 'anthropic' | 'openai_responses' | 'gemini_native' | 'openai_chat'
  includeV1: boolean
  // CC Switch rejects a provider import for these apps when `model` is empty.
  requiresModel?: boolean
  hintZh: string
  hintEn: string
}

const APP_PRESETS: AppPreset[] = [
  {
    id: 'claude',
    label: 'Claude Code',
    apiFormat: 'anthropic',
    includeV1: false,
    hintZh: 'Anthropic Messages 协议（端点不带 /v1）',
    hintEn: 'Anthropic Messages format (root origin without /v1)',
  },
  {
    id: 'claude-desktop',
    label: 'Claude Desktop',
    apiFormat: 'anthropic',
    includeV1: false,
    hintZh: 'Anthropic Messages 协议（端点不带 /v1）',
    hintEn: 'Anthropic Messages format (root origin without /v1)',
  },
  {
    id: 'codex',
    label: 'Codex',
    apiFormat: 'openai_responses',
    includeV1: true,
    hintZh: 'OpenAI Responses 协议（端点含 /v1）',
    hintEn: 'OpenAI Responses format (endpoint with /v1)',
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    apiFormat: 'gemini_native',
    includeV1: false,
    hintZh: 'Gemini 原生协议（端点不带 /v1）',
    hintEn: 'Gemini native format (root origin without /v1)',
  },
  {
    id: 'agy',
    label: 'Antigravity CLI',
    apiFormat: 'gemini_native',
    includeV1: false,
    hintZh: 'Gemini 原生协议（端点不带 /v1）',
    hintEn: 'Gemini native format (root origin without /v1)',
  },
  {
    id: 'grokbuild',
    label: 'Grok Build',
    apiFormat: 'openai_responses',
    includeV1: true,
    hintZh: 'OpenAI Responses 协议（端点含 /v1）',
    hintEn: 'OpenAI Responses format (endpoint with /v1)',
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    apiFormat: 'openai_chat',
    includeV1: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'openclaw',
    label: 'OpenClaw',
    apiFormat: 'openai_chat',
    includeV1: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'hermes',
    label: 'Hermes',
    apiFormat: 'openai_chat',
    includeV1: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'pi',
    label: 'Pi',
    apiFormat: 'openai_chat',
    includeV1: true,
    requiresModel: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'mcode',
    label: 'MiniMax Code',
    apiFormat: 'openai_chat',
    includeV1: true,
    requiresModel: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'kimi',
    label: 'Kimi Code',
    apiFormat: 'openai_chat',
    includeV1: true,
    requiresModel: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'dsh',
    label: 'DeepSeek Harness',
    apiFormat: 'openai_chat',
    includeV1: true,
    requiresModel: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'omp',
    label: 'Oh My Pi',
    apiFormat: 'openai_chat',
    includeV1: true,
    requiresModel: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot CLI',
    apiFormat: 'openai_chat',
    includeV1: true,
    requiresModel: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'workbuddy',
    label: 'WorkBuddy',
    apiFormat: 'openai_chat',
    includeV1: true,
    requiresModel: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
  {
    id: 'zcode',
    label: 'ZCode',
    apiFormat: 'openai_chat',
    includeV1: true,
    requiresModel: true,
    hintZh: 'OpenAI Chat 兼容协议（端点含 /v1）',
    hintEn: 'OpenAI Chat format (endpoint with /v1)',
  },
]

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary)
}

function buildUsageScript(quotaPerUnit: number): string {
  const ratio = Math.max(1, Math.round(quotaPerUnit || 500000))
  return `({
  request: {
    url: "{{baseUrl}}".replace(/\\/+$/, "").replace(/\\/v1$/, "") + "/api/usage/token/",
    method: "GET",
    headers: {
      "Authorization": "Bearer {{apiKey}}"
    }
  },
  extractor: function (res) {
    var d = res && res.data;
    if (!d) {
      return { isValid: false, invalidMessage: (res && res.message) || "Query failed" };
    }
    var r = ${ratio};
    var uq = d.user_quota;
    var rd = function (v) { return Math.round(v * 10000) / 10000; };
    if (d.unlimited_quota) {
      if (uq && typeof uq.total_available === "number") {
        var rem = rd(uq.total_available / r);
        var used = rd((uq.total_used || 0) / r);
        return {
          isValid: true,
          planName: d.name || "Account Balance",
          remaining: rem,
          used: used,
          total: rd(rem + used),
          unit: "USD",
          extra: "Account quota"
        };
      }
      return {
        isValid: true,
        planName: d.name || "Unlimited",
        used: rd((d.total_used || 0) / r),
        unit: "USD",
        extra: "Unlimited token"
      };
    }
    var tRem = rd((d.total_available || 0) / r);
    var tUsed = rd((d.total_used || 0) / r);
    var out = {
      isValid: true,
      planName: d.name || "Token Quota",
      remaining: tRem,
      used: tUsed,
      total: rd(tRem + tUsed),
      unit: "USD"
    };
    if (uq && typeof uq.total_available === "number") {
      out.extra = "Acct: $" + (uq.total_available / r).toFixed(2);
    }
    return out;
  }
})`
}

function getRecommendedApp(group?: string): CCSwitchApp {
  if (!group) return 'codex'
  const cat = getGroupCategory(group)
  if (cat === 'openai') return 'codex'
  if (cat === 'anthropic') return 'claude-desktop'
  if (cat === 'gemini') return 'agy'
  return 'opencode'
}

function getAppMismatchWarning(
  group: string | undefined,
  app: CCSwitchApp,
  appLabel: string,
  lang: Lang
): string | null {
  if (!group) return null
  const cat = getGroupCategory(group)
  if (cat === 'openai' && (app === 'claude' || app === 'claude-desktop' || app === 'gemini' || app === 'agy')) {
    return pick(
      lang,
      `当前密钥属于 GPT / OpenAI 分组（${group}），推荐接入 Codex；导入「${appLabel}」将无法正常调用。`,
      `This key belongs to a GPT / OpenAI group (${group}). Use Codex instead—"${appLabel}" will fail.`
    )
  }
  if (cat === 'anthropic' && (app === 'codex' || app === 'gemini' || app === 'agy')) {
    return pick(
      lang,
      `当前密钥属于 Claude 分组（${group}），推荐接入 Claude Desktop（或 Claude Code）；导入「${appLabel}」将无法正常调用。`,
      `This key belongs to a Claude group (${group}). Use Claude Desktop (or Claude Code)—"${appLabel}" will fail.`
    )
  }
  if (cat === 'gemini' && (app === 'codex' || app === 'claude' || app === 'claude-desktop')) {
    return pick(
      lang,
      `当前密钥属于 Gemini 分组（${group}），推荐接入 Antigravity CLI（或 Gemini CLI）；导入「${appLabel}」将无法正常调用。`,
      `This key belongs to a Gemini group (${group}). Use Antigravity CLI (or Gemini CLI)—"${appLabel}" will fail.`
    )
  }
  return null
}

interface CCSwitchModalProps {
  open: boolean
  token: TokenItem | null
  revealedKey?: string
  status: SystemStatus
  availableModels: string[]
  lang: Lang
  onClose: () => void
  onTokenUpdated: () => Promise<void>
}

export function CCSwitchModal({
  open,
  token,
  revealedKey,
  status,
  availableModels,
  lang,
  onClose,
  onTokenUpdated,
}: CCSwitchModalProps) {
  const [app, setApp] = useState<CCSwitchApp>('claude')
  const [providerName, setProviderName] = useState('')
  const [model, setModel] = useState('')
  const [haikuModel, setHaikuModel] = useState('')
  const [sonnetModel, setSonnetModel] = useState('')
  const [opusModel, setOpusModel] = useState('')
  const [fableModel, setFableModel] = useState('')
  const [syncBalance, setSyncBalance] = useState(true)
  const [enableUserQuotaOnToken, setEnableUserQuotaOnToken] = useState(true)
  const [autoInterval, setAutoInterval] = useState('10')
  const [busy, setBusy] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [err, setErr] = useState('')
  // Models scoped to the token's group (null = fall back to all models the
  // user can see, used when the token follows the user default group).
  const [groupModels, setGroupModels] = useState<string[] | null>(null)

  const siteName =
    status.system_name && status.system_name !== 'New API'
      ? status.system_name
      : 'YunYi API'
  const rawOrigin = (() => {
    const base = (status.server_address || window.location.origin).trim().replace(/\/+$/, '')
    if (!base) return window.location.origin.replace(/\/+$/, '')
    if (/^https?:\/\//i.test(base)) return base
    const proto = typeof window !== 'undefined' && window.location.protocol ? window.location.protocol : 'https:'
    return `${proto}//${base.replace(/^\/+/, '')}`
  })()
  const quotaPerUnit = status.quota_per_unit || 500000

  useEffect(() => {
    if (!open || !token) return
    setErr('')
    setCopiedLink(false)
    setApp(getRecommendedApp(token.group))
    setProviderName(`${token.name} · ${siteName}`)
    setModel('')
    setHaikuModel('')
    setSonnetModel('')
    setOpusModel('')
    setFableModel('')
    setSyncBalance(true)
    setEnableUserQuotaOnToken(true)
    setAutoInterval('10')
  }, [open, token, siteName])

  // Only models of the token's own group can actually be called with this
  // key, so the dropdowns list that group's models. A token without an
  // explicit group keeps the full list.
  useEffect(() => {
    if (!open || !token) return
    if (!token.group) {
      setGroupModels(null)
      return
    }
    let cancelled = false
    void fetchUserModelsByGroup(token.group).then((list) => {
      if (cancelled) return
      setGroupModels(list)
      setModel((prev) => (prev && !list.includes(prev) ? '' : prev))
      setHaikuModel((prev) => (prev && !list.includes(prev) ? '' : prev))
      setSonnetModel((prev) => (prev && !list.includes(prev) ? '' : prev))
      setOpusModel((prev) => (prev && !list.includes(prev) ? '' : prev))
      setFableModel((prev) => (prev && !list.includes(prev) ? '' : prev))
    })
    return () => {
      cancelled = true
    }
  }, [open, token])

  if (!open || !token || typeof document === 'undefined') return null

  const preset = APP_PRESETS.find((p) => p.id === app) || APP_PRESETS[0]
  const endpoint = preset.includeV1 ? `${rawOrigin}/v1` : rawOrigin
  const modelList = groupModels ?? availableModels
  const mismatchWarning = getAppMismatchWarning(token.group, app, preset.label, lang)

  const isNonHttpsNonLocal = (() => {
    try {
      const u = new URL(rawOrigin)
      const isLocal =
        u.hostname === 'localhost' ||
        u.hostname === '127.0.0.1' ||
        u.hostname === '::1'
      return u.protocol !== 'https:' && !isLocal
    } catch {
      return false
    }
  })()

  const buildDeepLink = async (): Promise<string | null> => {
    setErr('')
    // CC Switch rejects a provider import for these apps when `model` is
    // empty — refuse before touching anything (including the token's quota
    // permission), so a refused link never leaves a side effect behind.
    if (preset.requiresModel && !model.trim()) {
      setErr(
        pick(
          lang,
          '该客户端必须选择默认模型',
          'This client requires a default model'
        )
      )
      return null
    }
    if (syncBalance && token.allow_user_quota_query === false && enableUserQuotaOnToken) {
      const upd = await updateToken(
        {
          id: token.id,
          name: token.name,
          expired_time: token.expired_time,
          remain_quota: token.remain_quota,
          unlimited_quota: token.unlimited_quota,
          model_limits_enabled: token.model_limits_enabled,
          model_limits: token.model_limits,
          allow_ips: token.allow_ips,
          group: token.group,
          allow_user_quota_query: true,
        },
        false
      )
      if (!upd?.success) {
        setErr(
          upd?.message ||
            pick(lang, '开启密钥账户余额查询权限失败', 'Failed to enable account quota query')
        )
        return null
      }
      await onTokenUpdated()
    }

    let key = revealedKey || token.key
    if (!key || key.includes('***')) {
      const fetched = await revealTokenKey(token.id)
      if (fetched) key = fetched
    }
    if (!key || key.includes('***')) {
      setErr(pick(lang, '未能读取完整密钥，请重试', 'Could not reveal full API key'))
      return null
    }
    const fullKey = key.startsWith('sk-') ? key : `sk-${key}`

    const params = new URLSearchParams()
    params.set('resource', 'provider')
    params.set('app', app)
    params.set('name', providerName.trim() || `${token.name} · ${siteName}`)
    params.set('endpoint', endpoint)
    params.set('apiKey', fullKey)
    params.set('apiFormat', preset.apiFormat)
    params.set('homepage', rawOrigin)
    if (rawOrigin.startsWith('https://') && !isNonHttpsNonLocal) {
      params.set('iconUrl', `${rawOrigin}/logo.png`)
    }
    if (model.trim()) params.set('model', model.trim())
    if (app === 'claude' || app === 'claude-desktop') {
      if (haikuModel.trim()) params.set('haikuModel', haikuModel.trim())
      if (sonnetModel.trim()) params.set('sonnetModel', sonnetModel.trim())
      if (opusModel.trim()) params.set('opusModel', opusModel.trim())
      if (fableModel.trim()) params.set('fableModel', fableModel.trim())
    }
    if (syncBalance) {
      params.set('usageScript', encodeBase64Utf8(buildUsageScript(quotaPerUnit)))
      params.set('usageEnabled', 'true')
      if (Number(autoInterval) > 0) {
        params.set('usageAutoInterval', autoInterval)
      }
    }
    return `ccswitch://v1/import?${params.toString()}`
  }

  const handleLaunch = async () => {
    setBusy(true)
    try {
      const link = await buildDeepLink()
      if (!link) return
      window.location.href = link
    } finally {
      setBusy(false)
    }
  }

  const handleCopyLink = async () => {
    setBusy(true)
    try {
      const link = await buildDeepLink()
      if (!link) return
      await navigator.clipboard?.writeText(link)
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 1800)
    } finally {
      setBusy(false)
    }
  }

  return (
    <EndfieldModal
      open={Boolean(token)}
      onClose={onClose}
      size='xl'
      layer='nested'
      eyebrow={'// CC_SWITCH · ONE_CLICK_IMPORT'}
      title={pick(lang, '一键接入 CC Switch', 'Import to CC Switch')}
      bodyClassName='space-y-4 p-6 text-xs'
      footer={
        <>
          <a
            href='https://ccswitch.io'
            target='_blank'
            rel='noreferrer'
            className='ef-mono inline-flex items-center gap-1 text-[11px] text-[var(--ef-ink-2)] underline underline-offset-4 hover:text-[var(--ef-ink)]'
          >
            <span>{pick(lang, '尚未安装 CC Switch？前往下载', 'Need CC Switch?')}</span>
            <ExternalLink className='size-3' />
          </a>

          <div className='flex items-center gap-2'>
            <button
              type='button'
              disabled={busy}
              onClick={() => void handleCopyLink()}
              className='ef-btn-outline inline-flex items-center gap-1.5 px-3.5 py-2 text-xs'
            >
              {copiedLink ? (
                <Check className='size-3.5 text-[var(--ef-green)]' />
              ) : (
                <Copy className='size-3.5' />
              )}
              <span>
                {copiedLink
                  ? pick(lang, '已复制链接', 'Copied')
                  : pick(lang, '复制导入链接', 'Copy Link')}
              </span>
            </button>
            <button
              type='button'
              disabled={busy}
              onClick={() => void handleLaunch()}
              className='ef-btn-signal ef-cut-btn inline-flex items-center gap-1.5 px-5 py-2 text-xs uppercase'
            >
              <ExternalLink className='size-3.5' />
              <span>
                {busy
                  ? 'PREPARING...'
                  : pick(lang, '一键拉起 CC Switch', 'Open CC Switch')}
              </span>
            </button>
          </div>
        </>
      }
    >
          {err && (
            <div className='border border-[var(--ef-red)] bg-[var(--ef-red)]/10 px-3 py-2 text-[var(--ef-red)]'>
              {err}
            </div>
          )}

          {/* Client Picker */}
          <div>
            <div className='ef-eyebrow mb-2'>
              {pick(lang, 'TARGET_CLIENT // 选择目标客户端', 'TARGET CLIENT')}
            </div>
            <div className='flex flex-wrap gap-1.5'>
              {APP_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type='button'
                  onClick={() => {
                    setApp(p.id)
                    setErr('')
                  }}
                  className={`ef-mono px-3 py-1.5 text-xs font-bold transition-colors ${
                    app === p.id
                      ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                      : 'border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className='mt-1.5 text-[11px] text-[var(--ef-ink-2)]'>
              {lang === 'zh' ? preset.hintZh : preset.hintEn} ·{' '}
              <span className='ef-mono'>{endpoint}</span>
            </div>
            {mismatchWarning && (
              <div className='mt-2 border border-[var(--ef-red)] bg-[var(--ef-red)]/10 px-3 py-2 text-xs font-semibold text-[var(--ef-red)]'>
                {mismatchWarning}
              </div>
            )}
          </div>

          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, '供应商卡片名称', 'PROVIDER NAME')}
              </label>
              <input
                className='ef-input'
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block' htmlFor='ef-ccswitch-model'>
                {preset.requiresModel
                  ? pick(lang, '默认模型（必填）', 'DEFAULT MODEL (REQUIRED)')
                  : pick(lang, '默认模型（原生模型可留空）', 'DEFAULT MODEL (OPTIONAL)')}
              </label>
              <EndfieldSelect
                id='ef-ccswitch-model'
                mono
                value={model}
                onValueChange={(v) => {
                  setModel(v)
                  if (v) setErr('')
                }}
                options={[
                  { value: '', label: pick(lang, '留空', 'Leave blank') },
                  ...modelList.map((m) => ({
                    value: m,
                    label: m,
                    icon: <ProviderIcon hints={[m]} size={14} />,
                  })),
                ]}
              />
            </div>
          </div>

          {(app === 'claude' || app === 'claude-desktop') && (
            <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40 p-3.5'>
              <div className='ef-eyebrow mb-2 text-[10px]'>
                {pick(
                  lang,
                  'CLAUDE_MODEL_MAP // 模型别名映射（仅非原生模型如 DeepSeek/Kimi 需填写）',
                  'CLAUDE MODEL ALIASES (OPTIONAL)'
                )}
              </div>
              <div className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
                <EndfieldSelect
                  mono
                  ariaLabel='Haiku model'
                  triggerClassName='py-1.5'
                  value={haikuModel}
                  onValueChange={setHaikuModel}
                  options={[
                    { value: '', label: pick(lang, '留空', 'Leave blank') },
                    ...modelList.map((m) => ({
                      value: m,
                      label: m,
                      icon: <ProviderIcon hints={[m]} size={14} />,
                    })),
                  ]}
                />
                <EndfieldSelect
                  mono
                  ariaLabel='Sonnet model'
                  triggerClassName='py-1.5'
                  value={sonnetModel}
                  onValueChange={setSonnetModel}
                  options={[
                    { value: '', label: pick(lang, '留空', 'Leave blank') },
                    ...modelList.map((m) => ({
                      value: m,
                      label: m,
                      icon: <ProviderIcon hints={[m]} size={14} />,
                    })),
                  ]}
                />
                <EndfieldSelect
                  mono
                  ariaLabel='Opus model'
                  triggerClassName='py-1.5'
                  value={opusModel}
                  onValueChange={setOpusModel}
                  options={[
                    { value: '', label: pick(lang, '留空', 'Leave blank') },
                    ...modelList.map((m) => ({
                      value: m,
                      label: m,
                      icon: <ProviderIcon hints={[m]} size={14} />,
                    })),
                  ]}
                />
                <EndfieldSelect
                  mono
                  ariaLabel='Fable model'
                  triggerClassName='py-1.5'
                  value={fableModel}
                  onValueChange={setFableModel}
                  options={[
                    { value: '', label: pick(lang, '留空', 'Leave blank') },
                    ...modelList.map((m) => ({
                      value: m,
                      label: m,
                      icon: <ProviderIcon hints={[m]} size={14} />,
                    })),
                  ]}
                />
              </div>
            </div>
          )}

          {/* Balance Query Script Settings */}
          <div className='space-y-2.5 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-4'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <label className='inline-flex cursor-pointer items-center gap-2 font-semibold'>
                <input
                  type='checkbox'
                  className='size-3.5 accent-[var(--ef-signal)]'
                  checked={syncBalance}
                  onChange={(e) => setSyncBalance(e.target.checked)}
                />
                <span>
                  {pick(
                    lang,
                    '同时写入余额查询脚本（直接在 CC Switch 查看额度余额）',
                    'Include Balance Query Script (view quota inside CC Switch)'
                  )}
                </span>
              </label>

              {syncBalance && (
                <EndfieldSelect
                  mono
                  triggerClassName='w-auto min-w-[140px] py-1 text-[11px]'
                  value={autoInterval}
                  onValueChange={setAutoInterval}
                  options={[
                    { value: '0', label: pick(lang, '仅手动刷新', 'Manual only') },
                    { value: '5', label: pick(lang, '每 5 分钟刷新', 'Every 5m') },
                    { value: '10', label: pick(lang, '每 10 分钟刷新', 'Every 10m') },
                    { value: '30', label: pick(lang, '每 30 分钟刷新', 'Every 30m') },
                  ]}
                />
              )}
            </div>

            <div className='text-[11px] text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '仅使用当前 API Key 请求只读接口 /api/usage/token/，无需暴露账号登录令牌。',
                'Authenticates read-only /api/usage/token/ using this API key only.'
              )}
            </div>

            {syncBalance && token.allow_user_quota_query === false && (
              <label className='flex cursor-pointer items-center gap-2 border-t border-[var(--ef-rule)] pt-2 text-[11px] text-[var(--ef-signal)]'>
                <input
                  type='checkbox'
                  className='size-3.5 accent-[var(--ef-signal)]'
                  checked={enableUserQuotaOnToken}
                  onChange={(e) => setEnableUserQuotaOnToken(e.target.checked)}
                />
                <span>
                  {pick(
                    lang,
                    '该旧密钥当前未开启「账户总余额查询权限」，导入时自动为我开启',
                    'This legacy key currently disables account quota query — enable automatically on import'
                  )}
                </span>
              </label>
            )}

            {syncBalance && isNonHttpsNonLocal && (
              <div className='border-l-2 border-[var(--ef-signal)] bg-[var(--ef-panel)] px-3 py-2 text-[11px] text-[var(--ef-ink-2)]'>
                {pick(
                  lang,
                  '提示：当前站点地址为 HTTP 非本机域名。生产环境启用 HTTPS 并在「系统参数 -> 站点公网地址」填写 https://... 后，CC Switch 才能正常执行余额查询。',
                  'Note: CC Switch requires an HTTPS endpoint for balance queries on non-localhost domains.'
                )}
              </div>
            )}
          </div>
    </EndfieldModal>
  )
}
