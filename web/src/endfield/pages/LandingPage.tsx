import { ArrowRight, Check, Copy, FileText, Smartphone, Terminal } from 'lucide-react'
import { useState } from 'react'

import type { SystemStatus, UserInfo } from '../api'
import brandLogo from '../brand-logo.png'
import { pick, tr, type Lang } from '../i18n'

interface LandingPageProps {
  status: SystemStatus
  user: UserInfo | null
  lang: Lang
  onNavigate: (path: string) => void
  onOpenNotice: () => void
  showMobileAppDownload?: boolean
  onOpenMobileDownload?: () => void
}

const SNIPPETS = {
  openai: {
    label: 'OPENAI // CHAT',
    endpoint: 'POST /v1/chat/completions',
    code: `curl -X POST "{{ORIGIN}}/v1/chat/completions" \\
  -H "Authorization: Bearer sk-your-key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o",
    "messages": [{"role": "user", "content": "ping"}]
  }'`,
    response: `{
  "id": "chatcmpl-ef01",
  "model": "gpt-4o",
  "choices": [{ "message": { "role": "assistant", "content": "ONLINE // ACK" } }],
  "usage": { "prompt_tokens": 9, "completion_tokens": 4 }
}`,
  },
  claude: {
    label: 'ANTHROPIC // MESSAGES',
    endpoint: 'POST /v1/messages',
    code: `curl -X POST "{{ORIGIN}}/v1/messages" \\
  -H "x-api-key: sk-your-key" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "claude-3-7-sonnet-20250219",
    "max_tokens": 256,
    "messages": [{"role": "user", "content": "status?"}]
  }'`,
    response: `{
  "id": "msg_ef02",
  "type": "message",
  "role": "assistant",
  "content": [{ "type": "text", "text": "PROTOCOL_READY" }]
}`,
  },
  gemini: {
    label: 'GEMINI // GENERATE',
    endpoint: 'POST /v1beta/models/:generateContent',
    code: `curl -X POST "{{ORIGIN}}/v1beta/models/gemini-2.5-pro:generateContent" \\
  -H "x-goog-api-key: sk-your-key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "contents": [{"parts": [{"text": "hello"}]}]
  }'`,
    response: `{
  "candidates": [{
    "content": { "parts": [{ "text": "SIGNAL_LOCKED" }] },
    "finishReason": "STOP"
  }]
}`,
  },
} as const

type ProtoKey = keyof typeof SNIPPETS

