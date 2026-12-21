import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { Markdown } from '@/components/ui/markdown'

import { fetchNotice } from './api'
import brandLogo from './brand-logo.png'
import { pick, type Lang } from './i18n'

interface NoticeModalProps {
  open: boolean
  lang: Lang
  onClose: (dontShowAgain: boolean) => void
}

export function NoticeModal({ open, lang, onClose }: NoticeModalProps) {
  const [dontShow, setDontShow] = useState(false)
  const [serverNotice, setServerNotice] = useState('')

  useEffect(() => {
    if (!open) return
    void fetchNotice().then((text) => setServerNotice(text.trim()))
  }, [open])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div className='fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs'>
      <div className='ef-cut-panel ef-panel ef-assemble max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[var(--ef-rule)] shadow-2xl'>
        <div className='h-1 w-full bg-[var(--ef-signal)]' />

        {/* Header */}
        <div className='flex items-center justify-between border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-6 py-3.5'>
          <div className='flex items-center gap-3'>
            <img src={brandLogo} alt='' className='size-8 shrink-0 object-contain' />
            <div>
              <div className='ef-eyebrow'>{'// SITE_NOTICE · 00'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold tracking-tight'>
                {pick(lang, '进站须知与计费说明', 'Site Notice & Billing Rules')}
              </h2>
            </div>
          </div>
          <button
            type='button'
            aria-label='Close'
            onClick={() => onClose(dontShow)}
            className='flex size-8 items-center justify-center border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
          >
            <X className='size-4' />
          </button>
        </div>

        {/* Body */}
        <div className='space-y-4 p-6 text-sm leading-relaxed'>
          {/* Dynamic admin notice if set */}
          {serverNotice && (
            <div className='border border-[var(--ef-signal)]/40 bg-[var(--ef-signal)]/5 p-4'>
              <div className='ef-eyebrow text-[var(--ef-ink)]'>
                {pick(lang, '// 00 · 站点最新公告', '// 00 · ANNOUNCEMENT')}
              </div>
              <Markdown className='mt-2 text-xs leading-relaxed [&_a]:text-[var(--ef-signal)] [&_p]:text-[var(--ef-ink)]'>
                {serverNotice}
              </Markdown>
            </div>
          )}

          {/* Billing highlight */}
          <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-4'>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>
              {pick(lang, '// 01 · 计费与汇率标准', '// 01 · BILLING_RATES')}
            </div>
            <div className='mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='border-l-2 border-[var(--ef-signal)] bg-[var(--ef-panel)] px-3.5 py-2.5'>
                <div className='text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '海外模型（外模）', 'Overseas Models')}
                </div>
                <div className='ef-mono mt-1 text-base font-extrabold text-[var(--ef-signal)]'>
                  {pick(lang, '1 元 = $1.00 美元额度', '¥1 = $1.00 USD Credit')}
                </div>
              </div>
              <div className='border-l-2 border-[var(--ef-green)] bg-[var(--ef-panel)] px-3.5 py-2.5'>
                <div className='text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '国内模型（国模）', 'Domestic Models')}
                </div>
                <div className='ef-mono mt-1 text-base font-extrabold text-[var(--ef-green)]'>
                  {pick(lang, '1 元 = 1.00 元额度', '¥1 = ¥1.00 CNY Credit')}
                </div>
              </div>
            </div>
          </div>

          {/* Usage Guidelines */}
          <div className='space-y-2 text-xs text-[var(--ef-ink-2)]'>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>
              {pick(lang, '// 02 · 接入与使用须知', '// 02 · USAGE_GUIDELINES')}
            </div>
            <ul className='list-disc space-y-1.5 pl-4'>
              <li>
                {pick(
                  lang,
                  '新注册账号默认赠送 0.50 初始体验额度，可用于直接测试各模型连通性与响应速度。',
                  'New accounts automatically receive 0.50 initial trial credit to test model connectivity and latency.'
                )}
              </li>
              <li>
                {pick(
                  lang,
                  '全站采用标准 Bearer API Key 鉴权，请勿将个人密钥上传至公开仓库或暴露在前端代码中。',
                  'All endpoints use standard Bearer API Key auth. Never expose your keys in public repos or client code.'
                )}
              </li>
              <li>
                {pick(
                  lang,
                  '充值与兑换码额度长期有效，按实际调用 Token / 次数实时扣费，可在「日志」中逐条核对。',
                  'Credits never expire and are metered per request in real time. Check details under Logs.'
                )}
              </li>
              <li>
                {pick(
                  lang,
                  '严禁恶意并发压测、账号倒卖或违规内容调用，违规账号将被自动风控封禁。',
                  'Abusive concurrency, key reselling, or policy-violating traffic will result in suspension.'
                )}
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className='flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-6 py-3.5'>
          <label className='flex cursor-pointer items-center gap-2 text-xs text-[var(--ef-ink-2)] select-none'>
            <input
              type='checkbox'
              checked={dontShow}
              onChange={(e) => setDontShow(e.target.checked)}
              className='size-4 accent-[var(--ef-signal)]'
            />
            <span>{pick(lang, '不再自动显示进站须知', 'Do not show again on startup')}</span>
          </label>

          <button
            type='button'
            onClick={() => onClose(dontShow)}
            className='ef-btn-signal ef-cut-btn px-5 py-2 text-xs uppercase'
          >
            {pick(lang, '已知悉，继续', 'Acknowledge')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
