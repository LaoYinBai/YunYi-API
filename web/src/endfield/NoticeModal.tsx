import { useState } from 'react'

import brandLogo from './brand-logo.png'
import { EndfieldModal } from './EndfieldModal'
import { pick, type Lang } from './i18n'

interface NoticeModalProps {
  open: boolean
  lang: Lang
  onClose: (dontShowAgain: boolean) => void
}

export function NoticeModal({ open, lang, onClose }: NoticeModalProps) {
  const [dontShow, setDontShow] = useState(false)

  return (
    <EndfieldModal
      open={open}
      onClose={() => onClose(dontShow)}
      size='xl'
      layer='base'
      leading={<img src={brandLogo} alt='' className='size-8 shrink-0 object-contain' />}
      eyebrow={'// SITE_NOTICE · 00'}
      title={pick(lang, '进站须知与计费说明', 'Site Notice & Billing Rules')}
      bodyClassName='space-y-4 p-6 text-sm leading-relaxed'
      footer={
        <>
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
        </>
      }
    >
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
    </EndfieldModal>
  )
}
