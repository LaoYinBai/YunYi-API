import { BookOpen, Check, Copy, ExternalLink, GraduationCap, Smartphone, Terminal } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { fetchPricing, type SystemStatus } from '../api'
import { ContactAdminQrModal } from '../ContactAdminCard'
import { pick, type Lang } from '../i18n'
import { ProviderIcon } from '../ProviderIcon'
import {
  DOC_CLIENT_DOWNLOADS,
  DOC_ERROR_CODES,
  DOC_FAQS,
  DOC_NETWORK_TOOLS,
  DOC_VENDOR_GUIDES,
  type DocVendorGuide,
} from './docsData'
import { DocsTutorialSection } from './DocsTutorialSection'

interface PricingItem {
  model_name: string
}

type CodeLang = 'curl' | 'python' | 'node'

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
  showMobileAppDownload,
  onOpenMobileDownload,
}: {
  status: SystemStatus
  lang: Lang
  onNavigate: (path: string) => void
  showMobileAppDownload?: boolean
  onOpenMobileDownload?: () => void
}) {
  const [models, setModels] = useState<PricingItem[]>([])
  const [groupRatioMap, setGroupRatioMap] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [docTab, setDocTab] = useState<'tutorial' | 'api'>(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab')
      if (tab === 'api') return 'api'
    }
    return 'tutorial'
  })
  const [codeLang, setCodeLang] = useState<CodeLang>('curl')
  const [activeSection, setActiveSection] = useState('quickstart')
  const [wechatOpen, setWechatOpen] = useState(false)
  const [openFaqs, setOpenFaqs] = useState<Record<string, boolean>>({})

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

  const featuredClient = DOC_CLIENT_DOWNLOADS.find((c) => c.featured)
  const regularClients = DOC_CLIENT_DOWNLOADS.filter((c) => !c.featured)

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

  // Scroll-spy: keep left TOC highlight synced with actual viewport position
  useEffect(() => {
    let rafId = 0
    const updateActive = () => {
      rafId = 0
      const sections = Array.from(
        document.querySelectorAll<HTMLElement>('section[id^="doc-"]')
      )
      if (sections.length === 0) return
      const offset = 128
      let current = sections[0].id.replace(/^doc-/, '')
      for (const el of sections) {
        if (el.getBoundingClientRect().top <= offset) {
          current = el.id.replace(/^doc-/, '')
        } else {
          break
        }
      }
      // Snap to last section when scrolled to the bottom of the page
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24) {
        current = sections[sections.length - 1].id.replace(/^doc-/, '')
      }
      setActiveSection((prev) => (prev === current ? prev : current))
    }
    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(updateActive)
    }
    updateActive()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [vendorSections.length])

  const formatDynamicRatios = (text: string): string => {
    return text.replace(/\{\{ratio:([^}]+)\}\}/g, (_match, groupKey: string) => {
      const target = groupKey.trim()
      const exact = groupRatioMap[target]
      if (typeof exact === 'number') return `×${exact}`
      const matchedKey = Object.keys(groupRatioMap).find((k) => k.includes(target))
      if (matchedKey && typeof groupRatioMap[matchedKey] === 'number') {
        return `×${groupRatioMap[matchedKey]}`
      }
      return pick(lang, '实时倍率见模型广场', 'live ratio')
    })
  }

  const renderFaqAnswer = (text: string): ReactNode[] => {
    const tokenRe =
      /(《用户服务协议》|《隐私政策》|《服务免责声明》|「04 \/\/ 对话」|「04 \/\/ 调试」|站内调试台|「02 · 客户端下载」|「密钥」页|「05 \/\/ 日志」|钱包页|站长微信|yunyi@silvite\.cn|Terms of Service|Privacy Policy|04 \/\/ Chat|04 \/\/ Playground|05 \/\/ Logs|section 02|Wallet|admin on WeChat|admin WeChat QR)/g
    const linkCls =
      'font-bold text-[var(--ef-ink)] underline underline-offset-4 transition-colors hover:text-[var(--ef-signal)]'
    return text.split(tokenRe).filter(Boolean).map((part, idx) => {
      if (part === '《用户服务协议》' || part === 'Terms of Service') {
        return (
          <button key={idx} type='button' onClick={() => onNavigate('/terms')} className={linkCls}>
            {part}
          </button>
        )
      }
      if (part === '《隐私政策》' || part === 'Privacy Policy') {
        return (
          <button key={idx} type='button' onClick={() => onNavigate('/privacy')} className={linkCls}>
            {part}
          </button>
        )
      }
      if (part === '《服务免责声明》') {
        return (
          <button key={idx} type='button' onClick={() => onNavigate('/disclaimer')} className={linkCls}>
            {part}
          </button>
        )
      }
      if (
        part === '「04 // 对话」' ||
        part === '「04 // 调试」' ||
        part === '站内调试台' ||
        part === '04 // Chat' ||
        part === '04 // Playground'
      ) {
        return (
          <button key={idx} type='button' onClick={() => onNavigate('/playground')} className={linkCls}>
            {part}
          </button>
        )
      }
      if (part === '「02 · 客户端下载」' || part === 'section 02') {
        return (
          <button key={idx} type='button' onClick={() => scrollTo('clients')} className={linkCls}>
            {part}
          </button>
        )
      }
      if (part === '「密钥」页') {
        return (
          <button key={idx} type='button' onClick={() => onNavigate('/keys')} className={linkCls}>
            {part}
          </button>
        )
      }
      if (part === '「05 // 日志」' || part === '05 // Logs') {
        return (
          <button key={idx} type='button' onClick={() => onNavigate('/logs')} className={linkCls}>
            {part}
          </button>
        )
      }
      if (part === '钱包页' || part === 'Wallet') {
        return (
          <button key={idx} type='button' onClick={() => onNavigate('/wallet')} className={linkCls}>
            {part}
          </button>
        )
      }
      if (part === '站长微信' || part === 'admin on WeChat' || part === 'admin WeChat QR') {
        return (
          <button key={idx} type='button' onClick={() => setWechatOpen(true)} className={linkCls}>
            {part}
          </button>
        )
      }
      if (part === 'yunyi@silvite.cn') {
        return (
          <a key={idx} href='mailto:yunyi@silvite.cn' className={`ef-mono ${linkCls}`}>
            {part}
          </a>
        )
      }
      return <span key={idx}>{part}</span>
    })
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
              '覆盖快速接入、正版客户端下载、协议说明与错误排查；实时模型与价格请前往模型广场。',
              'Quickstart, official client downloads, protocol guides, and troubleshooting; see Model Catalog for live models and pricing.'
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

      {/* Top-Level Priority Switcher: Visual Tutorial first -> API Reference */}
      <div className='flex flex-wrap items-center gap-2 border-b border-[var(--ef-rule)] pb-4'>
        <button
          type='button'
          onClick={() => {
            setDocTab('tutorial')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          className={`ef-mono ef-cut-sm inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold transition-colors ${
            docTab === 'tutorial'
              ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
              : 'border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
          }`}
        >
          <GraduationCap className='size-4' />
          <span>{pick(lang, '01 // 新手图解教程（推荐先看）', '01 // Visual Tutorial')}</span>
        </button>
        <button
          type='button'
          onClick={() => {
            setDocTab('api')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          className={`ef-mono ef-cut-sm inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold transition-colors ${
            docTab === 'api'
              ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
              : 'border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
          }`}
        >
          <BookOpen className='size-4' />
          <span>{pick(lang, '02 // API 接入文档与客户端下载', '02 // API Reference & Clients')}</span>
        </button>
      </div>

      {docTab === 'tutorial' ? (
        <DocsTutorialSection
          lang={lang}
          onNavigate={onNavigate}
          onSwitchToApiDocs={() => {
            setDocTab('api')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      ) : (
        /* Main 2-column layout (API Reference) */
        <div className='grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-[220px_minmax(0,1fr)]'>
        {/* Mobile Horizontal Section Pills */}
        <div className='flex max-w-full flex-nowrap gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden'>
          {[
            { id: 'quickstart', zh: '01 快速开始', en: '01 Quickstart' },
            { id: 'clients', zh: '02 客户端', en: '02 Clients' },
            { id: 'reference', zh: '03 接口参考', en: '03 Endpoints' },
            { id: 'errors', zh: '04 错误码', en: '04 Errors' },
            { id: 'faq', zh: '05 问答', en: '05 FAQ' },
          ].map((item) => (
            <button
              key={item.id}
              type='button'
              onClick={() => scrollTo(item.id)}
              className={`ef-mono shrink-0 whitespace-nowrap border px-3 py-1.5 text-xs font-bold ${
                activeSection === item.id
                  ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)]'
              }`}
            >
              {pick(lang, item.zh, item.en)}
            </button>
          ))}
        </div>

        {/* Sticky Sidebar TOC (Desktop) */}
        <aside className='hidden lg:sticky lg:top-[72px] lg:block lg:self-start'>
          <nav className='ef-panel space-y-1 p-3'>
            <div className='ef-eyebrow px-2 pb-1.5 text-[11px]'>
              {pick(lang, '目录', 'CONTENTS')}
            </div>
            {[
              { id: 'quickstart', zh: '01 · 快速开始', en: '01 · Quickstart' },
              { id: 'clients', zh: '02 · 客户端下载', en: '02 · Clients' },
              { id: 'reference', zh: '03 · 接口参考', en: '03 · API Reference' },
              { id: 'errors', zh: '04 · 错误码排查', en: '04 · Error Codes' },
              { id: 'faq', zh: '05 · 常见问答', en: '05 · FAQ' },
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
          <section id='doc-quickstart' className='ef-panel scroll-mt-20 space-y-5 p-4 sm:p-6'>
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

            {/* Zero-install Playground fast-path banner */}
            <div className='flex flex-wrap items-center justify-between gap-3 border border-[var(--ef-signal)]/70 bg-[var(--ef-signal)]/10 px-4 py-3'>
              <div className='min-w-0 flex-1 space-y-0.5'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='ef-mono bg-[var(--ef-signal)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ef-on-signal)] uppercase'>
                    {pick(lang, '新手首通', 'FAST PATH')}
                  </span>
                  <span className='text-xs font-extrabold text-[var(--ef-ink)]'>
                    {pick(
                      lang,
                      '零安装、免代理，10 秒问出第一句「你好」',
                      'Zero install, no proxy — send your first message in 10s'
                    )}
                  </span>
                </div>
                <p className='text-[11px] text-[var(--ef-ink-2)]'>
                  {pick(
                    lang,
                    '不用先下客户端或配环境：直接打开站内「04 // 对话」，选好模型就能立刻对话验证通不通。',
                    'Skip installers for now: open 04 // Chat, pick a model, and test live.'
                  )}
                </p>
              </div>
              <button
                type='button'
                onClick={() => onNavigate('/playground')}
                className='ef-btn-signal ef-cut-sm inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 text-xs font-bold'
              >
                <span>{pick(lang, '去 04 // 对话', 'Open Chat')}</span>
                <ExternalLink className='size-3' />
              </button>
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
                  '使用 CC Switch 统一接入 Claude Desktop / Claude Code / Codex 等客户端：在密钥行点击「CC Switch」一键导入，免手动配置。',
                  'Use CC Switch to connect Claude Desktop, Claude Code, Codex, and more—click CC Switch on any key row for one-click import.'
                )}{' '}
                <button
                  type='button'
                  onClick={() => scrollTo('clients')}
                  className='font-semibold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
                >
                  {pick(lang, '前往客户端下载 ↓', 'Download clients ↓')}
                </button>
              </li>
              <li>
                {pick(
                  lang,
                  '代码直连时只需把官方 SDK 的 Base URL 替换为本站地址，API Key 替换为本站密钥即可；实时模型列表与倍率请查看',
                  'For direct SDK calls, replace the official base URL and API key; view live models and ratios in'
                )}{' '}
                <button
                  type='button'
                  onClick={() => onNavigate('/pricing')}
                  className='font-semibold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
                >
                  {pick(lang, '模型广场 ↗', 'Model Catalog ↗')}
                </button>
                {lang === 'zh' ? '。' : '.'}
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

          {/* 02 Clients */}
          <section id='doc-clients' className='ef-panel scroll-mt-20 space-y-4 p-4 sm:p-6'>
            <div className='border-b border-[var(--ef-rule)] pb-3'>
              <div className='ef-eyebrow'>{'// 02 · OFFICIAL_CLIENTS'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold'>
                {pick(lang, '正版客户端与工具下载', 'Official Clients & Tools')}
              </h2>
              <p className='mt-1 text-xs text-[var(--ef-ink-2)]'>
                {pick(
                  lang,
                  '精选 CC Switch 主流支持客户端，全部指向官方站点或 GitHub 仓库。',
                  'Curated CC Switch-supported clients linking directly to official sites or GitHub repositories.'
                )}
              </p>
            </div>

            {showMobileAppDownload && onOpenMobileDownload && (
              <div className='flex flex-col gap-3 border border-[var(--ef-signal)]/70 bg-[var(--ef-panel-muted)] p-4 sm:flex-row sm:items-center sm:justify-between'>
                <div className='flex min-w-0 items-start gap-3'>
                  <div className='flex size-9 shrink-0 items-center justify-center border border-[var(--ef-signal)]/50 bg-[var(--ef-signal)]/15 text-[var(--ef-signal)]'>
                    <Smartphone className='size-4' />
                  </div>
                  <div className='min-w-0 space-y-0.5'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <span className='ef-mono bg-[var(--ef-signal)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ef-on-signal)] uppercase'>
                        {pick(lang, '官方', 'OFFICIAL')}
                      </span>
                      <span className='text-sm font-extrabold'>
                        {pick(lang, '云驿手机客户端', 'YunYi Mobile App')}
                      </span>
                    </div>
                    <p className='text-xs text-[var(--ef-ink-2)]'>
                      {pick(
                        lang,
                        '专为手机端重排的 WebView 客户端，支持查余额、看账单、管密钥与手机对话生图。',
                        'Dedicated mobile WebView client for managing keys, logs, and chatting on the go.'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type='button'
                  onClick={onOpenMobileDownload}
                  className='ef-btn-signal ef-cut-btn ef-mono inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 px-4 py-2 text-xs uppercase'
                >
                  <Smartphone className='size-3.5' />
                  <span>{pick(lang, '下载手机端', 'Download App')}</span>
                </button>
              </div>
            )}

            {featuredClient && (
              <div className='flex flex-col gap-4 border border-[var(--ef-signal)] bg-[var(--ef-signal)]/10 p-4 sm:flex-row sm:items-center sm:justify-between'>
                <div className='min-w-0 flex-1 space-y-1.5'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='ef-mono bg-[var(--ef-signal)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ef-on-signal)] uppercase'>
                      {pick(lang, '必备', 'REQUIRED')}
                    </span>
                    <span className='text-sm font-extrabold'>{featuredClient.name}</span>
                    <span className='ef-mono bg-[var(--ef-chip)] px-2 py-0.5 text-[10px]'>
                      {featuredClient.protocolTag}
                    </span>
                    <span className='ef-mono border border-[var(--ef-orange)]/50 bg-[var(--ef-orange)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-orange)]'>
                      {pick(
                        lang,
                        featuredClient.networkNoteZh || '建议代理',
                        featuredClient.networkNoteEn || 'Proxy recommended'
                      )}
                    </span>
                  </div>
                  <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
                    {pick(lang, featuredClient.descZh, featuredClient.descEn)}
                  </p>
                </div>
                <div className='grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:flex-wrap sm:items-center'>
                  <a
                    href={featuredClient.url}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='ef-btn-signal ef-cut-btn inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold'
                  >
                    <span>
                      {pick(
                        lang,
                        featuredClient.urlLabelZh || '官网',
                        featuredClient.urlLabelEn || 'Website'
                      )}
                    </span>
                    <ExternalLink className='size-3' />
                  </a>
                  {featuredClient.secondaryUrl && (
                    <a
                      href={featuredClient.secondaryUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='ef-btn-outline inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3 py-2 text-xs'
                    >
                      <span>
                        {pick(
                          lang,
                          featuredClient.secondaryLabelZh || '官网',
                          featuredClient.secondaryLabelEn || 'Website'
                        )}
                      </span>
                      <ExternalLink className='size-3' />
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              {regularClients.map((client) => (
                <div
                  key={client.id}
                  className={`flex flex-col justify-between gap-3 border p-3.5 ${
                    client.warningZh
                      ? 'border-[var(--ef-red)]/60 bg-[var(--ef-red)]/5 sm:col-span-2'
                      : 'border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'
                  }`}
                >
                  <div className='space-y-1.5'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <span className='inline-flex items-center gap-2 text-sm font-bold'>
                        <ProviderIcon hints={[client.iconHint, client.name]} size={15} />
                        <span>{client.name}</span>
                        {client.warningZh && (
                          <span className='ef-mono bg-[var(--ef-red)] px-1.5 py-0.5 text-[10px] font-extrabold text-white uppercase'>
                            {pick(lang, '防仿冒提醒', 'SECURITY WARNING')}
                          </span>
                        )}
                      </span>
                      <span className='ef-mono bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px]'>
                        {client.protocolTag}
                      </span>
                    </div>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      <span
                        className={`ef-mono border px-1.5 py-0.5 text-[10px] font-bold ${
                          client.network === 'direct'
                            ? 'border-[var(--ef-green)]/50 bg-[var(--ef-green)]/10 text-[var(--ef-green)]'
                            : client.network === 'proxy'
                              ? 'border-[var(--ef-red)]/50 bg-[var(--ef-red)]/10 text-[var(--ef-red)]'
                              : 'border-[var(--ef-orange)]/50 bg-[var(--ef-orange)]/10 text-[var(--ef-orange)]'
                        }`}
                      >
                        {client.network === 'direct'
                          ? pick(lang, '直连可用', 'DIRECT')
                          : client.network === 'proxy'
                            ? pick(lang, '需要代理', 'PROXY')
                            : pick(lang, '建议代理', 'MIXED')}
                      </span>
                      {client.networkNoteZh && (
                        <span className='text-[10px] text-[var(--ef-ink-2)]'>
                          {pick(lang, client.networkNoteZh, client.networkNoteEn || client.networkNoteZh)}
                        </span>
                      )}
                    </div>
                    <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
                      {pick(lang, client.descZh, client.descEn)}
                    </p>
                    {client.warningZh && (
                      <p className='text-[11px] leading-relaxed font-semibold text-[var(--ef-red)]'>
                        {pick(lang, client.warningZh, client.warningEn || client.warningZh)}
                      </p>
                    )}
                  </div>
                  <div className='flex flex-wrap items-center justify-end gap-3'>
                    <a
                      href={client.url}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='ef-mono inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
                    >
                      <span>{pick(lang, client.urlLabelZh || '官网', client.urlLabelEn || 'Official Site')}</span>
                      <ExternalLink className='size-3' />
                    </a>
                    {client.secondaryUrl && (
                      <a
                        href={client.secondaryUrl}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='ef-mono inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ef-ink-2)] underline underline-offset-4 hover:text-[var(--ef-ink)]'
                      >
                        <span>{pick(lang, client.secondaryLabelZh || 'GitHub', client.secondaryLabelEn || 'GitHub')}</span>
                        <ExternalLink className='size-3' />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <p className='text-[11px] leading-relaxed text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '注：以上均为第三方官方站点或仓库，本站仅提供导航与接入配置，下载前请核对域名谨防仿冒。其它 CC Switch 支持的小众/国内客户端同样可在「密钥」页一键导入。',
                'Note: All links point to third-party official sites or repositories. Verify domains before downloading. Other CC Switch-supported clients can also be imported from the Keys page.'
              )}
            </p>

            {/* Optional Network Tools & Disclaimer */}
            <div className='space-y-3 border-t border-[var(--ef-rule)] pt-4'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='ef-eyebrow text-[11px]'>
                  {pick(
                    lang,
                    '// NETWORK_TOOLS · 下载海外客户端辅助工具（调用本站 API 本身无需代理）',
                    '// NETWORK_TOOLS · Optional tools for overseas downloads (site API works direct)'
                  )}
                </div>
              </div>

              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                {DOC_NETWORK_TOOLS.map((tool) => (
                  <div
                    key={tool.id}
                    className='flex flex-col justify-between gap-2.5 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-3.5'
                  >
                    <div className='space-y-1'>
                      <div className='flex flex-wrap items-center justify-between gap-2'>
                        <span className='text-sm font-bold'>{tool.name}</span>
                        <span className='ef-mono bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px]'>
                          {tool.platformTag}
                        </span>
                      </div>
                      <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
                        {pick(lang, tool.descZh, tool.descEn)}
                      </p>
                    </div>
                    <div className='flex justify-end'>
                      <a
                        href={tool.url}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='ef-mono inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
                      >
                        <span>{pick(lang, tool.labelZh, tool.labelEn)}</span>
                        <ExternalLink className='size-3' />
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              <div className='flex flex-wrap items-center justify-between gap-3 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3.5 py-2.5 text-xs'>
                <div className='min-w-0 flex-1 space-y-0.5'>
                  <div className='font-bold'>
                    {pick(
                      lang,
                      '遇到海外客户端或 GitHub 无法下载？',
                      'Having trouble downloading overseas clients or GitHub assets?'
                    )}
                  </div>
                  <p className='text-[11px] text-[var(--ef-ink-2)]'>
                    {pick(
                      lang,
                      '站内不提供任何代理节点服务或第三方机场链接；如遇客户端下载或安装问题，可联系本站咨询。',
                      'This site does not provide proxy nodes or link to third-party node services. Contact us if you encounter client download or installation issues.'
                    )}
                  </p>
                </div>
                <button
                  type='button'
                  onClick={() => setWechatOpen(true)}
                  className='ef-btn-outline inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs font-bold'
                >
                  <span>{pick(lang, '联系站长微信', 'Admin WeChat')}</span>
                </button>
              </div>

              <div className='space-y-1 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3 text-[11px] leading-relaxed text-[var(--ef-ink-2)]'>
                <div className='ef-mono font-bold text-[var(--ef-ink)]'>
                  {pick(lang, '免责声明', 'DISCLAIMER')}
                </div>
                <p>
                  {pick(
                    lang,
                    '1. 本板块所列开源工具及第三方链接仅作非盈利性信息参考，本站与上述任何项目或服务商均无隶属、合作、代理、分销、佣金或返利关系。',
                    '1. All open-source tools and third-party links above are provided strictly for non-commercial informational reference. This site has no affiliation, partnership, agency, referral, or revenue-sharing relationship with them.'
                  )}
                </p>
                <p>
                  {pick(
                    lang,
                    '2. 本站仅提供 AI 模型 API 中转服务，不开发、不托管、不出售、不维护任何代理客户端或网络节点；调用本站 API 本身在国内网络环境下可直接访问。',
                    '2. This site only provides AI API relay services and does not develop, host, sell, or maintain any proxy client or node service. Direct access to this API gateway does not require a proxy.'
                  )}
                </p>
                <p>
                  {pick(
                    lang,
                    '3. 第三方工具与服务的可用性、安全性、稳定性、隐私策略、资费及后续变更均由对应提供方自行负责，与本站无关；在法律法规允许的最大范围内，本站不对因使用第三方工具或服务产生的任何直接、间接或连带损失承担责任。',
                    '3. Availability, security, stability, privacy policies, pricing, and changes of third-party tools or services are solely the responsibility of their providers. To the maximum extent permitted by applicable law, this site is not liable for any direct, indirect, or consequential loss arising from third-party tools or services.'
                  )}
                </p>
                <p>
                  {pick(
                    lang,
                    '4. 请自行核对域名与安装包来源谨防仿冒或恶意程序，并严格遵守所在国家或地区的相关法律法规；若上述任一链接失效或涉及风险，请及时通过工单通知本站移除。',
                    '4. Always verify domains and installer sources to avoid counterfeit software, and comply with all applicable local laws and regulations. Report broken or unsafe links via ticket for removal.'
                  )}
                </p>
              </div>
            </div>
          </section>

          {/* 03 API Reference */}
          <section id='doc-reference' className='ef-panel scroll-mt-20 space-y-4 p-4 sm:p-6'>
            <div className='border-b border-[var(--ef-rule)] pb-3'>
              <div className='ef-eyebrow'>{'// 03 · API_ENDPOINTS'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold'>
                {pick(lang, '通用接口参考', 'API Endpoint Reference')}
              </h2>
            </div>

            {/* Mobile Endpoint Cards */}
            <div className='space-y-2.5 md:hidden'>
              {[
                {
                  method: 'POST',
                  path: '/v1/responses',
                  auth: 'Authorization: Bearer <KEY>',
                  desc: pick(lang, 'OpenAI Responses API（推荐 GPT 系列 / Codex；支持 WS 与 /compact）', 'OpenAI Responses API (GPT / Codex)'),
                },
                {
                  method: 'POST',
                  path: '/v1/chat/completions',
                  auth: 'Authorization: Bearer <KEY>',
                  desc: pick(lang, 'OpenAI 兼容对话补全（支持 SSE 流式与 Tool Use）', 'OpenAI-compatible chat completions'),
                },
                {
                  method: 'POST',
                  path: '/v1/responses/compact',
                  auth: 'Authorization: Bearer <KEY>',
                  desc: pick(lang, 'Responses 上下文压缩（Codex 常用）', 'Responses context compaction (Codex)'),
                },
                {
                  method: 'POST',
                  path: '/v1/messages',
                  auth: 'x-api-key: <KEY>',
                  desc: pick(lang, 'Anthropic 原生消息协议（推荐 Claude Code / ccmax）', 'Native Anthropic Messages API'),
                },
                {
                  method: 'POST',
                  path: '/v1/images/generations',
                  auth: 'Authorization: Bearer <KEY>',
                  desc: pick(lang, '文生图接口（Image 分组）', 'Text-to-image generation'),
                },
                {
                  method: 'POST',
                  path: '/v1/images/edits',
                  auth: 'Authorization: Bearer <KEY>',
                  desc: pick(lang, '图像编辑接口（multipart/form-data）', 'Image editing (multipart)'),
                },
                {
                  method: 'GET',
                  path: '/v1/models',
                  auth: 'Authorization: Bearer <KEY>',
                  desc: pick(lang, '获取当前密钥分组下可用的模型列表', 'List models enabled for the key group'),
                },
              ].map((ep) => (
                <div key={ep.path} className='space-y-1.5 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40 p-3 text-xs'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className={`ef-mono font-extrabold ${ep.method === 'GET' ? 'text-[var(--ef-blue)]' : 'text-[var(--ef-green)]'}`}>
                      {ep.method}
                    </span>
                    <span className='ef-mono break-all font-bold text-[var(--ef-ink)]'>{ep.path}</span>
                  </div>
                  <div className='text-[var(--ef-ink-2)]'>{ep.desc}</div>
                  <div className='ef-mono break-all text-[11px] text-[var(--ef-ink-3)]'>{ep.auth}</div>
                </div>
              ))}
            </div>

            <div className='hidden overflow-x-auto border border-[var(--ef-rule)] md:block'>
              <table className='w-full min-w-[520px] text-left text-xs'>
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
                        {formatDynamicRatios(pick(lang, guide.summaryZh, guide.summaryEn))}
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

                {/* Link to live catalog instead of duplicate table */}
                <div className='flex flex-wrap items-center justify-between gap-2 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3 py-2 text-xs'>
                  <span className='text-[var(--ef-ink-2)]'>
                    {pick(
                      lang,
                      '实时模型 ID、价格倍率与可用率统一在模型广场维护',
                      'Live model IDs, ratios, and uptime live in the Model Catalog'
                    )}
                  </span>
                  <button
                    type='button'
                    onClick={() => onNavigate('/pricing')}
                    className='ef-mono inline-flex items-center gap-1 font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
                  >
                    <span>{pick(lang, '前往模型广场', 'Open Catalog')}</span>
                    <ExternalLink className='size-3' />
                  </button>
                </div>

                {/* Notes */}
                <ul className='list-disc space-y-1 pl-5 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
                  {(lang === 'zh' ? guide.notesZh : guide.notesEn).map((n, idx) => (
                    <li key={idx}>{formatDynamicRatios(n)}</li>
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

            {/* Mobile Error Code Cards */}
            <div className='space-y-2.5 md:hidden'>
              {DOC_ERROR_CODES.map((ec) => (
                <div key={ec.code} className='space-y-1 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40 p-3 text-xs'>
                  <div className='flex items-center gap-2'>
                    <span className='ef-mono font-extrabold text-[var(--ef-red)]'>{ec.code}</span>
                    <span className='font-bold text-[var(--ef-ink)]'>{pick(lang, ec.zh, ec.en)}</span>
                  </div>
                  <div className='text-[var(--ef-ink-2)]'>{pick(lang, ec.fixZh, ec.fixEn)}</div>
                </div>
              ))}
            </div>

            <div className='hidden overflow-x-auto border border-[var(--ef-rule)] md:block'>
              <table className='w-full min-w-[520px] text-left text-xs'>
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

          {/* 05 FAQ */}
          <section id='doc-faq' className='ef-panel scroll-mt-20 space-y-4 p-6'>
            <div className='border-b border-[var(--ef-rule)] pb-3'>
              <div className='ef-eyebrow'>{'// 05 · FREQUENTLY_ASKED_QUESTIONS'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold'>
                {pick(lang, '新手常见问答（FAQ）', 'Frequently Asked Questions')}
              </h2>
            </div>

            <div className='space-y-2'>
              {DOC_FAQS.map((item) => {
                const isOpen = Boolean(openFaqs[item.id])
                return (
                  <div
                    key={item.id}
                    className={`border bg-[var(--ef-panel-muted)] transition-colors duration-200 ${
                      isOpen ? 'border-[var(--ef-signal)]/50' : 'border-[var(--ef-rule)]'
                    }`}
                  >
                    <button
                      type='button'
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenFaqs((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      className='flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-xs font-bold text-[var(--ef-ink)] transition-colors duration-150 hover:text-[var(--ef-signal)]'
                    >
                      <span className='flex min-w-0 flex-wrap items-center gap-2'>
                        <span className='ef-mono shrink-0 bg-[var(--ef-chip)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-ink-2)]'>
                          {pick(lang, item.categoryZh, item.categoryEn)}
                        </span>
                        <span>{pick(lang, item.qZh, item.qEn)}</span>
                      </span>
                      <span
                        className={`ef-mono inline-block shrink-0 text-sm leading-none transition-transform duration-200 ease-out motion-reduce:transition-none ${
                          isOpen ? 'rotate-45 text-[var(--ef-signal)]' : 'opacity-60'
                        }`}
                      >
                        {'+'}
                      </span>
                    </button>
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className='overflow-hidden'>
                        <div className='border-t border-[var(--ef-rule)] px-4 py-3 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
                          {renderFaqAnswer(formatDynamicRatios(pick(lang, item.aZh, item.aEn)))}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
        </div>
      )}
      <ContactAdminQrModal
        open={wechatOpen}
        lang={lang}
        onClose={() => setWechatOpen(false)}
      />
    </div>
  )
}
