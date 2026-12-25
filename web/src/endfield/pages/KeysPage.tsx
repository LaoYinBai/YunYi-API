import {
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Eye,
  KeyRound,
  Pencil,
  Plus,
  Power,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  CATALOG_CATEGORIES,
  formatDiscountBadge,
  getGroupCategory,
  getGroupMeta,
  isPerCallGroup,
  type CatalogCategoryId,
} from '../catalog'
import { EndfieldSelect } from '../EndfieldSelect'
import { ProviderIcon } from '../ProviderIcon'
import { TokenIssuedModal } from './TokenIssuedModal'

import {
  createToken,
  deleteToken,
  fetchTokens,
  fetchUserGroups,
  fetchUserModels,
  fetchUserModelsByGroup,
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
  const [groupScopedModels, setGroupScopedModels] = useState<string[]>([])
  const [modelSearch, setModelSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<CatalogCategoryId>('openai')
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [urlPreFillDone, setUrlPreFillDone] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<TokenItem | null>(null)
  const [ccSwitchToken, setCcSwitchToken] = useState<TokenItem | null>(null)
  const [issuedModal, setIssuedModal] = useState<{
    token: TokenItem
    fullKey: string
  } | null>(null)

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

  // Fetch models scoped to the selected group for cleaner whitelist picking
  useEffect(() => {
    if (!showForm || !form.group) {
      setGroupScopedModels([])
      return
    }
    let cancelled = false
    void fetchUserModelsByGroup(form.group).then((list) => {
      if (!cancelled) setGroupScopedModels(list)
    })
    return () => {
      cancelled = true
    }
  }, [showForm, form.group])

  // Support /keys?create=1&group=... pre-fill from Model Catalog & Playground
  useEffect(() => {
    if (urlPreFillDone || typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const wantCreate = params.get('create') === '1'
    const wantGroup = params.get('group')?.trim() || ''
    if (!wantCreate && !wantGroup) {
      setUrlPreFillDone(true)
      return
    }
    if (Object.keys(groups).length === 0) return
    setUrlPreFillDone(true)
    setError('')
    setModelSearch('')
    setAdvancedOpen(false)
    if (wantGroup && groups[wantGroup]) {
      setActiveCategory(getGroupCategory(wantGroup))
      setForm({ ...DEFAULT_FORM, group: wantGroup })
    } else {
      setForm(DEFAULT_FORM)
    }
    setShowForm(true)
    window.history.replaceState({}, '', window.location.pathname)
  }, [groups, urlPreFillDone])

  const openCreate = () => {
    setError('')
    setModelSearch('')
    setAdvancedOpen(false)
    setForm(DEFAULT_FORM)
    setShowForm(true)
  }

  const openEdit = (tok: TokenItem) => {
    setError('')
    setModelSearch('')
    setAdvancedOpen(
      Boolean(
        tok.expired_time > 0 ||
          tok.allow_ips ||
          tok.model_limits_enabled ||
          tok.allow_user_quota_query === false
      )
    )
    if (tok.group) {
      setActiveCategory(getGroupCategory(tok.group))
    }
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
    if (!form.group && groupKeys.length > 0) {
      setError(pick(lang, '请选择令牌分组', 'Please select a token group'))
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
          setIssuedModal({ token: newest, fullKey: formattedKey })
        }
      }
    } catch (err: unknown) {
      const resp = (err as { response?: { data?: { message?: string; code?: string } }; message?: string })?.response?.data
      if (resp?.code === 'legal_consent_required' && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('yunyi:legal-consent-required'))
      }
      setError(
        resp?.message ||
          (err as { message?: string })?.message ||
          pick(lang, '请求失败，请刷新页面后重试', 'Request failed, please refresh and retry')
      )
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

  const groupKeys = useMemo(
    () =>
      Object.keys(groups).filter(
        (g) => g === form.group || groups[g]?.desc !== 'User group'
      ),
    [groups, form.group]
  )

  const categoryGroups = useMemo(() => {
    const map: Record<CatalogCategoryId, string[]> = {
      anthropic: [],
      openai: [],
      gemini: [],
      domestic: [],
      image: [],
    }
    for (const g of groupKeys) {
      map[getGroupCategory(g)].push(g)
    }
    return map
  }, [groupKeys])

  const visibleCategories = useMemo(
    () => CATALOG_CATEGORIES.filter((cat) => categoryGroups[cat.id].length > 0),
    [categoryGroups]
  )

  useEffect(() => {
    if (visibleCategories.length > 0 && !visibleCategories.some((c) => c.id === activeCategory)) {
      setActiveCategory(visibleCategories[0].id)
    }
  }, [visibleCategories, activeCategory])

  const activeCategoryGroupKeys = categoryGroups[activeCategory] ?? []
  const whitelistSource =
    form.group && groupScopedModels.length > 0 ? groupScopedModels : availableModels
  const filteredModels = whitelistSource.filter((m) =>
    m.toLowerCase().includes(modelSearch.trim().toLowerCase())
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

      <Sheet open={showForm} onOpenChange={setShowForm}>
        <SheetContent
          side='right'
          showCloseButton={false}
          className='flex h-full w-full flex-col gap-0 rounded-none border-l border-[var(--ef-rule)] bg-[var(--ef-panel)] p-0 text-[var(--ef-ink)] sm:max-w-[540px]'
        >
          <SheetHeader className='flex-row items-start justify-between gap-3 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 px-5 py-4'>
            <div className='flex items-start gap-3'>
              <div className='ef-cut-sm mt-0.5 flex size-9 shrink-0 items-center justify-center border border-[var(--ef-signal)]/50 bg-[var(--ef-signal)]/15 text-[var(--ef-signal)]'>
                <KeyRound className='size-4' />
              </div>
              <div>
                <div className='ef-eyebrow text-[10px] text-[var(--ef-ink-2)]'>
                  {form.id !== null ? `// EDIT_TOKEN · #${form.id}` : '// ISSUE_NEW_TOKEN'}
                </div>
                <SheetTitle className='mt-0.5 text-base font-extrabold text-[var(--ef-ink)]'>
                  {form.id !== null
                    ? pick(lang, '编辑 API 密钥', 'Edit API Key')
                    : pick(lang, '创建 API 密钥', 'Create API Key')}
                </SheetTitle>
                <SheetDescription className='mt-0.5 text-xs text-[var(--ef-ink-2)]'>
                  {pick(
                    lang,
                    '选择板块与分组，设置密钥的额度与访问范围。',
                    'Choose a category and group, then set quota and access rules.'
                  )}
                </SheetDescription>
              </div>
            </div>
            <button
              type='button'
              onClick={() => setShowForm(false)}
              className='ef-btn-outline shrink-0 p-1.5'
              aria-label='close'
            >
              <X className='size-4' />
            </button>
          </SheetHeader>

          <form onSubmit={handleSubmit} className='flex min-h-0 flex-1 flex-col'>
            <div className='min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5'>
              {error && (
                <div className='border border-[var(--ef-red)] bg-[var(--ef-red)]/10 px-3 py-2 text-xs text-[var(--ef-red)]'>
                  {error}
                </div>
              )}

              {/* 1. Basic Name */}
              <div>
                <label className='ef-eyebrow mb-1.5 block'>
                  {pick(lang, 'NAME // 密钥名称', 'NAME')}
                </label>
                <input
                  type='text'
                  className='ef-input'
                  placeholder={
                    form.group
                      ? pick(lang, `例如：${form.group} / 生产环境`, `e.g. ${form.group}`)
                      : pick(lang, '例如：Claude Code / 生产环境', 'e.g. Production Key')
                  }
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>

              {/* 2. Provider / Category Cards */}
              <div>
                <div className='ef-eyebrow mb-2'>
                  {pick(lang, 'PROVIDER // 选择板块', 'CATEGORY')}
                </div>
                <div className='grid grid-cols-2 gap-2'>
                  {visibleCategories.map((cat) => {
                    const count = categoryGroups[cat.id].length
                    const selected = activeCategory === cat.id
                    return (
                      <button
                        key={cat.id}
                        type='button'
                        onClick={() => setActiveCategory(cat.id)}
                        className={`ef-cut-sm flex items-start justify-between gap-2 border p-3 text-left transition-colors ${
                          selected
                            ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)]/12 text-[var(--ef-ink)]'
                            : 'border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40 text-[var(--ef-ink-2)] hover:border-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                        }`}
                      >
                        <div className='flex min-w-0 items-start gap-2.5'>
                          <span className='mt-0.5 shrink-0'>
                            <ProviderIcon hints={[cat.iconHint]} size={18} />
                          </span>
                          <div className='min-w-0'>
                            <div className='truncate text-xs font-extrabold text-[var(--ef-ink)]'>
                              {lang === 'zh' ? cat.labelZh : cat.labelEn}
                            </div>
                            <div className='mt-0.5 truncate text-[10px] text-[var(--ef-ink-2)]'>
                              {lang === 'zh' ? cat.subtitleZh : cat.subtitleEn}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`ef-mono shrink-0 px-1.5 py-0.5 text-[10px] font-bold ${
                            selected
                              ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                              : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                          }`}
                        >
                          {count}
                          {pick(lang, '组', '')}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 3. Explicit Sub-Group Selector (no auto group) */}
              <div>
                <div className='mb-2 flex items-center justify-between gap-2'>
                  <span className='ef-eyebrow'>
                    {pick(lang, 'GROUP // 选择令牌分组（必选）', 'GROUP (REQUIRED)')}
                  </span>
                  {form.group && (
                    <span className='ef-mono text-[10px] text-[var(--ef-green)]'>
                      {pick(lang, `已选：${form.group}`, `Selected: ${form.group}`)}
                    </span>
                  )}
                </div>
                <div className='space-y-2'>
                  {activeCategoryGroupKeys.map((g) => {
                    const entry = groups[g]
                    const ratioNum = typeof entry?.ratio === 'number' ? entry.ratio : Number(entry?.ratio)
                    const baseRatio = typeof entry?.base_ratio === 'number' ? entry.base_ratio : null
                    const discounted =
                      Number.isFinite(ratioNum) && baseRatio !== null && baseRatio > ratioNum
                    const gMeta = getGroupMeta(g)
                    const perCall = isPerCallGroup(g, entry?.desc)
                    const badge = formatDiscountBadge(
                      Number.isFinite(ratioNum) ? ratioNum : 1,
                      perCall && !gMeta.isImage,
                      Boolean(gMeta.isImage),
                      lang
                    )
                    const selected = form.group === g
                    return (
                      <button
                        key={g}
                        type='button'
                        onClick={() => setForm((f) => ({ ...f, group: g }))}
                        className={`flex w-full items-start justify-between gap-3 border p-3 text-left transition-colors ${
                          selected
                            ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)]/12'
                            : 'border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/30 hover:border-[var(--ef-ink-2)]'
                        }`}
                      >
                        <div className='flex min-w-0 items-start gap-2.5'>
                          <span className='mt-0.5 shrink-0'>
                            <ProviderIcon hints={[g, entry?.desc]} size={16} />
                          </span>
                          <div className='min-w-0'>
                            <div className='flex flex-wrap items-center gap-2'>
                              <span className='ef-mono text-xs font-extrabold text-[var(--ef-ink)]'>
                                {g}
                              </span>
                              <span
                                className={`ef-mono px-1.5 py-0.5 text-[10px] font-bold ${
                                  badge.tone === 'green'
                                    ? 'border border-[var(--ef-green)]/40 bg-[var(--ef-green)]/12 text-[var(--ef-green)]'
                                    : badge.tone === 'signal'
                                      ? 'border border-[var(--ef-signal)]/40 bg-[var(--ef-signal)]/15 text-[var(--ef-signal)]'
                                      : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                                }`}
                              >
                                {discounted && baseRatio !== null ? (
                                  <>
                                    <span className='mr-1 line-through opacity-60'>×{baseRatio}</span>
                                    <span>×{ratioNum}</span>
                                  </>
                                ) : (
                                  badge.text
                                )}
                              </span>
                            </div>
                            <div className='mt-1 text-[11px] text-[var(--ef-ink-2)]'>
                              {lang === 'zh' ? gMeta.zh : gMeta.en}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`mt-1 flex size-4 shrink-0 items-center justify-center border ${
                            selected
                              ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                              : 'border-[var(--ef-rule)]'
                          }`}
                        >
                          {selected && <Check className='size-3 stroke-[3]' />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 4. Quota Card */}
              <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/30 p-3.5'>
                <div className='flex items-center justify-between gap-3'>
                  <div>
                    <div className='text-xs font-bold text-[var(--ef-ink)]'>
                      {pick(lang, '额度设置', 'Quota Settings')}
                    </div>
                    <div className='mt-0.5 text-[11px] text-[var(--ef-ink-2)]'>
                      {pick(
                        lang,
                        '默认不限额（跟随账号余额），关闭后可指定固定上限。',
                        'Unlimited by default; turn off to set a fixed USD cap.'
                      )}
                    </div>
                  </div>
                  <button
                    type='button'
                    role='switch'
                    aria-checked={form.unlimited}
                    onClick={() => setForm((f) => ({ ...f, unlimited: !f.unlimited }))}
                    className={`relative flex h-6 w-11 shrink-0 items-center border transition-colors ${
                      form.unlimited
                        ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)]'
                        : 'border-[var(--ef-rule)] bg-[var(--ef-panel)]'
                    }`}
                  >
                    <span
                      className={`size-4 transition-transform ${
                        form.unlimited
                          ? 'translate-x-6 bg-[var(--ef-on-signal)]'
                          : 'translate-x-0.5 bg-[var(--ef-ink-2)]'
                      }`}
                    />
                  </button>
                </div>
                {!form.unlimited && (
                  <div className='mt-3 border-t border-[var(--ef-rule)] pt-3'>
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
              </div>

              {/* 5. Collapsible Advanced Settings */}
              <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/20'>
                <button
                  type='button'
                  onClick={() => setAdvancedOpen((v) => !v)}
                  className='flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors hover:bg-[var(--ef-panel-muted)]/50'
                >
                  <div>
                    <div className='text-xs font-bold text-[var(--ef-ink)]'>
                      {pick(lang, '高级设置', 'Advanced Settings')}
                    </div>
                    <div className='mt-0.5 text-[11px] text-[var(--ef-ink-2)]'>
                      {pick(
                        lang,
                        '有效期、余额查询权限、IP 白名单与模型访问限制',
                        'Expiry, balance query, IP whitelist, and model restrictions'
                      )}
                    </div>
                  </div>
                  <ChevronDown
                    className={`size-4 shrink-0 text-[var(--ef-ink-2)] transition-transform ${
                      advancedOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {advancedOpen && (
                  <div className='space-y-4 border-t border-[var(--ef-rule)] px-3.5 py-4'>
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

                    <div>
                      <label className='ef-eyebrow mb-1 block'>
                        {pick(
                          lang,
                          'ALLOW_IPS // IP 白名单（可选，逗号或换行分隔）',
                          'ALLOW_IPS (OPTIONAL)'
                        )}
                      </label>
                      <input
                        type='text'
                        className='ef-input ef-mono'
                        placeholder={pick(lang, '留空不限制，例如 1.2.3.4,10.0.0.0/8', 'Leave empty for any IP')}
                        value={form.allowIps}
                        onChange={(e) => setForm((f) => ({ ...f, allowIps: e.target.value }))}
                      />
                    </div>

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
                          '允许该密钥查询账户总余额（CC Switch 显示余额需开启）',
                          'Allow querying account balance (required for CC Switch)'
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

                      {form.modelLimitsEnabled && (
                        <div className='mt-3 space-y-2'>
                          <div className='flex flex-wrap items-center gap-2'>
                            <input
                              type='text'
                              className='ef-input ef-mono flex-1'
                              placeholder={pick(lang, '搜索模型名称...', 'Filter models...')}
                              value={modelSearch}
                              onChange={(e) => setModelSearch(e.target.value)}
                            />
                            <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                              {pick(
                                lang,
                                `已选 ${form.selectedModels.length}`,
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
                          {whitelistSource.length === 0 ? (
                            <input
                              type='text'
                              className='ef-input ef-mono'
                              placeholder='gpt-6.2-sol,claude-sonnet-5-6'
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
                            <div className='max-h-36 overflow-y-auto border border-[var(--ef-rule)] bg-[var(--ef-panel)] p-2'>
                              <div className='flex flex-wrap gap-1.5'>
                                {filteredModels.map((m) => {
                                  const active = form.selectedModels.includes(m)
                                  return (
                                    <button
                                      key={m}
                                      type='button'
                                      onClick={() => toggleModelSelection(m)}
                                      className={`ef-mono inline-flex items-center gap-1.5 border px-2 py-1 text-[11px] transition-colors ${
                                        active
                                          ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)]/15 font-semibold text-[var(--ef-ink)]'
                                          : 'border-[var(--ef-rule)] bg-transparent text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                                      }`}
                                    >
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
                  </div>
                )}
              </div>
            </div>

            <div className='flex items-center justify-end gap-2 border-t border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 px-5 py-3.5'>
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
                className='ef-btn-signal ef-cut-btn px-5 py-2 text-xs uppercase'
              >
                {submitLabel}
              </button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <div className='flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center'>
        <button
          type='button'
          title={pick(lang, '点击可复制此端点', 'Click to copy this endpoint')}
          onClick={() => {
            void navigator.clipboard?.writeText(baseUrl)
            setCopiedEndpoint(true)
            window.setTimeout(() => setCopiedEndpoint(false), 1600)
          }}
          className='ef-mono inline-flex max-w-full flex-wrap items-center gap-2 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3 py-2 text-left text-xs text-[var(--ef-ink)] transition-colors hover:border-[var(--ef-rule-strong)]'
        >
          <span className='shrink-0 font-bold'>{pick(lang, 'API 端点', 'API ENDPOINT')}</span>
          <span className='shrink-0 bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px] text-[var(--ef-ink-2)]'>
            {pick(lang, '默认', 'DEFAULT')}
          </span>
          <span className='break-all text-[var(--ef-green)]'>{baseUrl}</span>
          <span className='inline-flex shrink-0 items-center gap-1 text-[var(--ef-ink-2)]'>
            {copiedEndpoint ? (
              <Check className='size-3.5 text-[var(--ef-green)]' />
            ) : (
              <Copy className='size-3.5' />
            )}
            <span>
              {copiedEndpoint
                ? pick(lang, '已复制', 'Copied')
                : pick(lang, '复制', 'Copy')}
            </span>
          </span>
        </button>

        <button
          type='button'
          onClick={() => {
            if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
              window.open('/docs', '_blank', 'noopener,noreferrer')
            } else if (typeof window !== 'undefined') {
              window.history.pushState({}, '', '/docs')
              window.dispatchEvent(new PopStateEvent('popstate'))
            }
          }}
          className='inline-flex items-center gap-1.5 border border-[var(--ef-rule)] bg-[var(--ef-panel)]/80 px-3 py-2 text-left text-xs text-[var(--ef-ink-2)] transition-colors hover:border-[var(--ef-signal)] hover:text-[var(--ef-ink)]'
        >
          <BookOpen className='size-3.5 shrink-0 text-[var(--ef-signal)]' />
          <span>
            {pick(lang, '不会接？点击查看新手图解接入教程', 'New here? Open the visual setup guide')}
          </span>
        </button>
      </div>

      {/* Mobile Key Cards */}
      <div className='space-y-3 md:hidden'>
        {loading && (
          <div className='ef-panel ef-mono px-4 py-8 text-center text-xs text-[var(--ef-ink-2)]'>
            LOADING_TOKENS...
          </div>
        )}
        {!loading && tokens.length === 0 && (
          <div className='ef-panel ef-mono px-4 py-10 text-center text-xs text-[var(--ef-ink-2)]'>
            {pick(lang, '暂无密钥，点击右上角「签发新密钥」创建。', 'No keys yet. Click "New Key" to issue one.')}
          </div>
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
              <div key={tok.id} className='ef-panel space-y-3 p-3.5'>
                <div className='flex items-start justify-between gap-2'>
                  <div className='min-w-0'>
                    <div className='truncate text-sm font-bold text-[var(--ef-ink)]'>{tok.name}</div>
                    <div className='ef-mono mt-0.5 text-[11px] text-[var(--ef-ink-2)]'>
                      {formatTime(tok.created_time)}
                    </div>
                  </div>
                  <span
                    className={`ef-mono shrink-0 px-2 py-0.5 text-[11px] font-bold ${
                      tok.status === 1
                        ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                        : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                    }`}
                  >
                    {tok.status === 1 ? 'ENABLED' : 'DISABLED'}
                  </span>
                </div>

                <div className='flex flex-wrap gap-1.5'>
                  <span className='ef-mono inline-flex items-center gap-1 bg-[var(--ef-chip)] px-2 py-0.5 text-[11px]'>
                    <ProviderIcon hints={[tok.group, groups[tok.group || '']?.desc]} size={12} />
                    <span>{tok.group || 'default'}</span>
                  </span>
                  {limitCount > 0 && (
                    <span className='ef-mono bg-[var(--ef-signal)]/15 px-2 py-0.5 text-[11px] text-[var(--ef-ink)]'>
                      {pick(lang, `${limitCount} 模型白名单`, `${limitCount} models`)}
                    </span>
                  )}
                  {tok.allow_ips && (
                    <span className='ef-mono bg-[var(--ef-chip)] px-2 py-0.5 text-[11px] text-[var(--ef-ink-2)]'>
                      IP
                    </span>
                  )}
                </div>

                <div className='ef-mono flex items-center justify-between gap-2 border-y border-[var(--ef-rule)] py-2 text-xs'>
                  <span>
                    {formatQuota(tok.used_quota, quotaPerUnit)} /{' '}
                    {tok.unlimited_quota ? '∞' : formatQuota(tok.remain_quota, quotaPerUnit)}
                  </span>
                  <span className='text-[11px] text-[var(--ef-ink-2)]'>
                    {tok.expired_time > 0 ? formatTime(tok.expired_time) : pick(lang, '永久', 'Never')}
                  </span>
                </div>

                <div className='flex items-center justify-between gap-2 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 px-2.5 py-2'>
                  <span className='ef-mono min-w-0 flex-1 truncate text-xs'>{displayKey}</span>
                  <div className='flex shrink-0 items-center gap-1'>
                    <button
                      type='button'
                      aria-label={pick(lang, '查看完整密钥', 'Reveal Key')}
                      onClick={() => void handleReveal(tok)}
                      className='ef-btn-outline p-1.5'
                    >
                      <Eye className='size-3.5' />
                    </button>
                    <button
                      type='button'
                      aria-label={pick(lang, '复制密钥', 'Copy Key')}
                      onClick={() => void handleCopy(tok)}
                      className='ef-btn-outline p-1.5'
                    >
                      {copiedId === tok.id ? (
                        <Check className='size-3.5 text-[var(--ef-green)]' />
                      ) : (
                        <Copy className='size-3.5' />
                      )}
                    </button>
                  </div>
                </div>

                <div className='flex items-center gap-1.5'>
                  <button
                    type='button'
                    onClick={() => setCcSwitchToken(tok)}
                    className='ef-btn-signal ef-cut-sm ef-mono inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 px-3 text-xs uppercase'
                  >
                    <Zap className='size-3.5' />
                    <span>CC Switch</span>
                  </button>
                  <button
                    type='button'
                    aria-label={pick(lang, '编辑配置', 'Edit')}
                    onClick={() => openEdit(tok)}
                    className='ef-btn-outline flex min-h-[38px] min-w-[38px] items-center justify-center'
                  >
                    <Pencil className='size-3.5' />
                  </button>
                  <button
                    type='button'
                    aria-label={pick(lang, '复制 cURL 测试命令', 'Copy cURL')}
                    onClick={() => void handleCopyCurl(tok)}
                    className='ef-btn-outline flex min-h-[38px] min-w-[38px] items-center justify-center'
                  >
                    {copiedCurlId === tok.id ? (
                      <Check className='size-3.5 text-[var(--ef-green)]' />
                    ) : (
                      <Terminal className='size-3.5' />
                    )}
                  </button>
                  <button
                    type='button'
                    aria-label={tok.status === 1 ? pick(lang, '禁用', 'Disable') : pick(lang, '启用', 'Enable')}
                    onClick={() => void handleToggle(tok)}
                    className='ef-btn-outline flex min-h-[38px] min-w-[38px] items-center justify-center'
                  >
                    <Power className='size-3.5' />
                  </button>
                  <button
                    type='button'
                    aria-label={pick(lang, '删除', 'Delete')}
                    onClick={() => setPendingDelete(tok)}
                    className='ef-btn-outline flex min-h-[38px] min-w-[38px] items-center justify-center text-[var(--ef-red)]'
                  >
                    <Trash2 className='size-3.5' />
                  </button>
                </div>
              </div>
            )
          })}
      </div>

      <div className='ef-panel hidden overflow-x-auto md:block'>
        <table className='w-full min-w-[760px] text-left text-xs'>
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

      <TokenIssuedModal
        issued={issuedModal}
        baseUrl={baseUrl}
        lang={lang}
        onClose={() => setIssuedModal(null)}
        onImportCCSwitch={(tok) => setCcSwitchToken(tok)}
      />
    </div>
  )
}