export function LandingPage({
  status,
  user,
  lang,
  onNavigate,
  onOpenNotice,
  showMobileAppDownload,
  onOpenMobileDownload,
}: LandingPageProps) {
  const [proto, setProto] = useState<ProtoKey>('openai')
  const [copied, setCopied] = useState(false)
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : status.server_address || 'http://localhost:3000'
  const current = SNIPPETS[proto]
  const renderedCode = current.code.replace('{{ORIGIN}}', origin)
  const systemName =
    status.system_name && status.system_name !== 'New API'
      ? status.system_name
      : '云驿 · YUNYI API'

  const handleCopy = () => {
    void navigator.clipboard?.writeText(renderedCode)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className='relative z-10 min-h-[calc(100vh-52px)] overflow-hidden'>
      {/* Ghost giant watermark */}
      <div
        aria-hidden
        className='ef-mono pointer-events-none absolute -top-6 right-6 select-none text-[clamp(4.5rem,11vw,9.5rem)] leading-none font-black tracking-tighter text-transparent opacity-[0.06]'
        style={{ WebkitTextStroke: '1.5px var(--ef-ink)' }}
      >
        YUNYI//01
      </div>

      <div className='mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20'>
        <div className='grid grid-cols-1 items-start gap-10 lg:grid-cols-12'>
          {/* Left Mission Column */}
          <div className='lg:col-span-6'>
            <div className='ef-cut-sm mb-6 inline-flex items-center gap-2.5 border border-[var(--ef-rule)] bg-[var(--ef-panel)] px-3.5 py-1.5'>
              <img src={brandLogo} alt='' className='size-5 shrink-0 object-contain' />
              <span className='ef-eyebrow text-[var(--ef-ink)]'>
                {`// ${systemName.toUpperCase()} · GATEWAY_ONLINE`}
              </span>
            </div>

            <h1 className='text-[clamp(2.2rem,4.4vw,3.8rem)] leading-[1.06] font-extrabold tracking-tight'>
              {tr(lang, 'landingHero1')}
              <br />
              {tr(lang, 'landingHero2')}
            </h1>

            <div className='mt-3 h-1.5 w-24 bg-[var(--ef-signal)]' />

            <p className='mt-6 max-w-xl text-base leading-relaxed text-[var(--ef-ink-2)]'>
              {tr(lang, 'landingSub')}
            </p>

            {/* Action Bar */}
            <div className='mt-7 grid grid-cols-2 gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:items-center sm:gap-3'>
              {user ? (
                <button
                  type='button'
                  onClick={() => onNavigate('/dashboard')}
                  className='ef-btn-signal ef-cut-btn col-span-2 inline-flex h-11 items-center justify-center gap-2 px-6 text-sm tracking-wide uppercase sm:col-span-1'
                >
                  <span>{tr(lang, 'enterConsole')}</span>
                  <ArrowRight className='size-4' />
                </button>
              ) : (
                <>
                  <button
                    type='button'
                    onClick={() => onNavigate('/sign-up')}
                    className='ef-btn-signal ef-cut-btn col-span-2 inline-flex h-11 items-center justify-center gap-2 px-6 text-sm tracking-wide uppercase sm:col-span-1'
                  >
                    <span>{tr(lang, 'registerGetKey')}</span>
                    <ArrowRight className='size-4' />
                  </button>
                  <button
                    type='button'
                    onClick={() => onNavigate('/sign-in')}
                    className='ef-btn-ink ef-cut-btn inline-flex h-11 items-center justify-center px-4 text-sm sm:px-5'
                  >
                    {tr(lang, 'accountLogin')}
                  </button>
                </>
              )}
              <button
                type='button'
                onClick={() => onNavigate('/pricing')}
                className='ef-btn-outline ef-cut-btn inline-flex h-11 items-center justify-center px-4 text-sm sm:px-5'
              >
                {tr(lang, 'modelPricing')}
              </button>
              <button
                type='button'
                onClick={onOpenNotice}
                className='ef-btn-outline ef-cut-btn inline-flex h-11 items-center justify-center gap-1.5 px-4 text-sm'
              >
                <FileText className='size-4 text-[var(--ef-signal)]' />
                <span>{pick(lang, '进站须知', 'Notice')}</span>
              </button>
              {showMobileAppDownload && onOpenMobileDownload && (
                <button
                  type='button'
                  onClick={onOpenMobileDownload}
                  className='ef-btn-outline ef-cut-btn inline-flex h-11 items-center justify-center gap-1.5 border-[var(--ef-signal)]/50 px-4 text-sm text-[var(--ef-signal)]'
                >
                  <Smartphone className='size-4' />
                  <span>{pick(lang, '下载手机端', 'Mobile App')}</span>
                </button>
              )}
            </div>

            {/* Real Telemetry Strip */}
            <div className='mt-10 grid grid-cols-1 border border-[var(--ef-rule)] bg-[var(--ef-panel)] sm:mt-12 sm:grid-cols-3'>
              <div className='border-b border-[var(--ef-rule)] p-3.5 sm:border-r sm:border-b-0 sm:p-4'>
                <div className='ef-eyebrow'>OVERSEAS</div>
                <div className='ef-mono mt-1.5 text-lg font-bold text-[var(--ef-signal)]'>
                  {pick(lang, '¥1 = $1', '¥1 = $1')}
                </div>
                <div className='mt-0.5 text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '外模 1 元等值 1 美元', 'Overseas 1:1 USD')}
                </div>
              </div>
              <div className='border-b border-[var(--ef-rule)] p-3.5 sm:border-r sm:border-b-0 sm:p-4'>
                <div className='ef-eyebrow'>DOMESTIC</div>
                <div className='ef-mono mt-1.5 text-lg font-bold text-[var(--ef-green)]'>
                  {pick(lang, '¥1 = ¥1', '¥1 = ¥1')}
                </div>
                <div className='mt-0.5 text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '国模 1 元等值 1 元', 'Domestic 1:1 CNY')}
                </div>
              </div>
              <div className='p-3.5 sm:p-4'>
                <div className='ef-eyebrow'>ENDPOINT</div>
                <div className='ef-mono mt-1.5 truncate text-sm font-bold' title={origin}>
                  {origin.replace(/^https?:\/\//, '')}
                </div>
                <div className='mt-0.5 text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '当前接入节点', 'Active Gateway Node')}
                </div>
              </div>
            </div>
          </div>

          {/* Right Terminal Column (constant dark graphite hardware block) */}
          <div className='lg:col-span-6'>
            <div className='ef-cut-panel border border-[#2f323a] bg-[#161616] text-[#ededed] shadow-lg'>
              {/* Terminal Header */}
              <div className='flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3'>
                <div className='flex items-center gap-2'>
                  <Terminal className='size-4 text-[#fffa00]' />
                  <span className='ef-mono text-xs font-bold tracking-wider uppercase'>
                    {current.endpoint}
                  </span>
                </div>
                <div className='flex items-center gap-2'>
                  <span className='ef-mono bg-[#00ffa2]/15 px-2 py-0.5 text-[11px] font-bold text-[#00ffa2]'>
                    200 OK
                  </span>
                  <button
                    type='button'
                    onClick={handleCopy}
                    className='ef-mono inline-flex items-center gap-1 border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-[#ededed] hover:bg-white/10'
                  >
                    {copied ? <Check className='size-3 text-[#fffa00]' /> : <Copy className='size-3' />}
                    <span>{copied ? 'COPIED' : 'COPY'}</span>
                  </button>
                </div>
              </div>

              {/* Protocol Tabs */}
              <div className='grid grid-cols-3 border-b border-white/10 bg-[#1c1d21] sm:flex'>
                {(Object.keys(SNIPPETS) as ProtoKey[]).map((key) => {
                  const active = proto === key
                  const shortLabel = SNIPPETS[key].label.split(' // ')[0]
                  return (
                    <button
                      key={key}
                      type='button'
                      onClick={() => setProto(key)}
                      className={`ef-mono whitespace-nowrap px-2 py-2.5 text-center text-xs font-bold tracking-wider transition-colors sm:px-4 ${
                        active
                          ? 'bg-[#fffa00] text-[#161616]'
                          : 'text-[#a3a3a3] hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className='sm:hidden'>{shortLabel}</span>
                      <span className='hidden sm:inline'>{SNIPPETS[key].label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Code & Response */}
              <div className='space-y-3 p-3 sm:space-y-4 sm:p-4'>
                <div>
                  <div className='ef-mono mb-1.5 text-[10px] tracking-widest text-[#737373] uppercase'>
                    {'// REQUEST_PAYLOAD'}
                  </div>
                  <pre className='ef-mono overflow-x-auto border border-white/10 bg-[#0e0f12] p-3.5 text-xs leading-relaxed text-[#e5e5e5]'>
                    {renderedCode}
                  </pre>
                </div>

                <div>
                  <div className='ef-mono mb-1.5 text-[10px] tracking-widest text-[#737373] uppercase'>
                    {'// RESPONSE_STREAM'}
                  </div>
                  <pre className='ef-mono overflow-x-auto border border-white/10 bg-[#0e0f12] p-3.5 text-xs leading-relaxed text-[#00ffa2]'>
                    {current.response}
                  </pre>
                </div>
              </div>

              {/* Hatch Telemetry Footer */}
              <div className='ef-hatch flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-[11px]'>
                <span className='ef-mono text-[#a3a3a3]'>STREAM // SSE_ENABLED</span>
                <span className='ef-mono text-[#fffa00]'>READY_FOR_DISPATCH</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
