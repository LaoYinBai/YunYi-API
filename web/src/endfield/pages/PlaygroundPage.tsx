import { Globe, Send, Square, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import {
  fetchTokens,
  fetchUserModels,
  fetchUserModelsByGroup,
  revealTokenKey,
  searchPlaygroundWeb,
  type PlaygroundSearchResult,
  type SystemStatus,
  type TokenItem,
} from '../api'
import { EndfieldSelect } from '../EndfieldSelect'
import { pick, type Lang } from '../i18n'
import { ProviderIcon } from '../ProviderIcon'
import { ImagePlaygroundSection } from './ImagePlaygroundSection'

interface PlaygroundPageProps {
  status: SystemStatus
  lang: Lang
}

interface ChatMsg {
  id: number
  role: 'user' | 'assistant'
  content: string
  meta?: string
  sources?: PlaygroundSearchResult[]
}

export function PlaygroundPage({ status, lang }: PlaygroundPageProps) {
  const [tokens, setTokens] = useState<TokenItem[]>([])
  const [models, setModels] = useState<string[]>([])
  const [scopedModels, setScopedModels] = useState<string[] | null>(null)
  const [selectedTokenId, setSelectedTokenId] = useState<string>('')
  const [manualKey, setManualKey] = useState('')
  const [model, setModel] = useState('')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [temperature, setTemperature] = useState('')
  const [stream, setStream] = useState(true)
  const [webSearch, setWebSearch] = useState(false)

  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const msgIdRef = useRef(0)
  const keyCacheRef = useRef<Record<number, string>>({})

  const baseUrl = `${status.server_address || window.location.origin}/v1`

  useEffect(() => {
    void fetchTokens(1, 50).then((res) => {
      const list: TokenItem[] = Array.isArray(res?.data?.items ?? res?.data)
        ? (res?.data?.items ?? res?.data)
        : []
      const active = list.filter(
        (t) => t.status === 1 && !t.name.startsWith('__smoke_test')
      )
      setTokens(active)
      const firstChat = active.find((t) => (t.group || '').trim() !== 'Image')
      if (firstChat) setSelectedTokenId(String(firstChat.id))
    })
    void fetchUserModels().then((list) => {
      setModels(list)
      if (list.length > 0) setModel(list[0])
    })
  }, [])

  const llmTokens = tokens.filter((t) => (t.group || '').trim() !== 'Image')
  const selectedTokenGroup =
    llmTokens.find((t) => String(t.id) === selectedTokenId)?.group ?? ''

  // 选中密钥变化时，按该密钥的分组拉取可用模型；无分组（或未选密钥）时用全量列表
  useEffect(() => {
    const group = selectedTokenGroup.trim()
    if (!group) {
      setScopedModels(null)
      return
    }
    let cancelled = false
    void fetchUserModelsByGroup(group).then((list) => {
      if (!cancelled) setScopedModels(list.length > 0 ? list : null)
    })
    return () => {
      cancelled = true
    }
  }, [selectedTokenGroup])

  const visibleModels = scopedModels ?? models

  // 分组变化后，若当前模型不在新分组内，自动切到该分组第一个模型
  useEffect(() => {
    if (visibleModels.length > 0 && model && !visibleModels.includes(model)) {
      setModel(visibleModels[0])
    }
  }, [visibleModels, model])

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

  const handleStop = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setRunning(false)
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const text = input.trim()
    if (!text || running) return
    if (!model.trim()) {
      setError(pick(lang, '请选择目标模型 ID', 'Please select a model ID'))
      return
    }

    const apiKey = await resolveApiKey()
    if (!apiKey) {
      setError(
        pick(
          lang,
          '未检测到可用密钥，请先在「密钥」页签发或手动粘贴 API Key',
          'No API key available. Issue one under Keys or paste a key.'
        )
      )
      return
    }

    const nextMessages: ChatMsg[] = [
      ...messages,
      { id: (msgIdRef.current += 1), role: 'user', content: text },
    ]
    const assistantMsgId = (msgIdRef.current += 1)
    setMessages([
      ...nextMessages,
      { id: assistantMsgId, role: 'assistant', content: '' },
    ])
    setInput('')
    setRunning(true)

    const ctrl = new AbortController()
    abortRef.current = ctrl
    const t0 = performance.now()
    let ttftMs: number | null = null

    let searchContext = ''
    let searchSources: PlaygroundSearchResult[] = []
    if (webSearch) {
      try {
        const searchRes = await searchPlaygroundWeb(text)
        if (!searchRes?.success) {
          throw new Error(searchRes?.message || pick(lang, '联网搜索失败', 'Web search failed'))
        }
        searchSources = Array.isArray(searchRes.data?.results) ? searchRes.data.results : []
        if (searchSources.length > 0) {
          const today = new Date().toISOString().slice(0, 10)
          const formatted = searchSources
            .map((r, i) => `[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.content}`)
            .join('\n\n')
          searchContext = `Today is ${today}. Use the following real-time web search results to answer accurately, and cite source numbers like [1] when relevant.\n\n${formatted}`
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, sources: searchSources } : m))
          )
        }
      } catch (searchErr: unknown) {
        const msgText =
          searchErr instanceof Error ? searchErr.message : pick(lang, '联网搜索失败', 'Web search failed')
        setError(msgText)
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId))
        setRunning(false)
        return
      }
    }

    const systemParts = [systemPrompt.trim(), searchContext].filter(Boolean)
    const reqMessages = [
      ...(systemParts.length > 0 ? [{ role: 'system', content: systemParts.join('\n\n') }] : []),
      ...nextMessages.map((m) => ({ role: m.role, content: m.content })),
    ]

    const rawTemp = temperature.trim()
    const parsedTemp = rawTemp === '' ? null : Number(rawTemp)
    const requestBody: Record<string, unknown> = {
      model: model.trim(),
      messages: reqMessages,
      stream,
    }
    if (parsedTemp !== null && Number.isFinite(parsedTemp)) {
      requestBody.temperature = parsedTemp
    }

    try {
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: ctrl.signal,
      })

      if (!resp.ok) {
        const errText = await resp.text()
        throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 300)}`)
      }

      if (stream && resp.body) {
        const reader = resp.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        let acc = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed.startsWith('data:')) continue
            const payload = trimmed.slice(5).trim()
            if (payload === '[DONE]') continue
            try {
              const json = JSON.parse(payload)
              const delta = json?.choices?.[0]?.delta?.content
              if (typeof delta === 'string' && delta) {
                if (ttftMs === null) ttftMs = Math.round(performance.now() - t0)
                acc += delta
                setMessages((prev) => {
                  const copy = [...prev]
                  const last = copy.at(-1)
                  if (!last) return copy
                  copy[copy.length - 1] = { ...last, content: acc }
                  return copy
                })
              }
            } catch {
              // ignore non-JSON SSE lines
            }
          }
        }

        const totalMs = Math.round(performance.now() - t0)
        setMessages((prev) => {
          const copy = [...prev]
          const last = copy.at(-1)
          if (!last) return copy
          copy[copy.length - 1] = {
            ...last,
            content: acc || '(empty response)',
            meta: `${model.trim()} · TTFT ${ttftMs ?? totalMs}ms · TOTAL ${totalMs}ms`,
          }
          return copy
        })
      } else {
        const data = await resp.json()
        const totalMs = Math.round(performance.now() - t0)
        const reply =
          data?.choices?.[0]?.message?.content ??
          JSON.stringify(data, null, 2)
        const usage = data?.usage
          ? ` · IN ${data.usage.prompt_tokens ?? 0} / OUT ${data.usage.completion_tokens ?? 0}`
          : ''
        setMessages((prev) => {
          const copy = [...prev]
          const last = copy.at(-1)
          if (!last) return copy
          copy[copy.length - 1] = {
            ...last,
            content: String(reply),
            meta: `${model.trim()} · ${totalMs}ms${usage}`,
          }
          return copy
        })
      }
    } catch (e: unknown) {
      if ((e as { name?: string })?.name !== 'AbortError') {
        const msg = e instanceof Error ? e.message : String(e)
        setError(msg)
        setMessages((prev) => prev.slice(0, -1))
      }
    } finally {
      abortRef.current = null
      setRunning(false)
    }
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 04 · API_PLAYGROUND'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {pick(lang, '在线接口调试终端', 'API Playground')}
          </h1>
        </div>
        <button
          type='button'
          onClick={() => {
            setMessages([])
            setError('')
          }}
          className='ef-btn-outline inline-flex h-9 items-center gap-1.5 px-3.5 text-xs uppercase'
        >
          <Trash2 className='size-3.5' />
          <span>{pick(lang, '清空会话', 'Clear')}</span>
        </button>
      </div>

      <div className='grid grid-cols-1 gap-6 lg:grid-cols-12'>
        {/* Left Config Rail */}
        <div className='ef-panel space-y-4 p-5 lg:col-span-4'>
          <div className='ef-eyebrow text-[var(--ef-ink)]'>{'// REQUEST_PARAMETERS'}</div>

          <div>
            <label className='ef-eyebrow mb-1 block'>
              {pick(lang, '使用已有密钥', 'API KEY')}
            </label>
            <EndfieldSelect
              mono
              value={selectedTokenId}
              onValueChange={setSelectedTokenId}
              options={[
                {
                  value: '',
                  label: llmTokens.length
                    ? pick(lang, '-- 选择账号密钥 --', '-- Select key --')
                    : pick(lang, '暂无启用密钥，请在下方粘贴', 'No active keys'),
                },
                ...llmTokens.map((t) => ({
                  value: String(t.id),
                  label: `${t.name} (${t.group || 'default'})`,
                  icon: <ProviderIcon hints={[t.group, t.name]} size={14} />,
                })),
              ]}
            />
          </div>

          <div>
            <label className='ef-eyebrow mb-1 block'>
              {pick(lang, '或手动输入 Key（优先）', 'OR PASTE KEY (OVERRIDE)')}
            </label>
            <input
              type='password'
              className='ef-input ef-mono'
              placeholder='sk-...'
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
            />
          </div>

          <div>
            <label className='ef-eyebrow mb-1 block'>
              {pick(lang, '目标模型 ID', 'MODEL ID')}
            </label>
            <EndfieldSelect
              mono
              value={model}
              onValueChange={setModel}
              placeholder={
                visibleModels.length === 0
                  ? pick(lang, '暂无可用模型', 'No models available')
                  : pick(lang, '选择模型', 'Select a model')
              }
              options={visibleModels.map((m) => ({
                value: m,
                label: m,
                icon: <ProviderIcon hints={[m]} size={14} />,
              }))}
            />
            {selectedTokenGroup && scopedModels && (
              <div className='ef-mono mt-1 text-[10px] text-[var(--ef-ink-2)]'>
                {pick(
                  lang,
                  `仅显示「${selectedTokenGroup}」分组可用模型`,
                  `Only models available to group "${selectedTokenGroup}"`
                )}
              </div>
            )}
          </div>

          <div className='grid grid-cols-2 gap-3'>
            <div>
              <label className='ef-eyebrow mb-1 block'>TEMPERATURE</label>
              <input
                type='number'
                step='0.1'
                min='0'
                max='2'
                className='ef-input ef-mono'
                placeholder={pick(lang, '默认（留空）', 'Default')}
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
              />
            </div>
            <div>
              <label className='ef-eyebrow mb-1 block'>MODE</label>
              <button
                type='button'
                onClick={() => setStream((s) => !s)}
                className={`ef-mono h-10 w-full border text-xs font-bold ${
                  stream
                    ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)]/15 text-[var(--ef-ink)]'
                    : 'border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] text-[var(--ef-ink-2)]'
                }`}
              >
                {stream ? 'SSE STREAM' : 'JSON SYNC'}
              </button>
            </div>
          </div>

          <button
            type='button'
            onClick={() => setWebSearch((v) => !v)}
            className={`ef-mono flex h-9 w-full items-center justify-between border px-3 text-xs font-bold transition-colors ${
              webSearch
                ? 'border-[var(--ef-blue)] bg-[var(--ef-blue)]/15 text-[var(--ef-blue)]'
                : 'border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
            }`}
          >
            <span className='inline-flex items-center gap-1.5'>
              <Globe className='size-3.5 shrink-0' />
              <span>{pick(lang, '联网搜索（Tavily）', 'Web Search (Tavily)')}</span>
            </span>
            <span>{webSearch ? 'ON' : 'OFF'}</span>
          </button>

          <div>
            <label className='ef-eyebrow mb-1 block'>SYSTEM_PROMPT</label>
            <textarea
              rows={3}
              className='ef-input w-full resize-y py-2 text-xs'
              placeholder={pick(lang, '可选系统提示词...', 'Optional system prompt...')}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />
          </div>

          <div className='border-t border-[var(--ef-rule)] pt-3 text-[11px] text-[var(--ef-ink-2)]'>
            <div className='ef-mono truncate'>ENDPOINT: {baseUrl}/chat/completions</div>
          </div>
        </div>

        {/* Right Chat Terminal */}
        <div className='ef-panel flex min-h-[520px] flex-col lg:col-span-8'>
          <div className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-5 py-3'>
            <span className='ef-eyebrow text-[var(--ef-ink)]'>
              {'// DISPATCH_TERMINAL'}
            </span>
          </div>

          <div className='flex-1 space-y-4 overflow-y-auto p-5'>
            {messages.length === 0 ? (
              <div className='ef-hatch flex h-full min-h-[300px] flex-col items-center justify-center p-6 text-center'>
                <div className='ef-mono text-xs text-[var(--ef-ink-2)]'>
                  {pick(
                    lang,
                    '选择密钥与模型后，在下方输入消息即可验证接口连通性与响应延迟。',
                    'Select a key and model, then send a test prompt to verify connectivity & latency.'
                  )}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={m.id}
                  className={`border p-4 text-sm ${
                    m.role === 'user'
                      ? 'border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60'
                      : 'border-l-2 border-[var(--ef-rule)] border-l-[var(--ef-signal)] bg-[var(--ef-panel)]'
                  }`}
                >
                  <div className='ef-mono mb-1.5 flex items-center justify-between text-[10px] text-[var(--ef-ink-2)]'>
                    <span className='font-bold uppercase'>{m.role}</span>
                    {m.meta && <span>{m.meta}</span>}
                  </div>
                  <div className='whitespace-pre-wrap break-words leading-relaxed'>
                    {m.content || (running && idx === messages.length - 1 ? '...' : '')}
                  </div>
                  {m.sources && m.sources.length > 0 && (
                    <div className='mt-3 flex flex-wrap gap-1.5 border-t border-[var(--ef-rule)]/60 pt-2.5'>
                      {m.sources.map((src, si) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target='_blank'
                          rel='noreferrer'
                          className='ef-mono inline-flex max-w-full items-center gap-1 border border-[var(--ef-blue)]/30 bg-[var(--ef-blue)]/10 px-2 py-0.5 text-[10px] text-[var(--ef-blue)] hover:underline'
                          title={src.url}
                        >
                          <Globe className='size-2.5 shrink-0' />
                          <span className='truncate'>{`[${si + 1}] ${src.title || src.url}`}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {error && (
            <div className='mx-5 mb-2 border border-[var(--ef-red)] bg-[var(--ef-red)]/10 px-3 py-2 text-xs text-[var(--ef-red)]'>
              {error}
            </div>
          )}

          <form
            onSubmit={handleSend}
            className='flex items-end gap-2 border-t border-[var(--ef-rule)] p-4'
          >
            <textarea
              rows={2}
              className='ef-input flex-1 resize-none py-2 text-sm'
              placeholder={pick(
                lang,
                '输入测试消息（Ctrl+Enter 发送）...',
                'Type a test prompt (Ctrl+Enter to send)...'
              )}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault()
                  void handleSend(e as unknown as FormEvent)
                }
              }}
            />
            {running ? (
              <button
                type='button'
                onClick={handleStop}
                className='ef-btn-outline inline-flex h-11 items-center gap-1.5 px-4 text-xs text-[var(--ef-red)] uppercase'
              >
                <Square className='size-3.5' />
                <span>{pick(lang, '停止', 'Stop')}</span>
              </button>
            ) : (
              <button
                type='submit'
                className='ef-btn-signal ef-cut-btn inline-flex h-11 items-center gap-1.5 px-5 text-xs uppercase'
              >
                <Send className='size-3.5' />
                <span>{pick(lang, '发送', 'Send')}</span>
              </button>
            )}
          </form>
        </div>
      </div>

      <ImagePlaygroundSection baseUrl={baseUrl} tokens={tokens} lang={lang} />
    </div>
  )
}
