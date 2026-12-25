import {
  Download,
  Pencil,
  Play,
  Plus,
  Power,
  RefreshCw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { EndfieldSelect } from '../../EndfieldSelect'
import { ProviderIcon } from '../../ProviderIcon'

import {
  CHANNEL_TYPES,
  createChannel,
  deleteChannel,
  fetchAdminGroups,
  fetchChannels,
  fetchChannelUpstreamModels,
  fetchPresetModelsByType,
  getChannelTypeLabel,
  previewChannelModels,
  testAllChannels,
  testChannel,
  updateChannel,
  updateChannelBalance,
  type ChannelItem,
} from '../../api'
import { ConfirmModal } from '../../ConfirmModal'
import { pick, tr, type Lang } from '../../i18n'

import { DEFAULT_CHANNEL_FORM, type ChannelFormState } from './channelFormState'

interface AdminChannelsTabProps {
  lang: Lang
  onNotify: (msg: string) => void
}

const DEFAULT_FORM = DEFAULT_CHANNEL_FORM

export function AdminChannelsTab({ lang, onNotify }: AdminChannelsTabProps) {
  const [channels, setChannels] = useState<ChannelItem[]>([])
  const [groups, setGroups] = useState<string[]>(['default'])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<ChannelFormState>(DEFAULT_FORM)
  const [saving, setSaving] = useState(false)
  const [testingAll, setTestingAll] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [fetchingFormModels, setFetchingFormModels] = useState(false)
  const [formModelPool, setFormModelPool] = useState<string[]>([])
  const [formModelFilter, setFormModelFilter] = useState('')
  const [presetsByType, setPresetsByType] = useState<Record<string, string[]>>({})
  const [pendingDelete, setPendingDelete] = useState<ChannelItem | null>(null)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const pageSize = 20

  const load = async (targetPage = page) => {
    setLoading(true)
    try {
      const res = await fetchChannels(targetPage, pageSize)
      const list = res?.data?.items ?? res?.data ?? []
      setChannels(Array.isArray(list) ? list : [])
      setTotal(res?.data?.total ?? (Array.isArray(list) ? list.length : 0))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load(1)
    void fetchAdminGroups().then((g) => setGroups(g.length ? g : ['default']))
    void fetchPresetModelsByType().then(setPresetsByType)
  }, [])

  const parseModelList = (raw: string): string[] =>
    Array.from(
      new Set(
        raw
          .split(/[\n,]/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    )

  const openCreate = () => {
    setForm(DEFAULT_FORM)
    setFormModelPool([])
    setFormModelFilter('')
    setShowForm(true)
  }

  const openEdit = (c: ChannelItem) => {
    const existing = parseModelList(c.models || '')
    setForm({
      id: c.id,
      name: c.name || '',
      type: c.type || 1,
      key: '',
      models: existing.join(','),
      group: c.group || 'default',
      baseUrl: c.base_url || '',
      priority: String(c.priority ?? 0),
      weight: String(c.weight ?? 0),
      modelMapping: c.model_mapping || '',
    })
    setFormModelPool(existing)
    setFormModelFilter('')
    setShowForm(true)
  }

  const handleFetchModelsInForm = async () => {
    if (form.id === null && !form.key.trim()) {
      onNotify(
        pick(
          lang,
          '请先填写上游 API Key（如为 Sub2API/自定义地址也请填好 Base URL）',
          'Please enter Upstream API Key first'
        )
      )
      return
    }
    setFetchingFormModels(true)
    try {
      const res =
        form.id !== null && !form.key.trim()
          ? await fetchChannelUpstreamModels(form.id)
          : await previewChannelModels({
              type: form.type,
              key: form.key.trim(),
              base_url: form.baseUrl.trim() || undefined,
            })
      const fetched: string[] = Array.isArray(res?.data)
        ? Array.from(new Set(res.data.map((m: unknown) => String(m).trim()).filter(Boolean)))
        : []
      if (res?.success && fetched.length > 0) {
        setFormModelPool(fetched)
        setForm((f) => ({ ...f, models: fetched.join(',') }))
        onNotify(
          pick(
            lang,
            `已拉取并全选上游 ${fetched.length} 个模型`,
            `Fetched & selected ${fetched.length} upstream models`
          )
        )
      } else {
        onNotify(
          res?.message ||
            pick(lang, '未能拉取到上游模型，请检查 Base URL 与 Key', 'Failed to fetch upstream models')
        )
      }
    } finally {
      setFetchingFormModels(false)
    }
  }

  const handleFillPresetModels = () => {
    const preset = presetsByType[String(form.type)] || []
    if (preset.length === 0) {
      onNotify(
        pick(lang, '该渠道类型暂无内置预设，请使用「拉取上游全部模型」', 'No built-in presets for this channel type')
      )
      return
    }
    const merged = Array.from(new Set([...parseModelList(form.models), ...preset]))
    setFormModelPool((prev) => Array.from(new Set([...prev, ...merged])))
    setForm((f) => ({ ...f, models: merged.join(',') }))
  }

  const toggleFormModel = (modelName: string) => {
    const current = parseModelList(form.models)
    const exists = current.includes(modelName)
    const next = exists
      ? current.filter((m) => m !== modelName)
      : [...current, modelName]
    setForm((f) => ({ ...f, models: next.join(',') }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return
    if (form.id === null && !form.key.trim()) {
      onNotify(pick(lang, '新增渠道必须填写上游 API Key', 'Upstream API Key is required'))
      return
    }
    if (form.modelMapping.trim()) {
      try {
        JSON.parse(form.modelMapping.trim())
      } catch {
        onNotify(pick(lang, '模型映射不是合法的 JSON 格式', 'Model mapping must be valid JSON'))
        return
      }
    }
    setSaving(true)
    try {
      const res =
        form.id !== null
          ? await updateChannel({
              id: form.id,
              name: form.name.trim(),
              type: form.type,
              ...(form.key.trim() ? { key: form.key.trim() } : {}),
              models: form.models.trim(),
              group: form.group.trim() || 'default',
              base_url: form.baseUrl.trim(),
              priority: Number(form.priority || 0),
              weight: Number(form.weight || 0),
              model_mapping: form.modelMapping.trim(),
            })
          : await createChannel({
              type: form.type,
              name: form.name.trim(),
              key: form.key.trim(),
              models: form.models.trim(),
              group: form.group.trim() || 'default',
              base_url: form.baseUrl.trim() || undefined,
              priority: Number(form.priority || 0),
              weight: Number(form.weight || 0),
              model_mapping: form.modelMapping.trim() || undefined,
            })
      if (res?.success) {
        setShowForm(false)
        setForm(DEFAULT_FORM)
        onNotify(
          form.id !== null
            ? pick(lang, `渠道 #${form.id} 已更新`, `Channel #${form.id} updated`)
            : pick(lang, '渠道已添加', 'Channel added')
        )
        await load(page)
      } else {
        onNotify(res?.message || pick(lang, '保存失败', 'Save failed'))
      }
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async (id: number) => {
    setBusyId(id)
    try {
      const res = await testChannel(id)
      onNotify(
        res?.success
          ? pick(
              lang,
              `渠道 #${id} 测试通过（${res.time ? `${Number(res.time).toFixed(2)}s` : 'OK'}）`,
              `Channel #${id} passed (${res.time ? `${Number(res.time).toFixed(2)}s` : 'OK'})`
            )
          : pick(
              lang,
              `渠道 #${id} 测试失败：${res?.message || '未知错误'}`,
              `Channel #${id} failed: ${res?.message || 'Unknown error'}`
            )
      )
      await load(page)
    } finally {
      setBusyId(null)
    }
  }

  const handleTestAll = async () => {
    setTestingAll(true)
    try {
      const res = await testAllChannels()
      onNotify(
        res?.success
          ? pick(lang, '全量渠道测速任务已启动，稍后刷新查看结果', 'Batch channel test started')
          : res?.message || pick(lang, '启动失败', 'Failed to start batch test')
      )
      window.setTimeout(() => void load(page), 2500)
    } finally {
      setTestingAll(false)
    }
  }

  const handleBalance = async (id: number) => {
    setBusyId(id)
    try {
      const res = await updateChannelBalance(id)
      if (res?.success) {
        onNotify(
          pick(
            lang,
            `渠道 #${id} 余额已刷新：$${Number(res.balance ?? 0).toFixed(2)}`,
            `Channel #${id} balance refreshed: $${Number(res.balance ?? 0).toFixed(2)}`
          )
        )
        await load(page)
      } else {
        onNotify(
          res?.message || pick(lang, `渠道 #${id} 不支持自动查余额`, 'Balance check unsupported')
        )
      }
    } finally {
      setBusyId(null)
    }
  }

  const handleFetchModels = async (c: ChannelItem) => {
    setBusyId(c.id)
    try {
      const res = await fetchChannelUpstreamModels(c.id)
      const list = Array.isArray(res?.data) ? (res.data as string[]) : []
      if (res?.success && list.length > 0) {
        await updateChannel({ id: c.id, models: list.join(',') })
        onNotify(
          pick(
            lang,
            `渠道 #${c.id} 已同步上游 ${list.length} 个模型`,
            `Synced ${list.length} upstream models for channel #${c.id}`
          )
        )
        await load(page)
      } else {
        onNotify(
          res?.message || pick(lang, '未能拉取到上游模型列表', 'Failed to fetch upstream models')
        )
      }
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    const id = pendingDelete.id
    setPendingDelete(null)
    await deleteChannel(id)
    onNotify(pick(lang, `渠道 #${id} 已删除`, `Channel #${id} deleted`))
    await load(page)
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='ef-mono text-xs text-[var(--ef-ink-2)]'>
          {pick(lang, `共 ${total} 条上游渠道`, `${total} upstream channels`)}
        </div>
        <div className='flex flex-wrap gap-2'>
          <button
            type='button'
            disabled={testingAll}
            onClick={() => void handleTestAll()}
            className='ef-btn-outline inline-flex h-9 items-center gap-1.5 px-3.5 text-xs uppercase'
          >
            <RefreshCw className={`size-3.5 ${testingAll ? 'animate-spin' : ''}`} />
            <span>{pick(lang, '全量测速', 'Test All')}</span>
          </button>
          <button
            type='button'
            onClick={() => (showForm && form.id === null ? setShowForm(false) : openCreate())}
            className='ef-btn-signal ef-cut-btn inline-flex h-9 items-center gap-1.5 px-4 text-xs uppercase'
          >
            {showForm && form.id === null ? (
              <X className='size-3.5' />
            ) : (
              <Plus className='size-3.5' />
            )}
            <span>
              {showForm && form.id === null
                ? pick(lang, '收起', 'Close')
                : pick(lang, '新增渠道', 'Add Channel')}
            </span>
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className='ef-panel ef-corner-box space-y-4 p-5'>
          <div className='flex items-center justify-between'>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>
              {form.id !== null ? `// EDIT_CHANNEL · #${form.id}` : '// ADD_CHANNEL'}
            </div>
            <button
              type='button'
              onClick={() => setShowForm(false)}
              className='ef-btn-outline p-1'
            >
              <X className='size-3.5' />
            </button>
          </div>

          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
            <div>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '渠道名称', 'NAME')}</label>
              <input
                className='ef-input'
                placeholder={pick(lang, '如 OpenAI 主节点', 'e.g. OpenAI Primary')}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '渠道类型', 'TYPE')}</label>
              <EndfieldSelect
                value={String(form.type)}
                onValueChange={(v) => setForm((f) => ({ ...f, type: Number(v) }))}
                options={CHANNEL_TYPES.map((t) => ({
                  value: String(t.value),
                  label: `${t.label} (Type ${t.value})`,
                  icon: <ProviderIcon hints={[t.label]} size={14} />,
                }))}
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>
                {form.id !== null
                  ? pick(lang, '上游 API Key（留空则不修改）', 'API KEY (LEAVE BLANK TO KEEP)')
                  : pick(lang, '上游 API Key', 'UPSTREAM API KEY')}
              </label>
              <input
                className='ef-input ef-mono'
                type='password'
                placeholder={form.id !== null ? '••••••••' : 'sk-...'}
                value={form.key}
                onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '分组', 'GROUP')}</label>
              <input
                className='ef-input ef-mono'
                list='ef-admin-groups'
                placeholder='default'
                value={form.group}
                onChange={(e) => setForm((f) => ({ ...f, group: e.target.value }))}
              />
              <datalist id='ef-admin-groups'>
                {groups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, '代理 Base URL（可选）', 'BASE URL (OPTIONAL)')}
              </label>
              <input
                className='ef-input ef-mono'
                placeholder={
                  form.type === 59 || form.type === 60
                    ? 'https://your-gateway.com'
                    : 'https://api.openai.com'
                }
                value={form.baseUrl}
                onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value }))}
              />
              {(form.type === 59 || form.type === 60) && (
                <div className='mt-1 text-[10px] text-[var(--ef-signal)]'>
                  {pick(
                    lang,
                    '填上游站点根域名，不要带 /v1 后缀（余额与多协议路径将自动拼接）',
                    'Enter the root origin without /v1 (balance and protocol paths are appended automatically).'
                  )}
                </div>
              )}
            </div>

            <div className='grid grid-cols-2 gap-2'>
              <div>
                <label className='ef-eyebrow mb-1 block'>{pick(lang, '优先级', 'PRIORITY')}</label>
                <input
                  type='number'
                  className='ef-input ef-mono'
                  value={form.priority}
                  onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                />
              </div>
              <div>
                <label className='ef-eyebrow mb-1 block'>{pick(lang, '权重', 'WEIGHT')}</label>
                <input
                  type='number'
                  className='ef-input ef-mono'
                  value={form.weight}
                  onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
                />
              </div>
            </div>

            <div className='space-y-2.5 sm:col-span-2 lg:col-span-3'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <label className='ef-eyebrow block'>
                  {pick(lang, '支持模型列表（逗号分隔，可一次拉取并全显）', 'SUPPORTED MODELS')}
                </label>
                <div className='flex flex-wrap gap-1.5'>
                  <button
                    type='button'
                    onClick={handleFillPresetModels}
                    className='ef-btn-outline px-2.5 py-1 text-[11px]'
                  >
                    {pick(lang, '填入类型预设', 'Fill Presets')}
                  </button>
                  <button
                    type='button'
                    disabled={fetchingFormModels}
                    onClick={() => void handleFetchModelsInForm()}
                    className='ef-btn-signal ef-cut-sm inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold uppercase'
                  >
                    <Download className={`size-3 ${fetchingFormModels ? 'animate-pulse' : ''}`} />
                    <span>
                      {fetchingFormModels
                        ? pick(lang, '拉取中...', 'FETCHING...')
                        : pick(lang, '一键拉取上游全部模型', 'Fetch All Upstream Models')}
                    </span>
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                className='ef-input ef-mono w-full resize-y py-2 text-xs leading-relaxed'
                placeholder='gpt-4o,gpt-4o-mini,claude-sonnet-4-5'
                value={form.models}
                onChange={(e) => setForm((f) => ({ ...f, models: e.target.value }))}
              />

              {(() => {
                const selectedList = parseModelList(form.models)
                const selectedSet = new Set(selectedList)
                const allPool = Array.from(new Set([...formModelPool, ...selectedList]))
                if (allPool.length === 0) return null
                const q = formModelFilter.trim().toLowerCase()
                const visiblePool = q
                  ? allPool.filter((m) => m.toLowerCase().includes(q))
                  : allPool

                return (
                  <div className='space-y-2 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <div className='flex items-center gap-2'>
                        <input
                          type='text'
                          className='ef-input ef-mono w-48 py-1 text-xs'
                          placeholder={pick(lang, '筛选模型...', 'Filter models...')}
                          value={formModelFilter}
                          onChange={(e) => setFormModelFilter(e.target.value)}
                        />
                        <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                          {pick(
                            lang,
                            `已选 ${selectedList.length} / 共 ${allPool.length} 个`,
                            `${selectedList.length} / ${allPool.length} selected`
                          )}
                        </span>
                      </div>
                      <div className='flex gap-1.5'>
                        <button
                          type='button'
                          onClick={() => setForm((f) => ({ ...f, models: allPool.join(',') }))}
                          className='ef-btn-outline px-2.5 py-1 text-[11px]'
                        >
                          {pick(lang, '全部选中', 'Select All')}
                        </button>
                        <button
                          type='button'
                          onClick={() => setForm((f) => ({ ...f, models: '' }))}
                          className='ef-btn-outline px-2.5 py-1 text-[11px] text-[var(--ef-red)]'
                        >
                          {pick(lang, '清空', 'Clear')}
                        </button>
                      </div>
                    </div>

                    <div className='max-h-56 overflow-y-auto pt-1'>
                      <div className='flex flex-wrap gap-1.5'>
                        {visiblePool.map((m) => {
                          const active = selectedSet.has(m)
                          return (
                            <button
                              key={m}
                              type='button'
                              onClick={() => toggleFormModel(m)}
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
                  </div>
                )
              })()}
            </div>

            <div className='sm:col-span-2 lg:col-span-3'>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, '模型重定向映射 JSON（可选）', 'MODEL MAPPING JSON (OPTIONAL)')}
              </label>
              <input
                className='ef-input ef-mono'
                placeholder='{"gpt-4": "gpt-4o"}'
                value={form.modelMapping}
                onChange={(e) => setForm((f) => ({ ...f, modelMapping: e.target.value }))}
              />
            </div>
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
              disabled={saving}
              className='ef-btn-signal ef-cut-sm px-5 py-2 text-xs uppercase'
            >
              {saving
                ? 'SAVING...'
                : form.id !== null
                  ? pick(lang, '保存渠道修改', 'Save Changes')
                  : pick(lang, '提交渠道', 'Create Channel')}
            </button>
          </div>
        </form>
      )}

      {/* Mobile Channel Cards */}
      <div className='space-y-3 md:hidden'>
        {loading ? (
          <div className='ef-panel ef-mono px-4 py-8 text-center text-xs'>LOADING...</div>
        ) : channels.length === 0 ? (
          <div className='ef-panel ef-mono px-4 py-10 text-center text-xs text-[var(--ef-ink-2)]'>
            {pick(lang, '暂无上游渠道，点击右上角「新增渠道」配置。', 'No channels yet. Click "Add Channel" above.')}
          </div>
        ) : (
          channels.map((c) => (
            <div key={c.id} className='ef-panel space-y-2.5 p-3.5 text-xs'>
              <div className='flex items-start justify-between gap-2'>
                <div className='flex min-w-0 items-center gap-2'>
                  <ProviderIcon
                    hints={[c.name, c.group, ...(c.models ? c.models.split(',').slice(0, 3) : []), getChannelTypeLabel(c.type)]}
                    size={18}
                  />
                  <div className='min-w-0'>
                    <div className='truncate font-bold'>
                      <span className='ef-mono mr-1.5 text-[var(--ef-ink-2)]'>#{c.id}</span>
                      {c.name}
                    </div>
                    <div className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                      {getChannelTypeLabel(c.type)} · {c.group || 'default'}
                    </div>
                  </div>
                </div>
                <span
                  className={`ef-mono shrink-0 px-2 py-0.5 text-[11px] font-bold ${
                    c.status === 1
                      ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                      : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                  }`}
                >
                  {c.status === 1 ? 'ONLINE' : 'DISABLED'}
                </span>
              </div>
              <div className='ef-mono flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ef-rule)] pt-2 text-[11px] text-[var(--ef-ink-2)]'>
                <span>RTT: {c.response_time || 0}ms</span>
                <span>BAL: ${Number(c.balance || 0).toFixed(2)}</span>
                <span>{c.models ? `${c.models.split(',').filter(Boolean).length} models` : '0 models'}</span>
              </div>
              <div className='flex flex-wrap items-center gap-1.5'>
                <button type='button' onClick={() => openEdit(c)} className='ef-btn-outline inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 px-2 text-xs'>
                  <Pencil className='size-3.5' />
                  <span>{pick(lang, '编辑', 'Edit')}</span>
                </button>
                <button type='button' disabled={busyId === c.id} onClick={() => void handleTest(c.id)} className='ef-btn-outline flex min-h-[36px] min-w-[36px] items-center justify-center'>
                  <Play className='size-3.5' />
                </button>
                <button type='button' disabled={busyId === c.id} onClick={() => void handleBalance(c.id)} className='ef-btn-outline flex min-h-[36px] min-w-[36px] items-center justify-center'>
                  <Wallet className='size-3.5' />
                </button>
                <button type='button' disabled={busyId === c.id} onClick={() => void handleFetchModels(c)} className='ef-btn-outline flex min-h-[36px] min-w-[36px] items-center justify-center'>
                  <Download className='size-3.5' />
                </button>
                <button
                  type='button'
                  onClick={async () => {
                    await updateChannel({ id: c.id, status: c.status === 1 ? 2 : 1 })
                    await load(page)
                  }}
                  className='ef-btn-outline flex min-h-[36px] min-w-[36px] items-center justify-center'
                >
                  <Power className='size-3.5' />
                </button>
                <button type='button' onClick={() => setPendingDelete(c)} className='ef-btn-outline flex min-h-[36px] min-w-[36px] items-center justify-center text-[var(--ef-red)]'>
                  <Trash2 className='size-3.5' />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className='ef-panel hidden overflow-x-auto md:block'>
        <table className='w-full min-w-[780px] text-left text-xs'>
          <thead>
            <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
              <th className='ef-eyebrow px-3 py-3'>ID</th>
              <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colName')}</th>
              <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colStatus')}</th>
              <th className='ef-eyebrow px-3 py-3'>{pick(lang, '分组 / 权重', 'GROUP / PRIO')}</th>
              <th className='ef-eyebrow px-3 py-3'>{pick(lang, '延迟 / 余额', 'RTT / BAL')}</th>
              <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colModel')}</th>
              <th className='ef-eyebrow px-3 py-3 text-right'>{tr(lang, 'colActions')}</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-[var(--ef-rule)]'>
            {loading ? (
              <tr>
                <td colSpan={7} className='ef-mono px-4 py-8 text-center'>
                  LOADING...
                </td>
              </tr>
            ) : channels.length === 0 ? (
              <tr>
                <td colSpan={7} className='ef-mono px-4 py-10 text-center text-[var(--ef-ink-2)]'>
                  {pick(
                    lang,
                    '暂无上游渠道，点击右上角「新增渠道」配置。',
                    'No channels yet. Click "Add Channel" above.'
                  )}
                </td>
              </tr>
            ) : (
              channels.map((c) => (
                <tr key={c.id} className='hover:bg-[var(--ef-panel-muted)]/60'>
                  <td className='ef-mono px-3 py-3'>#{c.id}</td>
                  <td className='px-3 py-3'>
                    <div className='flex items-center gap-2'>
                      <ProviderIcon
                        hints={[
                          c.name,
                          c.group,
                          ...(c.models ? c.models.split(',').slice(0, 3) : []),
                          getChannelTypeLabel(c.type),
                        ]}
                        size={18}
                      />
                      <div>
                        <div className='font-semibold'>{c.name}</div>
                        <div className='ef-mono text-[10px] text-[var(--ef-ink-2)]'>
                          {getChannelTypeLabel(c.type)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className='px-3 py-3'>
                    <span
                      className={`ef-mono px-2 py-0.5 text-[11px] font-bold ${
                        c.status === 1
                          ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                          : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                      }`}
                    >
                      {c.status === 1 ? 'ONLINE' : 'DISABLED'}
                    </span>
                  </td>
                  <td className='ef-mono px-3 py-3'>
                    <div className='inline-flex items-center gap-1.5'>
                      <ProviderIcon hints={[c.group, c.name]} size={13} />
                      <span>{c.group || 'default'}</span>
                    </div>
                    <div className='text-[10px] text-[var(--ef-ink-2)]'>
                      P:{c.priority ?? 0} · W:{c.weight ?? 0}
                    </div>
                  </td>
                  <td className='ef-mono px-3 py-3'>
                    <div>
                      {c.response_time ? `${(c.response_time / 1000).toFixed(2)}s` : '—'}
                    </div>
                    <div className='text-[10px] text-[var(--ef-ink-2)]'>
                      {typeof c.balance === 'number' && c.balance > 0
                        ? `$${c.balance.toFixed(2)}`
                        : '—'}
                    </div>
                  </td>
                  <td
                    className='ef-mono max-w-[200px] truncate px-3 py-3 text-[var(--ef-ink-2)]'
                    title={c.models}
                  >
                    {c.models}
                  </td>
                  <td className='px-3 py-3 text-right'>
                    <div className='inline-flex items-center gap-1'>
                      <button
                        type='button'
                        title={pick(lang, '编辑渠道', 'Edit')}
                        onClick={() => openEdit(c)}
                        className='ef-btn-outline p-1.5'
                      >
                        <Pencil className='size-3.5' />
                      </button>
                      <button
                        type='button'
                        disabled={busyId === c.id}
                        title={pick(lang, '同步上游模型列表', 'Fetch Upstream Models')}
                        onClick={() => void handleFetchModels(c)}
                        className='ef-btn-outline p-1.5'
                      >
                        <Download className='size-3.5' />
                      </button>
                      <button
                        type='button'
                        disabled={busyId === c.id}
                        title={pick(lang, '查询渠道余额', 'Refresh Balance')}
                        onClick={() => void handleBalance(c.id)}
                        className='ef-btn-outline p-1.5'
                      >
                        <Wallet className='size-3.5' />
                      </button>
                      <button
                        type='button'
                        disabled={busyId === c.id}
                        title={pick(lang, '测速', 'Test')}
                        onClick={() => void handleTest(c.id)}
                        className='ef-btn-outline p-1.5'
                      >
                        <Play className='size-3.5' />
                      </button>
                      <button
                        type='button'
                        title={pick(lang, '启用 / 禁用', 'Toggle Status')}
                        onClick={async () => {
                          await updateChannel({ id: c.id, status: c.status === 1 ? 2 : 1 })
                          await load(page)
                        }}
                        className='ef-btn-outline p-1.5'
                      >
                        <Power className='size-3.5' />
                      </button>
                      <button
                        type='button'
                        title={pick(lang, '删除', 'Delete')}
                        onClick={() => setPendingDelete(c)}
                        className='ef-btn-outline p-1.5 text-[var(--ef-red)]'
                      >
                        <Trash2 className='size-3.5' />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className='flex items-center justify-between text-xs'>
          <span className='ef-mono text-[var(--ef-ink-2)]'>
            PAGE {page} / {totalPages}
          </span>
          <div className='flex gap-2'>
            <button
              type='button'
              disabled={page <= 1}
              onClick={() => {
                const next = page - 1
                setPage(next)
                void load(next)
              }}
              className='ef-btn-outline px-3 py-1.5 disabled:opacity-40'
            >
              {tr(lang, 'prevPage')}
            </button>
            <button
              type='button'
              disabled={page >= totalPages}
              onClick={() => {
                const next = page + 1
                setPage(next)
                void load(next)
              }}
              className='ef-btn-outline px-3 py-1.5 disabled:opacity-40'
            >
              {tr(lang, 'nextPage')}
            </button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        lang={lang}
        title={pick(lang, '确认删除渠道', 'Delete Channel')}
        message={pick(
          lang,
          `即将删除上游渠道「${pendingDelete?.name || ''}」(#${pendingDelete?.id ?? ''})，请确认无业务依赖。`,
          `Permanently delete channel "${pendingDelete?.name || ''}" (#${pendingDelete?.id ?? ''})?`
        )}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
