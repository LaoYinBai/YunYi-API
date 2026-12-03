import { QrCode, X } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'

import { pick, type Lang } from './i18n'
import wechatQr from './wechat-qr.jpg'

interface ContactAdminQrModalProps {
  open: boolean
  lang: Lang
  onClose: () => void
}

export function ContactAdminQrModal({ open, lang, onClose }: ContactAdminQrModalProps) {
  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      onClick={onClose}
      className='fixed inset-0 z-[105] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs'
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className='ef-cut-panel ef-panel ef-assemble w-full max-w-xs border border-[var(--ef-rule)] shadow-2xl'
      >
        <div className='h-1 w-full bg-[var(--ef-signal)]' />
        <div className='flex items-center justify-between border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-5 py-3'>
          <span className='ef-eyebrow text-[var(--ef-ink)]'>{'// CONTACT_ADMIN'}</span>
          <button
            type='button'
            aria-label='Close'
            onClick={onClose}
            className='flex size-7 items-center justify-center border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
          >
            <X className='size-3.5' />
          </button>
        </div>
        <div className='flex flex-col items-center p-6 text-center'>
          <div className='border border-[var(--ef-rule)] bg-white p-2.5'>
            <img
              src={wechatQr}
              alt={pick(lang, '扫码添加站长微信', 'WeChat QR')}
              className='size-56 object-contain'
            />
          </div>
          <div className='mt-4 text-sm font-extrabold'>
            {pick(lang, '扫码添加站长微信', 'Scan to Add Admin on WeChat')}
          </div>
          <div className='mt-2 w-full border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3 py-2 text-xs'>
            <div className='font-bold text-[var(--ef-ink)]'>
              {pick(
                lang,
                '新人福利：加站长微信领 2 云币兑换码',
                'Welcome Credit: Add admin for a 2-credit voucher'
              )}
            </div>
            <div className='ef-mono mt-1 text-[11px] text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '好友验证备注：云驿+用户名',
                'Friend request note: YunYi + username'
              )}
            </div>
          </div>
          <div className='mt-2 text-[11px] text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              '额度充值、渠道合作与售后技术支持',
              'Top-up, onboarding & technical support'
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

export function ContactAdminCard({ lang }: { lang: Lang }) {
  const [zoomOpen, setZoomOpen] = useState(false)

  return (
    <>
      <div className='ef-panel ef-corner-box flex flex-wrap items-center justify-between gap-4 p-4 sm:flex-nowrap'>
        <div className='flex items-center gap-4'>
          <button
            type='button'
            onClick={() => setZoomOpen(true)}
            title={pick(lang, '点击放大二维码', 'Click to enlarge QR code')}
            className='shrink-0 border border-[var(--ef-rule)] bg-white p-1.5 transition-transform hover:scale-[1.03]'
          >
            <img
              src={wechatQr}
              alt={pick(lang, '扫码添加站长微信', 'Scan QR code to add admin on WeChat')}
              className='size-20 object-contain sm:size-24'
            />
          </button>
          <div className='min-w-0 space-y-1.5'>
            <div className='flex items-center gap-2'>
              <span className='inline-block size-1.5 bg-[var(--ef-signal)]' />
              <span className='ef-eyebrow text-[var(--ef-ink)]'>
                {'// CONTACT_ADMIN · 微信支持'}
              </span>
            </div>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='text-base font-extrabold tracking-tight'>
                {pick(lang, '扫码添加站长微信', 'Scan to Add Admin on WeChat')}
              </span>
              <span className='ef-mono bg-[var(--ef-signal)] px-2 py-0.5 text-[11px] font-bold text-[var(--ef-on-signal)]'>
                {pick(lang, '新人福利：加站长微信领 2 云币兑换码', '2-Credit Welcome Voucher')}
              </span>
            </div>
            <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '好友验证备注请填写「云驿+用户名」（一微信号限领一份）；同时支持额度充值、定制渠道对接与售后技术支持。',
                'Include "YunYi + username" in your friend request note. Supports welcome vouchers, quota top-ups, and technical support.'
              )}
            </p>
          </div>
        </div>
        <button
          type='button'
          onClick={() => setZoomOpen(true)}
          className='ef-btn-outline inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 text-xs'
        >
          <QrCode className='size-3.5' />
          <span>{pick(lang, '放大二维码', 'Zoom QR')}</span>
        </button>
      </div>

      <ContactAdminQrModal
        open={zoomOpen}
        lang={lang}
        onClose={() => setZoomOpen(false)}
      />
    </>
  )
}
