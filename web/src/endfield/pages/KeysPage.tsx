import {
  Check,
  Copy,
  Eye,
  Pencil,
  Plus,
  Power,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { EndfieldSelect } from '../EndfieldSelect'
import { ProviderIcon } from '../ProviderIcon'

import {
  createToken,
  deleteToken,
  fetchTokens,
  fetchUserGroups,
  fetchUserModels,
  formatQuota,
  formatTime,
  revealTokenKey,
  updateToken,
  type SystemStatus,
  type TokenItem,
} from '../api'
import { CCSwitchModal } from '../CCSwitchModal'
import { ConfirmModal } from '../ConfirmModal'
import { pick, tr, type Lang } from '../i18n'

interface KeysPageProps {
  status: SystemStatus
  lang: Lang
}

interface TokenFormState {
  id: number | null
  name: string
  unlimited: boolean
  quotaUsd: string
  expiryMode: 'never' | '7d' | '30d' | 'custom'
  customExpiry: string
  group: string
  modelLimitsEnabled: boolean
  selectedModels: string[]
  allowIps: string
  allowUserQuotaQuery: boolean
}

const DEFAULT_FORM: TokenFormState = {
  id: null,
  name: '',
  unlimited: true,
  quotaUsd: '10',
  expiryMode: 'never',
  customExpiry: '',
  group: '',
  modelLimitsEnabled: false,
  selectedModels: [],
  allowIps: '',
  allowUserQuotaQuery: true,
}

function toDatetimeLocal(unixSec: number): string {
  if (!unixSec || unixSec <= 0) return ''
  const d = new Date(unixSec * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`
}

export function KeysPage({ status, lang }: KeysPageProps) {
  const [tokens, setTokens] = useState<TokenItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<TokenFormState>(DEFAULT_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [revealedKeys, setRevealedKeys] = useState<Record<number, string>>({})
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [copiedCurlId, setCopiedCurlId] = useState<number | null>(null)
  const [copiedEndpoint, setCopiedEndpoint] = useState(false)
  const [groups, setGroups] = useState<
    Record<string, { desc: string; ratio: number | string; base_ratio?: number }>
  >({})
  const [availableModels, setAvailableModels] = useState<string[]>([])
  const [modelSearch, setModelSearch] = useState('')
  const [pendingDelete, setPendingDelete] = useState<TokenItem | null>(null)
  const [ccSwitchToken, setCcSwitchToken] = useState<TokenItem | null>(null)
  const [issuedModal, setIssuedModal] = useState<{
    token: TokenItem
    fullKey: string
  } | null>(null)
  const [copiedIssuedField, setCopiedIssuedField] = useState<'url' | 'key' | null>(null)

  const quotaPerUnit = status.quota_per_unit || 500000
  const baseUrl = `${(status.server_address || window.location.origin).replace(/\/+$/, '')}/v1`

  const loadTokens = async (): Promise<TokenItem[]> => {
    setLoading(true)
    try {
      const res = await fetchTokens(1, 100)
      const list = res?.data?.items ?? res?.data ?? []
      const arr = Array.isArray(list) ? (list as TokenItem[]) : []
      // 测试连通用的密钥只留后台，控制台前端不展示
      const visible = arr.filter((t) => !t.name.startsWith('__smoke_test'))
      setTokens(visible)
      return visible
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadTokens()
    void fetchUserGroups().then(setGroups)
    void fetchUserModels().then(setAvailableModels)
  }, [])

  const openCreate = () => {
    setError('')
    setModelSearch('')
    setForm(DEFAULT_FORM)
    setShowForm(true)
  }

  const openEdit = (tok: TokenItem) => {
    setError('')
    setModelSearch('')
    const existingModels = tok.model_limits
      ? tok.model_limits
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
    setForm({
      id: tok.id,
      name: tok.name,
      unlimited: Boolean(tok.unlimited_quota),
      quotaUsd: ((tok.remain_quota || 0) / quotaPerUnit).toFixed(2),
      expiryMode: tok.expired_time > 0 ? 'custom' : 'never',
      customExpiry: tok.expired_time > 0 ? toDatetimeLocal(tok.expired_time) : '',
      group: tok.group || '',
      modelLimitsEnabled: Boolean(tok.model_limits_enabled),
      selectedModels: existingModels,
      allowIps: tok.allow_ips || '',
      allowUserQuotaQuery: tok.allow_user_quota_query !== false,
    })
    setShowForm(true)
  }

  const computeExpiredTime = (): number => {
    const now = Math.floor(Date.now() / 1000)
    if (form.expiryMode === 'never') return -1
    if (form.expiryMode === '7d') return now + 7 * 86400
    if (form.expiryMode === '30d') return now + 30 * 86400
    if (form.customExpiry) {
      const ms = new Date(form.customExpiry).getTime()
      if (!Number.isNaN(ms) && ms > 0) return Math.floor(ms / 1000)
    }
    return -1
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!form.name.trim()) {
      setError(pick(lang, '请输入密钥名称', 'Please enter a key name'))
      return
    }
    setSubmitting(true)
    try {
      const remainQuota = form.unlimited
        ? 0
        : Math.max(0, Math.round(Number(form.quotaUsd || 0) * quotaPerUnit))
      const expiredTime = computeExpiredTime()
      const payload = {
        name: form.name.trim(),
        remain_quota: remainQuota,
        unlimited_quota: form.unlimited,
        expired_time: expiredTime,
        group: form.group,
        model_limits_enabled: form.modelLimitsEnabled,
        model_limits: form.modelLimitsEnabled ? form.selectedModels.join(',') : '',
        allow_ips: form.allowIps.trim(),
        allow_user_quota_query: form.allowUserQuotaQuery,
      }
      const res =
        form.id !== null
          ? await updateToken({ id: form.id, ...payload }, false)
          : await createToken(payload)
      if (!res?.success) {
        setError(
          res?.message ||
            pick(
              lang,
              form.id !== null ? '更新失败' : '创建失败',
              form.id !== null ? 'Update failed' : 'Creation failed'
            )
        )
        return
      }
      const wasCreate = form.id === null
      const createdName = form.name.trim()
      setShowForm(false)
      setForm(DEFAULT_FORM)
      const refreshed = await loadTokens()
      if (wasCreate) {
        const candidates = refreshed.filter((t) => t.name === createdName)
        const newest =
          (candidates.length > 0 ? candidates : refreshed).sort((a, b) => b.id - a.id)[0]
        if (newest) {
          let fullKey = newest.key || ''
          if (!fullKey || fullKey.includes('***')) {
            const fetched = await revealTokenKey(newest.id)
            if (fetched) {
              fullKey = fetched
              setRevealedKeys((prev) => ({ ...prev, [newest.id]: fetched }))
            }
          }
          let formattedKey = ''
          if (fullKey) {
            formattedKey = fullKey.startsWith('sk-') ? fullKey : `sk-${fullKey}`
          }
          setCopiedIssuedField(null)
          setIssuedModal({ token: newest, fullKey: formattedKey })
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  const getFullKey = async (tok: TokenItem): Promise<string | null> => {
    let key = revealedKeys[tok.id] || tok.key
    if (!key || key.includes('***')) {
      const fetched = await revealTokenKey(tok.id)
      if (fetched) {
        key = fetched
        setRevealedKeys((prev) => ({ ...prev, [tok.id]: fetched }))
      }
    }
    if (!key) return null
    return key.startsWith('sk-') ? key : `sk-${key}`
  }

  const handleReveal = async (tok: TokenItem) => {
    if (revealedKeys[tok.id]) return
    const key = await revealTokenKey(tok.id)
    if (key) {
      setRevealedKeys((prev) => ({ ...prev, [tok.id]: key }))
    }
  }

  const handleCopy = async (tok: TokenItem) => {
    const full = await getFullKey(tok)
    if (full) {
      void navigator.clipboard?.writeText(full)
      setCopiedId(tok.id)
      window.setTimeout(() => setCopiedId(null), 1500)
    }
  }

  const handleCopyCurl = async (tok: TokenItem) => {
    const full = await getFullKey(tok)
    if (!full) return
    const sampleModel =
      (tok.model_limits_enabled && tok.model_limits
        ? tok.model_limits.split(',')[0]?.trim()
        : '') ||
      availableModels[0] ||
      'gpt-4o-mini'
    const snippet = `curl ${baseUrl}/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ${full}" \\\n  -d '{"model":"${sampleModel}","messages":[{"role":"user","content":"Hello"}]}'`
    void navigator.clipboard?.writeText(snippet)
    setCopiedCurlId(tok.id)
    window.setTimeout(() => setCopiedCurlId(null), 1800)
  }

  const handleToggle = async (tok: TokenItem) => {
    const nextStatus = tok.status === 1 ? 2 : 1
    await updateToken({ id: tok.id, status: nextStatus }, true)
    await loadTokens()
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    const id = pendingDelete.id
    setPendingDelete(null)
    await deleteToken(id)
    await loadTokens()
  }

  const toggleModelSelection = (modelName: string) => {
    setForm((prev) => {
      const exists = prev.selectedModels.includes(modelName)
      return {
        ...prev,
        selectedModels: exists
          ? prev.selectedModels.filter((m) => m !== modelName)
          : [...prev.selectedModels, modelName],
      }
    })
  }

  const filteredModels = availableModels.filter((m) =>
    m.toLowerCase().includes(modelSearch.trim().toLowerCase())
  )
  const groupKeys = Object.keys(groups).filter(
    (g) => g === form.group || groups[g]?.desc !== 'User group'
  )

  let submitLabel: string
  if (submitting) {
    submitLabel = 'SAVING...'
  } else if (form.id !== null) {
    submitLabel = pick(lang, '保存修改', 'Save Changes')
  } else {
    submitLabel = pick(lang, '确认签发', 'Issue Key')
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 02 · ACCESS_TOKENS'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {tr(lang, 'keysTitle')}
          </h1>
        </div>
        <button
          type='button'
          onClick={() => (showForm && form.id === null ? setShowForm(false) : openCreate())}
          className='ef-btn-signal ef-cut-btn inline-flex h-10 items-center gap-1.5 px-5 text-xs uppercase'
        >
          {showForm && form.id === null ? (
            <X className='size-4' />
          ) : (
            <Plus className='size-4' />
          )}
          <span>
            {showForm && form.id === null
              ? tr(lang, 'collapseForm')
              : tr(lang, 'newKeyBtn')}
          </span>
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className='ef-panel ef-corner-box space-y-5 p-5'>
          <div className='flex items-center justify-between'>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>
              {form.id !== null
                ? `// EDIT_TOKEN · #${form.id}`
                : '// ISSUE_NEW_TOKEN'}
            </div>
            <button
              type='button'
              onClick={() => setShowForm(false)}
              className='ef-btn-outline p-1'
              aria-label='close'
            >
              <X className='size-3.5' />
            </button>
          </div>

          {error && (
            <div className='border border-[var(--ef-red)] bg-[var(--ef-red)]/10 px-3 py-2 text-xs text-[var(--ef-red)]'>
              {error}
            </div>
          )}

          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, 'NAME // 名称', 'NAME')}
              </label>
              <input
                type='text'
                className='ef-input'
                placeholder={pick(lang, '例如：Claude Code / 生产环境', 'e.g. Production Key')}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, 'QUOTA_MODE // 额度模式', 'QUOTA_MODE')}
              </label>
              <EndfieldSelect
                value={form.unlimited ? 'unlimited' : 'limited'}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, unlimited: v === 'unlimited' }))
                }
                options={[
                  {
                    value: 'unlimited',
                    label: pick(lang, '无限额度（跟随账号余额）', 'Unlimited (account balance)'),
                  },
                  {
                    value: 'limited',
                    label: pick(lang, '指定额度上限 (USD)', 'Fixed Quota Limit (USD)'),
                  },
                ]}
              />
            </div>

            {!form.unlimited && (
              <div>
                <label className='ef-eyebrow mb-1 block'>
                  {pick(lang, 'LIMIT_USD // 剩余额度 ($)', 'REMAIN_LIMIT ($)')}
                </label>
                <input
                  type='number'
                  step='0.01'
                  min='0'
                  className='ef-input ef-mono'
                  value={form.quotaUsd}
                  onChange={(e) => setForm((f) => ({ ...f, quotaUsd: e.target.value }))}
                />
              </div>
            )}

            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, 'GROUP // 令牌分组', 'GROUP')}
              </label>
              <EndfieldSelect
                mono
                value={form.group}
                onValueChange={(v) => setForm((f) => ({ ...f, group: v }))}
                options={[
                  {
                    value: '',
                    label: pick(lang, '跟随用户默认分组', 'Follow User Group'),
                  },
                  ...groupKeys.map((g) => {
                    const entry = groups[g]
                    const ratio = typeof entry?.ratio === 'number' ? entry.ratio : null
                    const baseRatio = typeof entry?.base_ratio === 'number' ? entry.base_ratio : null
                    const discounted = ratio !== null && baseRatio !== null && baseRatio > ratio
                    let suffix = ''
                    if (ratio !== null) {
                      suffix = discounted
                        ? ` (×${baseRatio} → ×${ratio})`
                        : ` (×${ratio})`
                    } else if (entry?.desc) {
                      suffix = ` (${entry.desc})`
                    }
                    return {
                      value: g,
                      label: `${g}${suffix}`,
                      display: discounted ? (
                        <span className='inline-flex items-center gap-1'>
                          <span>{g}</span>
                          <span className='opacity-60'>(</span>
                          <span className='line-through opacity-60'>×{baseRatio}</span>
                          <span className='font-bold text-[var(--ef-green)]'>×{ratio}</span>
                          <span className='opacity-60'>)</span>
                        </span>
                      ) : undefined,
                      icon: <ProviderIcon hints={[g, entry?.desc]} size={14} />,
                    }
                  }),
                ]}
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, 'EXPIRY // 有效期', 'EXPIRY')}
              </label>
              <EndfieldSelect
                value={form.expiryMode}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    expiryMode: v as TokenFormState['expiryMode'],
                  }))
                }
                options={[
                  { value: 'never', label: pick(lang, '永不过期', 'Never Expire') },
                  { value: '7d', label: pick(lang, '7 天后过期', '7 Days') },
                  { value: '30d', label: pick(lang, '30 天后过期', '30 Days') },
                  { value: 'custom', label: pick(lang, '指定到期时间', 'Custom Date/Time') },
                ]}
              />
            </div>

            {form.expiryMode === 'custom' && (
              <div>
                <label className='ef-eyebrow mb-1 block'>
                  {pick(lang, 'EXPIRE_AT // 到期时刻', 'EXPIRE_AT')}
                </label>
                <input
                  type='datetime-local'
                  className='ef-input ef-mono'
                  value={form.customExpiry}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, customExpiry: e.target.value }))
                  }
                />
              </div>
            )}

            <div className='sm:col-span-2'>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, 'ALLOW_IPS // IP 白名单（可选，逗号或换行分隔）', 'ALLOW_IPS (OPTIONAL)')}
              </label>
              <input
                type='text'
                className='ef-input ef-mono'
                placeholder={pick(lang, '留空不限制，例如 1.2.3.4,10.0.0.0/8', 'Leave empty for any IP')}
                value={form.allowIps}
                onChange={(e) => setForm((f) => ({ ...f, allowIps: e.target.value }))}
              />
            </div>
          </div>

          <div className='space-y-3 border-t border-[var(--ef-rule)] pt-4'>
            <label className='inline-flex cursor-pointer items-center gap-2 text-xs font-semibold'>
              <input
                type='checkbox'
                className='size-3.5 accent-[var(--ef-signal)]'
                checked={form.allowUserQuotaQuery}
                onChange={(e) =>
                  setForm((f) => ({ ...f, allowUserQuotaQuery: e.target.checked }))
                }
              />
              <span>
                {pick(
                  lang,
                  '允许该密钥查询账户总余额（接入 CC Switch 显示账号余额需开启）',
                  'Allow querying account balance with this key (required for CC Switch balance)'
                )}
              </span>
            </label>

            <div>
              <label className='inline-flex cursor-pointer items-center gap-2 text-xs font-semibold'>
                <input
                  type='checkbox'
                  className='size-3.5 accent-[var(--ef-signal)]'
                  checked={form.modelLimitsEnabled}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, modelLimitsEnabled: e.target.checked }))
                  }
                />
                <span>
                  {pick(
                    lang,
                    '启用模型访问白名单（仅允许勾选的模型）',
                    'Enable Model Whitelist (restrict to selected models)'
                  )}
                </span>
              </label>
            </div>

            {form.modelLimitsEnabled && (
              <div className='mt-3 space-y-2.5'>
                <div className='flex flex-wrap items-center gap-2'>
                  <input
                    type='text'
                    className='ef-input ef-mono max-w-xs'
                    placeholder={pick(lang, '搜索模型名称...', 'Filter models...')}
                    value={modelSearch}
                    onChange={(e) => setModelSearch(e.target.value)}
                  />
                  <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                    {pick(
                      lang,
                      `已选 ${form.selectedModels.length} 个`,
                      `${form.selectedModels.length} selected`
                    )}
                  </span>
                  {form.selectedModels.length > 0 && (
                    <button
                      type='button'
                      onClick={() => setForm((f) => ({ ...f, selectedModels: [] }))}
                      className='ef-mono text-[11px] text-[var(--ef-red)] underline'
                    >
                      {pick(lang, '清空', 'Clear')}
                    </button>
                  )}
                </div>

                {availableModels.length === 0 ? (
                  <input
                    type='text'
                    className='ef-input ef-mono'
                    placeholder='gpt-4o,claude-sonnet-4-5,deepseek-chat'
                    value={form.selectedModels.join(',')}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        selectedModels: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      }))
                    }
                  />
                ) : (
                  <div className='max-h-36 overflow-y-auto border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-2.5'>
                    <div className='flex flex-wrap gap-1.5'>
                      {filteredModels.map((m) => {
                        const active = form.selectedModels.includes(m)
                        return (
                          <button
                            key={m}
                            type='button'
                            onClick={() => toggleModelSelection(m)}
                            className={`ef-mono inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] transition-colors ${
                              active
                                ? 'border-[var(--ef-rule-strong)] bg-[var(--ef-panel)] font-semibold text-[var(--ef-ink)]'
                                : 'border-[var(--ef-rule)] bg-transparent text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                            }`}
                          >
                            <span
                              className={`size-2 shrink-0 ${
                                active
                                  ? 'border border-[var(--ef-on-signal)]/40 bg-[var(--ef-signal)]'
                                  : 'border border-[var(--ef-ink-3)]/50'
                              }`}
                            />
                            <span>{m}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className='flex justify-end gap-2'>
            <button
              type='button'
              onClick={() => setShowForm(false)}
              className='ef-btn-outline px-4 py-2 text-xs'
            >
              {pick(lang, '取消', 'Cancel')}
            </button>
            <button
              type='submit'
              disabled={submitting}
              className='ef-btn-signal ef-cut-sm px-5 py-2 text-xs uppercase'
            >
              {submitLabel}
            </button>
          </div>
        </form>
      )}

      <div className='flex flex-wrap items-center gap-2'>
        <button
          type='button'
          title={pick(lang, '点击可复制此端点', 'Click to copy this endpoint')}
          onClick={() => {
            void navigator.clipboard?.writeText(baseUrl)
            setCopiedEndpoint(true)
            window.setTimeout(() => setCopiedEndpoint(false), 1600)
          }}
          className='ef-mono inline-flex items-center gap-2 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3 py-2 text-xs text-[var(--ef-ink)] transition-colors hover:border-[var(--ef-rule-strong)]'
        >
          <span className='font-bold'>{pick(lang, 'API 端点', 'API ENDPOINT')}</span>
          <span className='bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px] text-[var(--ef-ink-2)]'>
            {pick(lang, '默认', 'DEFAULT')}
          </span>
          <span className='text-[var(--ef-green)]'>{baseUrl}</span>
          {copiedEndpoint ? (
            <Check className='size-3.5 text-[var(--ef-green)]' />
          ) : (
            <Copy className='size-3.5 text-[var(--ef-ink-2)]' />
          )}
          <span className='text-[var(--ef-ink-2)]'>
            {copiedEndpoint
              ? pick(lang, '已复制', 'Copied')
              : pick(lang, '复制', 'Copy')}
          </span>
        </button>
      </div>

      <div className='ef-panel overflow-x-auto'>
        <table className='w-full text-left text-xs'>
          <thead>
            <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
              <th className='ef-eyebrow px-4 py-3'>{tr(lang, 'colName')}</th>
              <th className='ef-eyebrow px-4 py-3'>{tr(lang, 'colStatus')}</th>
              <th className='ef-eyebrow px-4 py-3'>{tr(lang, 'colQuota')}</th>
              <th className='ef-eyebrow px-4 py-3'>
                {pick(lang, '分组 / 限制', 'GROUP / LIMITS')}
              </th>
              <th className='ef-eyebrow px-4 py-3'>{tr(lang, 'colKey')}</th>
              <th className='ef-eyebrow px-4 py-3'>
                {pick(lang, '有效期', 'EXPIRY')}
              </th>
              <th className='ef-eyebrow px-4 py-3 text-right'>{tr(lang, 'colActions')}</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-[var(--ef-rule)]'>
            {loading && (
              <tr>
                <td colSpan={7} className='ef-mono px-4 py-8 text-center text-[var(--ef-ink-2)]'>
                  LOADING_TOKENS...
                </td>
              </tr>
            )}
            {!loading && tokens.length === 0 && (
              <tr>
                <td colSpan={7} className='ef-mono px-4 py-10 text-center text-[var(--ef-ink-2)]'>
                  {pick(
                    lang,
                    '暂无密钥，点击右上角「签发新密钥」创建。',
                    'No keys yet. Click "New Key" to issue one.'
                  )}
                </td>
              </tr>
            )}
            {!loading &&
              tokens.map((tok) => {
                const rawKey = revealedKeys[tok.id] || tok.key || ''
                let displayKey = 'sk-••••••••'
                if (rawKey) {
                  displayKey = rawKey.startsWith('sk-') ? rawKey : `sk-${rawKey}`
                }
                const limitCount =
                  tok.model_limits_enabled && tok.model_limits
                    ? tok.model_limits.split(',').filter(Boolean).length
                    : 0
                return (
                  <tr key={tok.id} className='hover:bg-[var(--ef-panel-muted)]/60'>
                    <td className='px-4 py-3'>
                      <div className='text-sm font-semibold'>{tok.name}</div>
                      <div className='ef-mono text-[10px] text-[var(--ef-ink-2)]'>
                        {formatTime(tok.created_time)}
                      </div>
                    </td>
                    <td className='px-4 py-3'>
                      <span
                        className={`ef-mono px-2 py-0.5 text-[11px] font-bold ${
                          tok.status === 1
                            ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                            : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                        }`}
                      >
                        {tok.status === 1 ? 'ENABLED' : 'DISABLED'}
                      </span>
                    </td>
                    <td className='ef-mono px-4 py-3'>
                      {formatQuota(tok.used_quota, quotaPerUnit)} /{' '}
                      {tok.unlimited_quota
                        ? '∞'
                        : formatQuota(tok.remain_quota, quotaPerUnit)}
                    </td>
                    <td className='px-4 py-3'>
                      <div className='flex flex-wrap gap-1'>
                        <span className='ef-mono inline-flex items-center gap-1 bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px]'>
                          <ProviderIcon hints={[tok.group, groups[tok.group || '']?.desc]} size={12} />
                          <span>{tok.group || 'default'}</span>
                        </span>
                        {limitCount > 0 && (
                          <span className='ef-mono bg-[var(--ef-signal)]/15 px-1.5 py-0.5 text-[10px] text-[var(--ef-ink)]'>
                            {pick(lang, `${limitCount} 模型白名单`, `${limitCount} models`)}
                          </span>
                        )}
                        {tok.allow_ips && (
                          <span className='ef-mono bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px] text-[var(--ef-ink-2)]'>
                            IP
                          </span>
                        )}
                      </div>
                    </td>
                    <td className='ef-mono px-4 py-3'>
                      <span className='inline-flex items-center gap-1.5 align-middle'>
                        <button
                          type='button'
                          title={pick(lang, '复制密钥', 'Copy Key')}
                          onClick={() => void handleCopy(tok)}
                          className='ef-btn-outline p-1'
                        >
                          {copiedId === tok.id ? (
                            <Check className='size-3.5 text-[var(--ef-green)]' />
                          ) : (
                            <Copy className='size-3.5' />
                          )}
                        </button>
                        <span className='inline-block max-w-[160px] truncate'>
                          {displayKey}
                        </span>
                      </span>
                    </td>
                    <td className='ef-mono px-4 py-3 text-[var(--ef-ink-2)]'>
                      {tok.expired_time > 0
                        ? formatTime(tok.expired_time)
                        : pick(lang, '永久', 'Never')}
                    </td>
                    <td className='px-4 py-3 text-right'>
                      <div className='inline-flex items-center gap-1'>
                        <button
                          type='button'
                          title={pick(lang, '一键接入 CC Switch（含余额查询）', 'Import to CC Switch')}
                          onClick={() => setCcSwitchToken(tok)}
                          className='ef-btn-outline ef-mono inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold'
                        >
                          <Zap className='size-3' />
                          <span>CC Switch</span>
                        </button>
                        <button
                          type='button'
                          title={pick(lang, '编辑配置', 'Edit')}
                          onClick={() => openEdit(tok)}
                          className='ef-btn-outline p-1.5'
                        >
                          <Pencil className='size-3.5' />
                        </button>
                        <button
                          type='button'
                          title={pick(lang, '查看完整密钥', 'Reveal Key')}
                          onClick={() => void handleReveal(tok)}
                          className='ef-btn-outline p-1.5'
                        >
                          <Eye className='size-3.5' />
                        </button>
                        <button
                          type='button'
                          title={pick(lang, '复制密钥', 'Copy Key')}
                          onClick={() => void handleCopy(tok)}
                          className='ef-btn-outline p-1.5'
                        >
                          {copiedId === tok.id ? (
                            <Check className='size-3.5 text-[var(--ef-green)]' />
                          ) : (
                            <Copy className='size-3.5' />
                          )}
                        </button>
                        <button
                          type='button'
                          title={pick(lang, '复制 cURL 测试命令', 'Copy cURL')}
                          onClick={() => void handleCopyCurl(tok)}
                          className='ef-btn-outline p-1.5'
                        >
                          {copiedCurlId === tok.id ? (
                            <Check className='size-3.5 text-[var(--ef-green)]' />
                          ) : (
                            <Terminal className='size-3.5' />
                          )}
                        </button>
                        <button
                          type='button'
                          title={
                            tok.status === 1
                              ? pick(lang, '禁用', 'Disable')
                              : pick(lang, '启用', 'Enable')
                          }
                          onClick={() => void handleToggle(tok)}
                          className='ef-btn-outline p-1.5'
                        >
                          <Power className='size-3.5' />
                        </button>
                        <button
                          type='button'
                          title={pick(lang, '删除', 'Delete')}
                          onClick={() => setPendingDelete(tok)}
                          className='ef-btn-outline p-1.5 text-[var(--ef-red)]'
                        >
                          <Trash2 className='size-3.5' />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        lang={lang}
        title={pick(lang, '确认删除密钥', 'Delete API Key')}
        message={pick(
          lang,
          `即将永久删除密钥「${pendingDelete?.name || ''}」，使用该密钥的所有客户端请求将立即失效。`,
          `Permanently delete key "${pendingDelete?.name || ''}"? All clients using this key will immediately fail.`
        )}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />

      <CCSwitchModal
        open={Boolean(ccSwitchToken)}
        token={ccSwitchToken}
        revealedKey={ccSwitchToken ? revealedKeys[ccSwitchToken.id] : undefined}
        status={status}
        availableModels={availableModels}
        lang={lang}
        onClose={() => setCcSwitchToken(null)}
        onTokenUpdated={async () => {
          await loadTokens()
        }}
      />

      {issuedModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className='fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs'>
            <div className='ef-cut-panel ef-panel ef-assemble w-full max-w-lg border border-[var(--ef-rule)] shadow-2xl'>
              <div className='h-1 w-full bg-[var(--ef-signal)]' />

              <div className='flex items-center justify-between border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-6 py-3.5'>
                <div>
                  <div className='ef-eyebrow'>{'// TOKEN_ISSUED · 00'}</div>
                  <h2 className='mt-0.5 text-lg font-extrabold tracking-tight'>
                    {pick(lang, '密钥签发成功', 'API Key Issued')}
                  </h2>
                </div>
                <button
                  type='button'
                  aria-label='Close'
                  onClick={() => setIssuedModal(null)}
                  className='flex size-8 items-center justify-center border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                >
                  <X className='size-4' />
                </button>
              </div>

              <div className='space-y-4 p-6 text-xs'>
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                  <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/50 px-3.5 py-2.5'>
                    <div className='ef-eyebrow text-[10px]'>
                      {pick(lang, '名称', 'NAME')}
                    </div>
                    <div className='mt-1 truncate text-sm font-bold'>
                      {issuedModal.token.name}
                    </div>
                  </div>
                  <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/50 px-3.5 py-2.5'>
                    <div className='ef-eyebrow text-[10px]'>
                      {pick(lang, '分组', 'GROUP')}
                    </div>
                    <div className='ef-mono mt-1 text-sm font-bold'>
                      {issuedModal.token.group || 'default'}
                    </div>
                  </div>
                </div>

                <div>
                  <div className='ef-eyebrow mb-1'>
                    {pick(lang, '请求地址 (BASE URL)', 'REQUEST URL')}
                  </div>
                  <div className='flex items-center gap-2'>
                    <input
                      readOnly
                      className='ef-input ef-mono flex-1'
                      value={baseUrl}
                    />
                    <button
                      type='button'
                      onClick={() => {
                        void navigator.clipboard?.writeText(baseUrl)
                        setCopiedIssuedField('url')
                        window.setTimeout(() => setCopiedIssuedField(null), 1600)
                      }}
                      className='ef-btn-outline inline-flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-xs'
                    >
                      {copiedIssuedField === 'url' ? (
                        <Check className='size-3.5 text-[var(--ef-green)]' />
                      ) : (
                        <Copy className='size-3.5' />
                      )}
                      <span>
                        {copiedIssuedField === 'url'
                          ? pick(lang, '已复制', 'Copied')
                          : pick(lang, '复制', 'Copy')}
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className='ef-eyebrow mb-1'>
                    {pick(lang, 'API 密钥', 'API KEY')}
                  </div>
                  <div className='flex items-center gap-2'>
                    <input
                      readOnly
                      className='ef-input ef-mono flex-1'
                      value={issuedModal.fullKey}
                    />
                    <button
                      type='button'
                      onClick={() => {
                        if (!issuedModal.fullKey) return
                        void navigator.clipboard?.writeText(issuedModal.fullKey)
                        setCopiedIssuedField('key')
                        window.setTimeout(() => setCopiedIssuedField(null), 1600)
                      }}
                      className='ef-btn-outline inline-flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-xs'
                    >
                      {copiedIssuedField === 'key' ? (
                        <Check className='size-3.5 text-[var(--ef-green)]' />
                      ) : (
                        <Copy className='size-3.5' />
                      )}
                      <span>
                        {copiedIssuedField === 'key'
                          ? pick(lang, '已复制', 'Copied')
                          : pick(lang, '复制', 'Copy')}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div className='flex flex-wrap items-center justify-end gap-2 border-t border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-6 py-3.5'>
                <button
                  type='button'
                  onClick={() => setCcSwitchToken(issuedModal.token)}
                  className='ef-btn-outline ef-cut-sm inline-flex h-9 items-center gap-1.5 px-4 text-xs font-bold'
                >
                  <Zap className='size-3.5' />
                  <span>{pick(lang, '一键导入 CC Switch', 'Import to CC Switch')}</span>
                </button>
                <button
                  type='button'
                  onClick={() => setIssuedModal(null)}
                  className='ef-btn-signal ef-cut-btn inline-flex h-9 items-center gap-1.5 px-5 text-xs font-bold uppercase'
                >
                  <Check className='size-3.5' />
                  <span>{pick(lang, '我已导入', 'I Have Imported')}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
