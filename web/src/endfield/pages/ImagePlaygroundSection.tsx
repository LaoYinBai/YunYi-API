import { Download, ImagePlus, Sparkles, Trash2, Upload, X, ZoomIn } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'

import { getFreshAuthHeaders } from '@/lib/api'

import {
  fetchPricing,
  fetchUserModelsByGroup,
  revealTokenKey,
  type PricingItem,
  type TokenItem,
} from '../api'
import { EndfieldModal } from '../EndfieldModal'
import { EndfieldSelect } from '../EndfieldSelect'
import { pick, type Lang } from '../i18n'
import { ProviderIcon } from '../ProviderIcon'

interface ImagePlaygroundSectionProps {
  baseUrl: string
  tokens: TokenItem[]
  lang: Lang
  embedded?: boolean
  initialModel?: string
}

interface CachedImageItem {
  id: string
  createdAt: number
  mode: 'generate' | 'edit'
  model: string
  prompt: string
  size: string
  quality: string
  priceText?: string
  dataUrl: string
  mimeType: string
}

const IMAGE_GROUP = 'Image'
const IDB_NAME = 'yunyi_image_playground'
const IDB_STORE = 'results'
const IDB_VERSION = 1

function openImageDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'))
  })
}

async function idbLoadAll(): Promise<CachedImageItem[]> {
  if (typeof indexedDB === 'undefined') return []
  try {
    const db = await openImageDB()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly')
      const req = tx.objectStore(IDB_STORE).getAll()
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as CachedImageItem[]) : []
        items.sort((a, b) => b.createdAt - a.createdAt)
        resolve(items)
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

async function idbPut(item: CachedImageItem): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const db = await openImageDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).put(item)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function idbDelete(id: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const db = await openImageDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function idbClear(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const db = await openImageDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).clear()
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

function downloadImageItem(item: CachedImageItem) {
  const ext = item.mimeType.includes('webp')
    ? 'webp'
    : item.mimeType.includes('jpeg') || item.mimeType.includes('jpg')
      ? 'jpg'
      : 'png'
  const a = document.createElement('a')
  a.href = item.dataUrl
  a.download = `yunyi-${item.model.replace(/[^a-zA-Z0-9._-]/g, '_')}-${item.createdAt}.${ext}`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

function detectMimeFromB64(b64: string): string {
  if (b64.startsWith('/9j/')) return 'image/jpeg'
  if (b64.startsWith('UklGR')) return 'image/webp'
  if (b64.startsWith('R0lGOD')) return 'image/gif'
  return 'image/png'
}

export function ImagePlaygroundSection({
  baseUrl,
  tokens,
  lang,
  embedded = false,
  initialModel,
}: ImagePlaygroundSectionProps) {
  const imageTokens = useMemo(
    () => tokens.filter((t) => (t.group || '').trim() === IMAGE_GROUP),
    [tokens]
  )

  const [authMode, setAuthMode] = useState<'balance' | 'key'>('balance')
  const [selectedTokenId, setSelectedTokenId] = useState('')
  const [manualKey, setManualKey] = useState('')
  const [models, setModels] = useState<string[]>([])
  const [pricingItems, setPricingItems] = useState<PricingItem[]>([])
  const [imageGroupRatio, setImageGroupRatio] = useState(1)
  const [model, setModel] = useState(initialModel || '')
  const [mode, setMode] = useState<'generate' | 'edit'>('generate')
  const [prompt, setPrompt] = useState('')
  const [size, setSize] = useState('')
  const [quality, setQuality] = useState('')
  const [count, setCount] = useState('1')
  const [refFile, setRefFile] = useState<File | null>(null)
  const [refPreview, setRefPreview] = useState('')

  const [results, setResults] = useState<CachedImageItem[]>([])
  const [previewItem, setPreviewItem] = useState<CachedImageItem | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const keyCacheRef = useRef<Record<number, string>>({})
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Auto-select first Image group token when available
  useEffect(() => {
    if (imageTokens.length > 0 && !imageTokens.some((t) => String(t.id) === selectedTokenId)) {
      setSelectedTokenId(String(imageTokens[0].id))
    } else if (imageTokens.length === 0 && selectedTokenId) {
      setSelectedTokenId('')
    }
  }, [imageTokens, selectedTokenId])

  // Load Image-group models, live per-image pricing, and local IndexedDB cache
  useEffect(() => {
    let cancelled = false
    void fetchUserModelsByGroup(IMAGE_GROUP).then((list) => {
      if (cancelled) return
      setModels(list)
      if (list.length > 0) {
        setModel((prev) => {
          if (initialModel && list.includes(initialModel)) return initialModel
          if (prev && list.includes(prev)) return prev
          return list[0]
        })
      }
    })
    void fetchPricing().then((res) => {
      if (cancelled) return
      setPricingItems(Array.isArray(res?.data) ? res.data : [])
      const ratio = res?.group_ratio?.[IMAGE_GROUP]
      if (typeof ratio === 'number' && Number.isFinite(ratio)) {
        setImageGroupRatio(ratio)
      }
    })
    void idbLoadAll().then((items) => {
      if (!cancelled) setResults(items)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Manage reference image preview URL
  useEffect(() => {
    if (!refFile) {
      setRefPreview('')
      return
    }
    const url = URL.createObjectURL(refFile)
    setRefPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [refFile])

  const unitPrice = useMemo(() => {
    if (!model) return null
    const info = pricingItems.find((p) => p.model_name === model)
    if (!info) return null
    const groupOverride = info.group_model_price?.[IMAGE_GROUP]
    if (typeof groupOverride === 'number' && groupOverride > 0) {
      return groupOverride
    }
    if (typeof info.model_price === 'number' && info.model_price > 0) {
      return info.model_price * imageGroupRatio
    }
    return null
  }, [pricingItems, model, imageGroupRatio])

  const unitPriceText = unitPrice !== null ? `$${unitPrice.toFixed(2)}/${pick(lang, '张', 'img')}` : ''

  const resolveApiKey = async (): Promise<string | null> => {
    if (manualKey.trim()) {
      const k = manualKey.trim()
      return k.startsWith('sk-') ? k : `sk-${k}`
    }
    const id = Number(selectedTokenId)
    if (!id) return null
    if (keyCacheRef.current[id]) return keyCacheRef.current[id]
    const raw = await revealTokenKey(id)
    if (!raw) return null
    const full = raw.startsWith('sk-') ? raw : `sk-${raw}`
    keyCacheRef.current[id] = full
    return full
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    if (file && !file.type.startsWith('image/')) {
      setError(pick(lang, '请上传图片文件（PNG / JPG / WebP）', 'Please upload an image file (PNG / JPG / WebP)'))
      return
    }
    setError('')
    setRefFile(file)
  }

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault()
    if (running) return
    setError('')

    if (!model.trim()) {
      setError(pick(lang, '请选择 Image 分组生图模型', 'Please select an image model'))
      return
    }
    if (!prompt.trim()) {
      setError(pick(lang, '请输入生图或改图提示词', 'Please enter a prompt'))
      return
    }
    if (mode === 'edit' && !refFile) {
      setError(pick(lang, '图生图模式请先上传原图', 'Please upload a reference image for edit mode'))
      return
    }

    const isDirect = authMode === 'balance'
    let apiKey: string | null = null
    if (!isDirect) {
      apiKey = await resolveApiKey()
      if (!apiKey) {
        setError(
          pick(
            lang,
            '请先选择「Image」分组密钥，或在下方手动输入该分组的 API Key',
            'Please select an "Image" group key or paste one manually'
          )
        )
        return
      }
    }

    const maxN = isDirect ? 2 : 4
    const n = Math.min(maxN, Math.max(1, Number(count) || 1))
    setRunning(true)
    try {
      let resp: Response
      const directAuthHeaders = isDirect ? await getFreshAuthHeaders() : null
      if (mode === 'edit' && refFile) {
        const fd = new FormData()
        fd.append('model', model.trim())
        fd.append('prompt', prompt.trim())
        fd.append('n', String(n))
        fd.append('response_format', 'b64_json')
        if (isDirect) fd.append('group', IMAGE_GROUP)
        if (size) fd.append('size', size)
        if (quality) fd.append('quality', quality)
        fd.append('image', refFile)
        const directEditHeaders: Record<string, string> = {
          'X-Playground-Group': IMAGE_GROUP,
        }
        if (directAuthHeaders) {
          for (const [k, v] of Object.entries(directAuthHeaders)) {
            if (k.toLowerCase() !== 'content-type' && v) {
              directEditHeaders[k] = v
            }
          }
        }
        resp = await fetch(isDirect ? '/pg/images/edits' : `${baseUrl}/images/edits`, {
          method: 'POST',
          credentials: isDirect ? 'include' : 'same-origin',
          headers: isDirect ? directEditHeaders : { Authorization: `Bearer ${apiKey}` },
          body: fd,
        })
      } else {
        const payload: Record<string, unknown> = {
          model: model.trim(),
          prompt: prompt.trim(),
          n,
          response_format: 'b64_json',
          ...(isDirect ? { group: IMAGE_GROUP } : {}),
        }
        if (size) payload.size = size
        if (quality) payload.quality = quality
        resp = await fetch(
          isDirect ? '/pg/images/generations' : `${baseUrl}/images/generations`,
          {
            method: 'POST',
            credentials: isDirect ? 'include' : 'same-origin',
            headers: isDirect
              ? {
                  ...directAuthHeaders,
                  'Content-Type': 'application/json',
                  'X-Playground-Group': IMAGE_GROUP,
                }
              : {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${apiKey}`,
                },
            body: JSON.stringify(payload),
          }
        )
      }

      if (!resp.ok) {
        const errText = await resp.text()
        throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 300)}`)
      }

      const json = (await resp.json()) as {
        data?: Array<{ b64_json?: string; url?: string }>
      }
      const list = Array.isArray(json?.data) ? json.data : []
      if (list.length === 0) {
        throw new Error(pick(lang, '上游未返回图片数据', 'No image returned by upstream'))
      }

      const createdItems: CachedImageItem[] = []
      const now = Date.now()
      for (let i = 0; i < list.length; i += 1) {
        const entry = list[i]
        let dataUrl = ''
        let mimeType = 'image/png'
        if (entry?.b64_json) {
          mimeType = detectMimeFromB64(entry.b64_json)
          dataUrl = `data:${mimeType};base64,${entry.b64_json}`
        } else if (entry?.url) {
          dataUrl = entry.url
        } else {
          continue
        }
        const item: CachedImageItem = {
          id: `${now}-${i}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: now + i,
          mode,
          model: model.trim(),
          prompt: prompt.trim(),
          size: size || pick(lang, '自动', 'Auto'),
          quality: quality || pick(lang, '默认', 'Default'),
          priceText: unitPriceText || undefined,
          dataUrl,
          mimeType,
        }
        await idbPut(item)
        createdItems.push(item)
      }

      if (createdItems.length > 0) {
        setResults((prev) => [...createdItems.reverse(), ...prev])
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setRunning(false)
    }
  }

  const handleDeleteOne = async (id: string) => {
    await idbDelete(id)
    setResults((prev) => prev.filter((item) => item.id !== id))
    if (previewItem?.id === id) setPreviewItem(null)
  }

  const handleClearAll = async () => {
    await idbClear()
    setResults([])
    setPreviewItem(null)
  }

  return (
    <section className={embedded ? 'p-4 sm:p-6' : 'mt-10 border-t border-[var(--ef-rule)] pt-10'}>
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 04B · IMAGE_PLAYGROUND'}</div>
          <h2 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {pick(lang, '在线生图调试台', 'Image Generation Playground')}
          </h2>
          <p className='mt-1 text-xs text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              '仅使用「Image」分组密钥与模型（与上方对话调试严格隔离）；生成图片仅缓存在本浏览器 IndexedDB 中，不落服务器磁盘。',
              'Strictly isolated to "Image" group keys & models. Generated images stay only in your browser IndexedDB and are never stored on the server.'
            )}
          </p>
        </div>
        <button
          type='button'
          onClick={() => void handleClearAll()}
          disabled={results.length === 0}
          className='ef-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-40'
        >
          <Trash2 className='size-3.5' />
          <span>{pick(lang, '清空本地缓存', 'Clear Cache')}</span>
        </button>
      </div>

      <div className='mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12'>
        {/* Left: Controls */}
        <form onSubmit={handleGenerate} className='ef-panel space-y-4 p-5 lg:col-span-4'>
          <div className='flex items-center justify-between'>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>{'// IMAGE_PARAMETERS'}</div>
            {unitPriceText && (
              <span className='ef-mono border border-[var(--ef-signal)]/50 bg-[var(--ef-signal)]/10 px-2 py-0.5 text-[11px] font-bold text-[var(--ef-ink)]'>
                {unitPriceText}
              </span>
            )}
          </div>

          {/* Mode: Text-to-Image / Image-to-Image */}
          <div className='grid grid-cols-2 border border-[var(--ef-rule)]'>
            <button
              type='button'
              onClick={() => setMode('generate')}
              className={`ef-mono py-2 text-xs font-bold ${
                mode === 'generate'
                  ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              }`}
            >
              {pick(lang, '文生图', 'Text → Image')}
            </button>
            <button
              type='button'
              onClick={() => setMode('edit')}
              className={`ef-mono border-l border-[var(--ef-rule)] py-2 text-xs font-bold ${
                mode === 'edit'
                  ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              }`}
            >
              {pick(lang, '图生图 / 改图', 'Image → Edit')}
            </button>
          </div>

          <div>
            <label className='ef-eyebrow mb-1 block'>
              {pick(lang, '调用方式', 'BILLING MODE')}
            </label>
            <div className='grid grid-cols-2 border border-[var(--ef-rule)]'>
              <button
                type='button'
                onClick={() => setAuthMode('balance')}
                className={`ef-mono py-1.5 text-[11px] font-bold ${
                  authMode === 'balance'
                    ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, '余额直扣 · 免 Key', 'Balance Direct')}
              </button>
              <button
                type='button'
                onClick={() => setAuthMode('key')}
                className={`ef-mono border-l border-[var(--ef-rule)] py-1.5 text-[11px] font-bold ${
                  authMode === 'key'
                    ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                    : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, '指定 Image Key', 'Image Key')}
              </button>
            </div>
          </div>

          {authMode === 'key' && (
            <>
              <div>
                <label className='ef-eyebrow mb-1 block'>
                  {pick(lang, '仅限「Image」分组密钥', 'IMAGE GROUP KEY')}
                </label>
                <EndfieldSelect
                  value={selectedTokenId}
                  onValueChange={setSelectedTokenId}
                  placeholder={pick(lang, '暂无 Image 分组密钥', 'No Image group key')}
                  options={
                    imageTokens.length > 0
                      ? imageTokens.map((t) => ({
                          value: String(t.id),
                          label: `${t.name} (${IMAGE_GROUP})`,
                          icon: <ProviderIcon hints={[IMAGE_GROUP, t.name]} size={14} />,
                        }))
                      : [{ value: '', label: pick(lang, '暂无 Image 分组密钥', 'No Image group key') }]
                  }
                />
              </div>

              <div>
                <label className='ef-eyebrow mb-1 block'>
                  {pick(lang, '或手动输入 IMAGE KEY（优先）', 'OR MANUAL IMAGE KEY')}
                </label>
                <input
                  type='password'
                  className='ef-input ef-mono'
                  placeholder='sk-...'
                  value={manualKey}
                  onChange={(e) => setManualKey(e.target.value)}
                />
              </div>
            </>
          )}

          <div>
            <label className='ef-eyebrow mb-1 block'>
              {pick(lang, '生图模型 ID', 'IMAGE MODEL ID')}
            </label>
            <EndfieldSelect
              mono
              value={model}
              onValueChange={setModel}
              placeholder={pick(lang, '选择生图模型', 'Select image model')}
              options={models.map((m) => ({
                value: m,
                label: m,
                icon: <ProviderIcon hints={[m]} size={14} />,
              }))}
            />
          </div>

          {mode === 'edit' && (
            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, '上传原图（用于图生图/改图）', 'REFERENCE IMAGE')}
              </label>
              <input
                ref={fileInputRef}
                type='file'
                accept='image/png,image/jpeg,image/webp'
                className='hidden'
                onChange={handleFileChange}
              />
              {refPreview ? (
                <div className='relative border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-2'>
                  <img
                    src={refPreview}
                    alt='Reference preview'
                    className='max-h-36 w-full object-contain'
                  />
                  <button
                    type='button'
                    onClick={() => {
                      setRefFile(null)
                      if (fileInputRef.current) fileInputRef.current.value = ''
                    }}
                    className='absolute top-1.5 right-1.5 border border-[var(--ef-rule)] bg-[var(--ef-panel)] p-1 hover:border-[var(--ef-red)] hover:text-[var(--ef-red)]'
                    title={pick(lang, '移除参考图', 'Remove image')}
                  >
                    <X className='size-3.5' />
                  </button>
                  <div className='ef-mono mt-1 truncate text-[10px] text-[var(--ef-ink-2)]'>
                    {refFile?.name}
                  </div>
                </div>
              ) : (
                <button
                  type='button'
                  onClick={() => fileInputRef.current?.click()}
                  className='flex h-24 w-full flex-col items-center justify-center gap-1.5 border border-dashed border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 text-xs text-[var(--ef-ink-2)] hover:border-[var(--ef-signal)] hover:text-[var(--ef-ink)]'
                >
                  <Upload className='size-4 text-[var(--ef-signal)]' />
                  <span>{pick(lang, '点击选择 PNG / JPG / WebP', 'Click to upload PNG / JPG / WebP')}</span>
                </button>
              )}
            </div>
          )}

          <div className='grid grid-cols-3 gap-2'>
            <div>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '尺寸', 'SIZE')}</label>
              <EndfieldSelect
                mono
                value={size}
                onValueChange={setSize}
                options={[
                  { value: '', label: pick(lang, '自动', 'Auto') },
                  { value: '1024x1024', label: '1024×1024' },
                  { value: '1536x1024', label: '1536×1024' },
                  { value: '1024x1536', label: '1024×1536' },
                  { value: '2048x2048', label: '2048×2048' },
                ]}
              />
            </div>
            <div>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '画质', 'QUALITY')}</label>
              <EndfieldSelect
                mono
                value={quality}
                onValueChange={setQuality}
                options={[
                  { value: '', label: pick(lang, '默认', 'Auto') },
                  { value: 'low', label: 'low' },
                  { value: 'medium', label: 'medium' },
                  { value: 'high', label: 'high' },
                ]}
              />
            </div>
            <div>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '张数', 'COUNT')}</label>
              <EndfieldSelect
                mono
                value={authMode === 'balance' && Number(count) > 2 ? '2' : count}
                onValueChange={setCount}
                options={
                  authMode === 'balance'
                    ? [
                        { value: '1', label: '1' },
                        { value: '2', label: '2' },
                      ]
                    : [
                        { value: '1', label: '1' },
                        { value: '2', label: '2' },
                        { value: '3', label: '3' },
                        { value: '4', label: '4' },
                      ]
                }
              />
            </div>
          </div>

          <div>
            <label className='ef-eyebrow mb-1 block'>
              {mode === 'edit'
                ? pick(lang, '修改指令提示词', 'EDIT PROMPT')
                : pick(lang, '画面描述提示词', 'PROMPT')}
            </label>
            <textarea
              rows={3}
              className='ef-input resize-none py-2 text-sm'
              placeholder={
                mode === 'edit'
                  ? pick(lang, '例如：把背景换成日落海边，保持主体人物不变...', 'e.g. Change background to sunset beach, keep subject...')
                  : pick(lang, '描述你想生成的画面...', 'Describe the image you want to generate...')
              }
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>

          {error && (
            <div className='ef-mono border border-[var(--ef-red)] bg-[var(--ef-red)]/10 p-2.5 text-[11px] break-all text-[var(--ef-red)]'>
              {error}
            </div>
          )}

          <button
            type='submit'
            disabled={running}
            className='ef-btn-signal ef-cut-btn inline-flex h-11 w-full items-center justify-center gap-2 text-xs font-bold uppercase disabled:opacity-60'
          >
            {mode === 'edit' ? (
              <ImagePlus className='size-4' />
            ) : (
              <Sparkles className='size-4' />
            )}
            <span>
              {running
                ? pick(lang, '生成中，请稍候...', 'Generating...')
                : mode === 'edit'
                  ? pick(lang, '开始改图', 'Edit Image')
                  : pick(lang, '生成图片', 'Generate Image')}
            </span>
          </button>

          <div className='ef-mono break-all text-[10px] text-[var(--ef-ink-2)]'>
            {`ENDPOINT: ${
              authMode === 'balance'
                ? `/pg/images/${mode === 'edit' ? 'edits' : 'generations'}`
                : `${baseUrl}/images/${mode === 'edit' ? 'edits' : 'generations'}`
            }`}
          </div>
        </form>

        {/* Right: Local Cached Gallery */}
        <div className='ef-panel flex min-h-[420px] flex-col p-5 lg:col-span-8'>
          <div className='flex items-center justify-between border-b border-[var(--ef-rule)] pb-3'>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>
              {`// LOCAL_CACHE_GALLERY · ${results.length}`}
            </div>
            <span className='ef-mono text-[10px] text-[var(--ef-ink-2)]'>
              {pick(lang, '仅存于本浏览器 · 刷新保留', 'Browser IndexedDB only')}
            </span>
          </div>

          {results.length === 0 ? (
            <div className='flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center text-xs text-[var(--ef-ink-2)]'>
              <Sparkles className='size-6 opacity-40' />
              <p>
                {pick(
                  lang,
                  '暂无本地生成记录。在左侧选择 Image 分组密钥与模型即可开始文生图或图生图。',
                  'No local images yet. Select an Image group key and model on the left to start.'
                )}
              </p>
            </div>
          ) : (
            <div className='mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2'>
              {results.map((item) => (
                <div
                  key={item.id}
                  className='flex flex-col overflow-hidden border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40'
                >
                  <button
                    type='button'
                    onClick={() => setPreviewItem(item)}
                    className='group relative block aspect-square w-full overflow-hidden bg-black/20'
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.prompt}
                      className='h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]'
                    />
                    <span className='absolute right-2 bottom-2 inline-flex items-center gap-1 border border-[var(--ef-rule)] bg-[var(--ef-panel)]/90 px-2 py-1 text-[10px] opacity-0 transition-opacity group-hover:opacity-100'>
                      <ZoomIn className='size-3' />
                      {pick(lang, '放大', 'Zoom')}
                    </span>
                  </button>
                  <div className='flex flex-1 flex-col gap-2 p-3 text-xs'>
                    <div className='flex items-center justify-between gap-2'>
                      <span className='ef-mono truncate font-bold text-[var(--ef-ink)]'>
                        {item.model}
                      </span>
                      <span className='ef-mono shrink-0 border border-[var(--ef-rule)] px-1.5 py-0.5 text-[10px] text-[var(--ef-ink-2)]'>
                        {item.mode === 'edit' ? pick(lang, '改图', 'EDIT') : pick(lang, '文生图', 'GEN')}
                      </span>
                    </div>
                    <p className='line-clamp-2 text-[11px] leading-relaxed text-[var(--ef-ink-2)]'>
                      {item.prompt}
                    </p>
                    <div className='mt-auto flex items-center justify-between gap-2 border-t border-[var(--ef-rule)]/60 pt-2'>
                      <span className='ef-mono text-[10px] text-[var(--ef-ink-2)]'>
                        {`${item.size}${item.priceText ? ` · ${item.priceText}` : ''}`}
                      </span>
                      <div className='flex items-center gap-1.5'>
                        <button
                          type='button'
                          onClick={() => downloadImageItem(item)}
                          className='ef-btn-outline inline-flex items-center gap-1 px-2 py-1 text-[11px] hover:border-[var(--ef-signal)]'
                        >
                          <Download className='size-3' />
                          <span>{pick(lang, '保存', 'Save')}</span>
                        </button>
                        <button
                          type='button'
                          onClick={() => void handleDeleteOne(item.id)}
                          className='ef-btn-outline inline-flex items-center p-1 text-[var(--ef-ink-2)] hover:border-[var(--ef-red)] hover:text-[var(--ef-red)]'
                          title={pick(lang, '删除', 'Delete')}
                        >
                          <Trash2 className='size-3' />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <EndfieldModal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        size='lg'
        closeOnBackdrop
        eyebrow={<span className='text-[var(--ef-ink)]'>{previewItem?.model || '// PREVIEW'}</span>}
        bodyClassName='flex flex-col items-center gap-4 p-4'
      >
        {previewItem && (
          <>
            <img
              src={previewItem.dataUrl}
              alt={previewItem.prompt}
              className='max-h-[70vh] w-full object-contain'
            />
            <div className='flex w-full flex-wrap items-center justify-between gap-3 border-t border-[var(--ef-rule)] pt-3 text-xs'>
              <p className='max-w-xl text-[var(--ef-ink-2)]'>{previewItem.prompt}</p>
              <button
                type='button'
                onClick={() => downloadImageItem(previewItem)}
                className='ef-btn-signal ef-cut-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase'
              >
                <Download className='size-3.5' />
                <span>{pick(lang, '保存到本地', 'Save to Device')}</span>
              </button>
            </div>
          </>
        )}
      </EndfieldModal>
    </section>
  )
}
