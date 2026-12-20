import { Check, Copy, ExternalLink, Terminal } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { fetchPricing, type SystemStatus } from '../api'
import { pick, type Lang } from '../i18n'
import { ProviderIcon } from '../ProviderIcon'
import { DOC_ERROR_CODES, DOC_VENDOR_GUIDES, type DocVendorGuide } from './docsData'

interface PricingItem {
  model_name: string
  quota_type: number
  model_ratio: number
  model_price: number
  completion_ratio: number
  cache_ratio?: number
  create_cache_ratio?: number
  enable_groups: string[]
}

type CodeLang = 'curl' | 'python' | 'node'

const DOMESTIC_PATTERN = /^(deepseek|glm|kimi|minimax|qwen|doubao|mimo|hy\d|step-)/i

function isDomestic(modelName: string): boolean {
  return DOMESTIC_PATTERN.test(modelName)
}

function formatPrice(val: number, cur: string): string {
  if (val === 0) return `${cur}0`
  if (val < 0.01) return `${cur}${val.toFixed(4)}`
  if (val < 1) return `${cur}${val.toFixed(3)}`
  return `${cur}${val.toFixed(2)}`
}

function buildSnippet(
  protocol: 'openai' | 'responses' | 'anthropic' | 'image',
  langTab: CodeLang,
  origin: string,
  model: string,
  extraParams = ''
): string {
  if (protocol === 'responses') {
    if (langTab === 'python') {
      return `from openai import OpenAI

client = OpenAI(
    base_url="${origin}/v1",
    api_key="sk-your-api-key",
)

resp = client.responses.create(
    model="${model}",
    input="你好，请介绍一下你自己",
)
print(resp.output_text)`
    }
    if (langTab === 'node') {
      return `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${origin}/v1",
  apiKey: "sk-your-api-key",
});

const resp = await client.responses.create({
  model: "${model}",
  input: "你好，请介绍一下你自己",
});
console.log(resp.output_text);`
    }
    return `curl ${origin}/v1/responses \\
  -H "Authorization: Bearer sk-your-api-key" \\
  -H "Content-Type: application/json" \\
  -d '{
  "model": "${model}",
  "input": "你好，请介绍一下你自己",
  "stream": false
}'`
  }

  if (protocol === 'anthropic') {
    if (langTab === 'python') {
      return `from anthropic import Anthropic

client = Anthropic(
    base_url="${origin}",
    api_key="sk-your-api-key",
)

msg = client.messages.create(
    model="${model}",
    max_tokens=1024,
    messages=[{"role": "user", "content": "你好，请介绍一下你自己"}],
)
print(msg.content[0].text)`
    }
    if (langTab === 'node') {
      return `import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  baseURL: "${origin}",
  apiKey: "sk-your-api-key",
});

const msg = await client.messages.create({
  model: "${model}",
  max_tokens: 1024,
  messages: [{ role: "user", content: "你好，请介绍一下你自己" }],
});
console.log(msg.content[0].text);`
    }
    return `curl ${origin}/v1/messages \\
  -H "x-api-key: sk-your-api-key" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
  "model": "${model}",
  "max_tokens": 1024,
  "messages": [
    {"role": "user", "content": "你好，请介绍一下你自己"}
  ]
}'`
  }

  if (protocol === 'image') {
    if (langTab === 'python') {
      return `from openai import OpenAI

client = OpenAI(
    base_url="${origin}/v1",
    api_key="sk-your-api-key",
)

res = client.images.generate(
    model="${model}",
    prompt="赛博朋克风格的城市夜景，电影感打光",
    size="1024x1024",
)
print(res.data[0].url)`
    }
    if (langTab === 'node') {
      return `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${origin}/v1",
  apiKey: "sk-your-api-key",
});

const res = await client.images.generate({
  model: "${model}",
  prompt: "赛博朋克风格的城市夜景，电影感打光",
  size: "1024x1024",
});
console.log(res.data[0].url);`
    }
    return `curl ${origin}/v1/images/generations \\
  -H "Authorization: Bearer sk-your-api-key" \\
  -H "Content-Type: application/json" \\
  -d '{
  "model": "${model}",
  "prompt": "赛博朋克风格的城市夜景，电影感打光",
  "size": "1024x1024"
}'`
  }

  if (langTab === 'python') {
    return `from openai import OpenAI

client = OpenAI(
    base_url="${origin}/v1",
    api_key="sk-your-api-key",
)

resp = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "你好，请介绍一下你自己"}],
    stream=False,
)
print(resp.choices[0].message.content)`
  }
  if (langTab === 'node') {
    return `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${origin}/v1",
  apiKey: "sk-your-api-key",
});

const resp = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "你好，请介绍一下你自己" }],
  stream: false,
});
console.log(resp.choices[0].message.content);`
  }
  return `curl ${origin}/v1/chat/completions \\
  -H "Authorization: Bearer sk-your-api-key" \\
  -H "Content-Type: application/json" \\
  -d '{
  "model": "${model}",
  "messages": [
    {"role": "user", "content": "你好，请介绍一下你自己"}
  ],
  "stream": false${extraParams}
}'`
}

function CodeBlock({
  code,
  id,
  copiedKey,
  onCopy,
  label,
}: {
  code: string
  id: string
  copiedKey: string | null
  onCopy: (key: string, text: string) => void
  label?: string
}) {
  const copied = copiedKey === id
  return (
    <div className='relative overflow-hidden border border-[var(--ef-rule)] bg-[var(--ef-cmd)] text-[var(--ef-cmd-text)]'>
      <div className='flex items-center justify-between border-b border-white/10 px-3 py-1.5'>
        <span className='ef-mono text-[11px] opacity-65'>{label || 'CODE'}</span>
        <button
          type='button'
          onClick={() => onCopy(id, code)}
          className='ef-mono inline-flex items-center gap-1 text-[11px] opacity-80 transition hover:text-[var(--ef-signal)] hover:opacity-100'
        >
          {copied ? <Check className='size-3 text-[var(--ef-green)]' /> : <Copy className='size-3' />}
          <span>{copied ? 'COPIED' : 'COPY'}</span>
        </button>
      </div>
      <pre className='ef-mono overflow-x-auto p-3.5 text-xs leading-relaxed'>{code}</pre>
    </div>
  )
}

export function DocsPage({
  status,
  lang,
  onNavigate,
}: {
  status: SystemStatus
  lang: Lang
  onNavigate: (path: string) => void
}) {
  const [models, setModels] = useState<PricingItem[]>([])
  const [groupRatioMap, setGroupRatioMap] = useState<Record<string, number>>({})
  const [usableGroupMap, setUsableGroupMap] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [codeLang, setCodeLang] = useState<CodeLang>('curl')
  const [activeSection, setActiveSection] = useState('quickstart')

  const origin = useMemo(() => {
    const raw = (status.server_address || (typeof window !== 'undefined' ? window.location.origin : '')).trim().replace(/\/+$/, '')
    if (!raw) return 'https://yunyi.silvite.cn'
    if (/^https?:\/\//i.test(raw)) return raw
    return `https://${raw.replace(/^\/+/, '')}`
  }, [status.server_address])

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      try {
        const res = await fetchPricing()
        const list = res?.data ?? []
        setModels(Array.isArray(list) ? list : [])
        setGroupRatioMap((res?.group_ratio ?? {}) as Record<string, number>)
        setUsableGroupMap((res?.usable_group ?? {}) as Record<string, string>)
      } finally {
        setLoading(false)
      }
    }
    void run()
  }, [])

  const copyText = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text)
    setCopiedKey(key)
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev))
    }, 1600)
  }

  const groupRows = useMemo(() => {
    const counts: Record<string, number> = {}
    models.forEach((m) => {
      ;(m.enable_groups || []).forEach((g) => {
        counts[g] = (counts[g] ?? 0) + 1
      })
    })
    return Object.keys(counts)
      .sort()
      .map((g) => ({
        name: g,
        count: counts[g],
        ratio: groupRatioMap[g] ?? 1,
        desc: usableGroupMap[g] ?? '',
      }))
  }, [models, groupRatioMap, usableGroupMap])

  const vendorSections = useMemo(() => {
    return DOC_VENDOR_GUIDES.map((guide) => {
      const matched = models
        .filter((m) => guide.matchPattern.test(m.model_name))
        .sort((a, b) => a.model_name.localeCompare(b.model_name))
      return { guide, models: matched }
    }).filter((s) => loading || s.models.length > 0)
  }, [models, loading])

  const scrollTo = (id: string) => {
    setActiveSection(id)
    document.getElementById(`doc-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const getMinRatio = (m: PricingItem): number => {
    const gs = m.enable_groups || []
    if (gs.length === 0) return 1
    return Math.min(...gs.map((g) => groupRatioMap[g] ?? 1))
  }

  return (
    <div className='space-y-6'>
      {/* Header */}
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// DOCS · API_REFERENCE'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {pick(lang, '模型接入文档', 'API Integration Docs')}
          </h1>
          <p className='mt-1.5 text-xs text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              '参考主流厂商官方 API 规范整理，模型列表与价格与站内实时同步。',
              'Structured after official provider API guides; models and prices sync live from the gateway.'
            )}
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <button
            type='button'
            onClick={() => copyText('base-url', `${origin}/v1`)}
            className='ef-panel ef-mono inline-flex items-center gap-2 px-3 py-2 text-xs hover:border-[var(--ef-signal)]'
          >
            <Terminal className='size-3.5 text-[var(--ef-signal)]' />
            <span>{origin}/v1</span>
            {copiedKey === 'base-url' ? (
              <Check className='size-3.5 text-[var(--ef-green)]' />
            ) : (
              <Copy className='size-3.5 text-[var(--ef-ink-2)]' />
            )}
          </button>
          <button
            type='button'
            onClick={() => onNavigate('/pricing')}
            className='ef-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs'
          >
            <span>{pick(lang, '模型广场', 'Model Catalog')}</span>
            <ExternalLink className='size-3' />
          </button>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className='grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]'>
        {/* Sticky Sidebar TOC */}
        <aside className='lg:sticky lg:top-[72px] lg:self-start'>
          <nav className='ef-panel space-y-1 p-3'>
            <div className='ef-eyebrow px-2 pb-1.5 text-[11px]'>
              {pick(lang, '目录', 'CONTENTS')}
            </div>
            {[
              { id: 'quickstart', zh: '01 · 快速开始', en: '01 · Quickstart' },
              { id: 'groups', zh: '02 · 分组与模型', en: '02 · Groups & Models' },
              { id: 'reference', zh: '03 · 接口参考', en: '03 · API Reference' },
              { id: 'errors', zh: '04 · 错误码排查', en: '04 · Error Codes' },
            ].map((item) => (
              <button
                key={item.id}
                type='button'
                onClick={() => scrollTo(item.id)}
                className={`ef-mono flex w-full items-center px-2 py-1.5 text-left text-xs transition ${
                  activeSection === item.id
                    ? 'bg-[var(--ef-signal)] font-bold text-[var(--ef-on-signal)]'
                    : 'text-[var(--ef-ink-2)] hover:bg-[var(--ef-panel-muted)] hover:text-[var(--ef-ink)]'
                }`}
              >
                {pick(lang, item.zh, item.en)}
              </button>
            ))}

            <div className='ef-eyebrow px-2 pt-3 pb-1 text-[11px]'>
              {pick(lang, '分厂商指南', 'PROVIDERS')}
            </div>
            {vendorSections.map(({ guide }) => (
              <button
                key={guide.id}
                type='button'
                onClick={() => scrollTo(`vendor-${guide.id}`)}
                className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs transition ${
                  activeSection === `vendor-${guide.id}`
                    ? 'bg-[var(--ef-signal)] font-bold text-[var(--ef-on-signal)]'
                    : 'text-[var(--ef-ink-2)] hover:bg-[var(--ef-panel-muted)] hover:text-[var(--ef-ink)]'
                }`}
              >
                <ProviderIcon hints={[guide.iconHint]} size={13} />
                <span className='truncate'>{pick(lang, guide.nameZh.split('·')[0].trim(), guide.nameEn.split('·')[0].trim())}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Content */}
        <div className='min-w-0 space-y-8'>
          {/* 01 Quickstart */}
          <section id='doc-quickstart' className='ef-panel scroll-mt-20 space-y-5 p-6'>
            <div className='flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ef-rule)] pb-3'>
              <div>
                <div className='ef-eyebrow'>{'// 01 · QUICKSTART'}</div>
                <h2 className='mt-0.5 text-lg font-extrabold'>
                  {pick(lang, '快速开始', 'Quickstart')}
                </h2>
              </div>
              <div className='inline-flex border border-[var(--ef-rule)]'>
                {(['curl', 'python', 'node'] as CodeLang[]).map((t) => (
                  <button
                    key={t}
                    type='button'
                    onClick={() => setCodeLang(t)}
                    className={`ef-mono px-3 py-1.5 text-xs font-bold uppercase ${
                      codeLang === t
                        ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                        : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                    }`}
                  >
                    {t === 'curl' ? 'cURL' : t === 'python' ? 'Python' : 'Node.js'}
                  </button>
                ))}
              </div>
            </div>

            <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
              <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-3.5'>
                <div className='ef-eyebrow text-[11px]'>{'BASE_URL (OPENAI)'}</div>
                <div className='ef-mono mt-1 truncate text-xs font-bold'>{origin}/v1</div>
              </div>
              <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-3.5'>
                <div className='ef-eyebrow text-[11px]'>{'BASE_URL (ANTHROPIC)'}</div>
                <div className='ef-mono mt-1 truncate text-xs font-bold'>{origin}</div>
              </div>
              <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-3.5'>
                <div className='ef-eyebrow text-[11px]'>{pick(lang, '计费口径', 'BILLING')}</div>
                <div className='ef-mono mt-1 text-xs font-bold'>
                  {pick(lang, '外模 ¥1=$1 · 国模 ¥1=¥1', 'Global ¥1=$1 · CN ¥1=¥1')}
                </div>
              </div>
            </div>

            <ol className='list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
              <li>
                {pick(
                  lang,
                  '前往「密钥」页签发 API Key，并选择需要调用的分组（不同分组对应不同号池与折扣倍率）。',
                  'Create an API Key in the Keys page and bind it to the target group.'
                )}
              </li>
              <li>
                {pick(
                  lang,
                  '使用 CC Switch / Claude Code / Codex / Cursor 等客户端时，直接在密钥行点击「CC Switch」一键导入，免手动配置。',
                  'For CC Switch / Claude Code / Codex / Cursor, click CC Switch on any key row for one-click import.'
                )}
              </li>
              <li>
                {pick(
                  lang,
                  '代码直连时只需把官方 SDK 的 Base URL 替换为本站地址，API Key 替换为本站密钥即可。',
                  'For direct SDK calls, replace the official base URL and API key with your site endpoint and key.'
                )}
              </li>
            </ol>

            <CodeBlock
              id={`qs-${codeLang}`}
              copiedKey={copiedKey}
              onCopy={copyText}
              label={codeLang === 'curl' ? 'BASH / CURL' : codeLang.toUpperCase()}
              code={buildSnippet('openai', codeLang, origin, 'deepseek-v4-pro')}
            />
          </section>

          {/* 02 Groups & Models */}
          <section id='doc-groups' className='ef-panel scroll-mt-20 space-y-4 p-6'>
            <div className='border-b border-[var(--ef-rule)] pb-3'>
              <div className='ef-eyebrow'>{'// 02 · GROUPS_AND_MODELS'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold'>
                {pick(lang, `分组与在线模型（实时 ${models.length} 个）`, `Groups & Live Models (${models.length})`)}
              </h2>
            </div>

            <div className='overflow-x-auto border border-[var(--ef-rule)]'>
              <table className='w-full text-left text-xs'>
                <thead className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                  <tr>
                    <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '分组名称', 'Group')}</th>
                    <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '站内倍率', 'Ratio')}</th>
                    <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '模型数', 'Models')}</th>
                    <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '备注说明', 'Notes')}</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-[var(--ef-rule)]'>
                  {groupRows.map((g) => (
                    <tr key={g.name}>
                      <td className='ef-mono px-3 py-2.5 font-bold'>
                        <span className='inline-flex items-center gap-1.5'>
                          <ProviderIcon hints={[g.name, g.desc]} size={14} />
                          <span>{g.name}</span>
                        </span>
                      </td>
                      <td className='ef-mono px-3 py-2.5 font-bold text-[var(--ef-green)]'>
                        ×{g.ratio}
                      </td>
                      <td className='ef-mono px-3 py-2.5'>{g.count}</td>
                      <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                        {g.name.includes('福利')
                          ? pick(lang, '低价福利池，不保稳定，酌情使用', 'Low-cost best-effort pool')
                          : g.name === 'Image'
                            ? pick(lang, '图像生成与编辑接口', 'Image generation & edit API')
                            : g.name === 'ccmax'
                              ? pick(lang, '原生 Anthropic 协议，推荐 Claude Code', 'Native Anthropic route')
                              : pick(lang, '常规稳定可用分组', 'Standard active group')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 03 API Reference */}
          <section id='doc-reference' className='ef-panel scroll-mt-20 space-y-4 p-6'>
            <div className='border-b border-[var(--ef-rule)] pb-3'>
              <div className='ef-eyebrow'>{'// 03 · API_ENDPOINTS'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold'>
                {pick(lang, '通用接口参考', 'API Endpoint Reference')}
              </h2>
            </div>

            <div className='overflow-x-auto border border-[var(--ef-rule)]'>
              <table className='w-full text-left text-xs'>
                <thead className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                  <tr>
                    <th className='ef-eyebrow px-3 py-2.5'>METHOD</th>
                    <th className='ef-eyebrow px-3 py-2.5'>ENDPOINT</th>
                    <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '鉴权头', 'Auth Header')}</th>
                    <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '用途', 'Purpose')}</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-[var(--ef-rule)]'>
                  <tr>
                    <td className='ef-mono px-3 py-2.5 font-bold text-[var(--ef-green)]'>POST</td>
                    <td className='ef-mono px-3 py-2.5'>/v1/responses</td>
                    <td className='ef-mono px-3 py-2.5'>Authorization: Bearer &lt;KEY&gt;</td>
                    <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                      {pick(lang, 'OpenAI Responses API（推荐 GPT 系列 / Codex；支持 GET WS 与 /compact）', 'OpenAI Responses API (recommended for GPT / Codex; supports WS & /compact)')}
                    </td>
                  </tr>
                  <tr>
                    <td className='ef-mono px-3 py-2.5 font-bold text-[var(--ef-green)]'>POST</td>
                    <td className='ef-mono px-3 py-2.5'>/v1/chat/completions</td>
                    <td className='ef-mono px-3 py-2.5'>Authorization: Bearer &lt;KEY&gt;</td>
                    <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                      {pick(lang, 'OpenAI 兼容对话补全（支持 SSE 流式与 Tool Use）', 'OpenAI-compatible chat completions (SSE & tools)')}
                    </td>
                  </tr>
                  <tr>
                    <td className='ef-mono px-3 py-2.5 font-bold text-[var(--ef-green)]'>POST</td>
                    <td className='ef-mono px-3 py-2.5'>/v1/responses/compact</td>
                    <td className='ef-mono px-3 py-2.5'>Authorization: Bearer &lt;KEY&gt;</td>
                    <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                      {pick(lang, 'Responses 上下文压缩（Codex 常用）', 'Responses context compaction (Codex)')}
                    </td>
                  </tr>
                  <tr>
                    <td className='ef-mono px-3 py-2.5 font-bold text-[var(--ef-green)]'>POST</td>
                    <td className='ef-mono px-3 py-2.5'>/v1/messages</td>
                    <td className='ef-mono px-3 py-2.5'>x-api-key: &lt;KEY&gt;</td>
                    <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                      {pick(lang, 'Anthropic 原生消息协议（推荐用于 ccmax / Claude Code）', 'Native Anthropic Messages API')}
                    </td>
                  </tr>
                  <tr>
                    <td className='ef-mono px-3 py-2.5 font-bold text-[var(--ef-green)]'>POST</td>
                    <td className='ef-mono px-3 py-2.5'>/v1/images/generations</td>
                    <td className='ef-mono px-3 py-2.5'>Authorization: Bearer &lt;KEY&gt;</td>
                    <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                      {pick(lang, '文生图接口（Image 分组）', 'Text-to-image generation')}
                    </td>
                  </tr>
                  <tr>
                    <td className='ef-mono px-3 py-2.5 font-bold text-[var(--ef-green)]'>POST</td>
                    <td className='ef-mono px-3 py-2.5'>/v1/images/edits</td>
                    <td className='ef-mono px-3 py-2.5'>Authorization: Bearer &lt;KEY&gt;</td>
                    <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                      {pick(lang, '图像编辑接口（multipart/form-data）', 'Image editing (multipart)')}
                    </td>
                  </tr>
                  <tr>
                    <td className='ef-mono px-3 py-2.5 font-bold text-[var(--ef-blue)]'>GET</td>
                    <td className='ef-mono px-3 py-2.5'>/v1/models</td>
                    <td className='ef-mono px-3 py-2.5'>Authorization: Bearer &lt;KEY&gt;</td>
                    <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                      {pick(lang, '获取当前密钥分组下可用的模型列表', 'List models enabled for the key group')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Vendor Guides */}
          {vendorSections.map(({ guide, models: vModels }: { guide: DocVendorGuide; models: PricingItem[] }) => {
            const sampleModel =
              vModels.find((m) => m.model_name === guide.defaultModel)?.model_name ||
              vModels[0]?.model_name ||
              guide.defaultModel
            return (
              <section
                key={guide.id}
                id={`doc-vendor-${guide.id}`}
                className='ef-panel scroll-mt-20 space-y-4 p-6'
              >
                <div className='flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ef-rule)] pb-3'>
                  <div className='flex items-start gap-3'>
                    <div className='mt-0.5 flex size-8 shrink-0 items-center justify-center border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                      <ProviderIcon hints={[guide.iconHint]} size={18} />
                    </div>
                    <div>
                      <h2 className='text-lg font-extrabold'>{pick(lang, guide.nameZh, guide.nameEn)}</h2>
                      <p className='mt-0.5 text-xs text-[var(--ef-ink-2)]'>
                        {pick(lang, guide.summaryZh, guide.summaryEn)}
                      </p>
                    </div>
                  </div>
                  <div className='flex flex-wrap gap-1.5'>
                    {(lang === 'zh' ? guide.highlightsZh : guide.highlightsEn).map((h) => (
                      <span
                        key={h}
                        className='ef-mono bg-[var(--ef-chip)] px-2 py-0.5 text-[11px] font-bold'
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Live Model Table for this Vendor */}
                {vModels.length > 0 && (
                  <div className='overflow-x-auto border border-[var(--ef-rule)]'>
                    <table className='w-full text-left text-xs'>
                      <thead className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                        <tr>
                          <th className='ef-eyebrow px-3 py-2'>{pick(lang, '模型 ID（点击复制）', 'Model ID')}</th>
                          <th className='ef-eyebrow px-3 py-2'>{pick(lang, '输入 / 1M', 'Input / 1M')}</th>
                          <th className='ef-eyebrow px-3 py-2'>{pick(lang, '输出 / 1M', 'Output / 1M')}</th>
                          <th className='ef-eyebrow px-3 py-2'>{pick(lang, '缓存读 / 1M', 'Cache Read')}</th>
                          <th className='ef-eyebrow px-3 py-2'>{pick(lang, '所属分组', 'Groups')}</th>
                        </tr>
                      </thead>
                      <tbody className='divide-y divide-[var(--ef-rule)]'>
                        {vModels.map((m) => {
                          const r = getMinRatio(m)
                          const cur = isDomestic(m.model_name) ? '¥' : '$'
                          const isPerCall = m.quota_type === 1
                          const inPerM = m.model_ratio * 2 * r
                          const outPerM = inPerM * (m.completion_ratio || 1)
                          const cachePerM =
                            typeof m.cache_ratio === 'number' ? inPerM * m.cache_ratio : null
                          const copyId = `m-${guide.id}-${m.model_name}`
                          return (
                            <tr key={m.model_name}>
                              <td className='ef-mono px-3 py-2'>
                                <button
                                  type='button'
                                  onClick={() => copyText(copyId, m.model_name)}
                                  className='inline-flex items-center gap-1.5 font-bold hover:text-[var(--ef-signal)]'
                                >
                                  <span>{m.model_name}</span>
                                  {copiedKey === copyId ? (
                                    <Check className='size-3 text-[var(--ef-green)]' />
                                  ) : (
                                    <Copy className='size-3 opacity-50' />
                                  )}
                                </button>
                              </td>
                              <td className='ef-mono px-3 py-2 font-bold'>
                                {isPerCall
                                  ? `${formatPrice(m.model_price * r, cur)}/${pick(lang, '次', 'call')}`
                                  : formatPrice(inPerM, cur)}
                              </td>
                              <td className='ef-mono px-3 py-2 font-bold'>
                                {isPerCall ? '—' : formatPrice(outPerM, cur)}
                              </td>
                              <td className='ef-mono px-3 py-2 font-bold text-[var(--ef-green)]'>
                                {isPerCall || cachePerM === null ? '—' : formatPrice(cachePerM, cur)}
                              </td>
                              <td className='px-3 py-2'>
                                <div className='flex flex-wrap gap-1'>
                                  {(m.enable_groups || []).map((g) => (
                                    <span
                                      key={g}
                                      className='ef-mono bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px]'
                                    >
                                      {g} ×{groupRatioMap[g] ?? 1}
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Notes */}
                <ul className='list-disc space-y-1 pl-5 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
                  {(lang === 'zh' ? guide.notesZh : guide.notesEn).map((n, idx) => (
                    <li key={idx}>{n}</li>
                  ))}
                </ul>

                {/* Sample Request */}
                <CodeBlock
                  id={`v-${guide.id}-${codeLang}`}
                  copiedKey={copiedKey}
                  onCopy={copyText}
                  label={`${guide.protocol.toUpperCase()} · ${codeLang.toUpperCase()} · ${sampleModel}`}
                  code={buildSnippet(guide.protocol, codeLang, origin, sampleModel, guide.sampleParams)}
                />
              </section>
            )
          })}

          {/* 04 Error Codes */}
          <section id='doc-errors' className='ef-panel scroll-mt-20 space-y-4 p-6'>
            <div className='border-b border-[var(--ef-rule)] pb-3'>
              <div className='ef-eyebrow'>{'// 04 · TROUBLESHOOTING'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold'>
                {pick(lang, '常见错误码与排查', 'Error Codes & Troubleshooting')}
              </h2>
            </div>

            <div className='overflow-x-auto border border-[var(--ef-rule)]'>
              <table className='w-full text-left text-xs'>
                <thead className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                  <tr>
                    <th className='ef-eyebrow px-3 py-2.5'>HTTP</th>
                    <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '常见原因', 'Cause')}</th>
                    <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '排查建议', 'Resolution')}</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-[var(--ef-rule)]'>
                  {DOC_ERROR_CODES.map((ec) => (
                    <tr key={ec.code}>
                      <td className='ef-mono px-3 py-2.5 font-extrabold text-[var(--ef-red)]'>
                        {ec.code}
                      </td>
                      <td className='px-3 py-2.5 font-medium'>{pick(lang, ec.zh, ec.en)}</td>
                      <td className='px-3 py-2.5 text-[var(--ef-ink-2)]'>
                        {pick(lang, ec.fixZh, ec.fixEn)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
