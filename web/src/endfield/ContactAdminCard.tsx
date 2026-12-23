import { Check, Copy, Mail, QrCode, ShieldAlert } from 'lucide-react'
import { useState } from 'react'

import { EndfieldModal } from './EndfieldModal'
import { pick, type Lang } from './i18n'

// Admin WeChat QR served by the backend at runtime (/wechat-qr.jpg). The
// backend reads the override file from disk on every request, so swapping the
// QR later needs no frontend rebuild — see router/wechat-qr.go.
const WECHAT_QR_URL = '/wechat-qr.jpg'

export function BannedAccountModal({
  open,
  lang,
  contactEmail,
  onClose,
}: {
  open: boolean
  lang: Lang
  contactEmail?: string
  onClose: () => void
}) {
  const [copiedEmail, setCopiedEmail] = useState(false)
  if (!open || typeof document === 'undefined') return null
  const email = contactEmail?.trim() || ''

  const copyEmail = () => {
    if (!email) return
    void navigator.clipboard?.writeText(email)
    setCopiedEmail(true)
    window.setTimeout(() => setCopiedEmail(false), 1600)
  }

  return (
    <EndfieldModal
      open={open}
      onClose={onClose}
      size='sm'
      layer='alert'
      accent='danger'
      closeOnBackdrop
      eyebrow={
        <span className='inline-flex items-center gap-1.5'>
          <ShieldAlert className='size-3.5' />
          {'// ACCOUNT_BANNED'}
        </span>
      }
      bodyClassName='flex flex-col items-center p-6 text-center'
    >
          <h3 className='text-base font-extrabold'>
            {pick(lang, '你的账号已被封禁', 'Your Account Has Been Banned')}
          </h3>
          <p className='mt-2 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              '当前账号已被禁用。如有异议，请扫码添加站长微信，或发送邮件联系我们申诉处理。',
              'This account is currently disabled. If you believe this is a mistake, scan the WeChat QR code or email us to appeal.'
            )}
          </p>

          <div className='mt-4 border border-[var(--ef-rule)] bg-white p-2.5'>
            <img
              src={WECHAT_QR_URL}
              alt={pick(lang, '扫码添加站长微信', 'WeChat QR')}
              className='size-48 object-contain'
            />
          </div>

          {email && (
            <div className='mt-4 flex w-full items-center justify-between gap-2 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3 py-2 text-xs'>
              <a
                href={`mailto:${email}`}
                className='ef-mono inline-flex min-w-0 items-center gap-1.5 truncate font-bold text-[var(--ef-ink)] hover:text-[var(--ef-signal)]'
              >
                <Mail className='size-3.5 shrink-0 text-[var(--ef-signal)]' />
                <span className='truncate'>{email}</span>
              </a>
              <button
                type='button'
                onClick={copyEmail}
                className='ef-mono inline-flex shrink-0 items-center gap-1 border border-[var(--ef-rule)] bg-[var(--ef-panel)] px-2 py-1 text-[11px] hover:border-[var(--ef-signal)]'
              >
                {copiedEmail ? (
                  <Check className='size-3 text-[var(--ef-green)]' />
                ) : (
                  <Copy className='size-3' />
                )}
                <span>{copiedEmail ? pick(lang, '已复制', 'COPIED') : pick(lang, '复制', 'COPY')}</span>
              </button>
            </div>
          )}

          <p className='ef-mono mt-2.5 text-[11px] text-[var(--ef-ink-2)]'>
            {pick(lang, '联系备注：云驿申诉 + 注册邮箱', 'Note: YunYi Appeal + Account Email')}
          </p>

          <button
            type='button'
            onClick={onClose}
            className='ef-btn-outline mt-5 w-full py-2 text-xs'
          >
            {pick(lang, '我知道了', 'Close')}
          </button>
    </EndfieldModal>
  )
}

interface ContactAdminQrModalProps {
  open: boolean
  lang: Lang
  onClose: () => void
}

export function ContactAdminQrModal({ open, lang, onClose }: ContactAdminQrModalProps) {
  return (
    <EndfieldModal
      open={open}
      onClose={onClose}
      size='xs'
      layer='nested'
      closeOnBackdrop
      eyebrow={<span className='text-[var(--ef-ink)]'>{'// CONTACT_ADMIN'}</span>}
      bodyClassName='flex flex-col items-center p-6 text-center'
    >
          <div className='border border-[var(--ef-rule)] bg-white p-2.5'>
            <img
              src={WECHAT_QR_URL}
              alt={pick(lang, '扫码添加站长微信', 'WeChat QR')}
              className='size-56 object-contain'
            />
          </div>
          <div className='mt-4 text-sm font-extrabold'>
            {pick(
              lang,
              '添加站长微信进 YUNYI API 售后服务群',
              'Add Admin on WeChat to Join YUNYI API Support Group'
            )}
          </div>
          <div className='mt-2 w-full border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3 py-2 text-xs'>
            <div className='font-bold text-[var(--ef-ink)]'>
              {pick(
                lang,
                '进群交流、额度充值、渠道对接与售后支持',
                'Support group, top-up, channel onboarding & help'
              )}
            </div>
            <div className='ef-mono mt-1 text-[11px] text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '好友验证备注：云驿+用户名（或「进群」）',
                'Friend request note: YunYi + username (or "Join Group")'
              )}
            </div>
          </div>
    </EndfieldModal>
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
              src={WECHAT_QR_URL}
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
                {pick(
                  lang,
                  '添加站长微信进 YUNYI API 售后服务群',
                  'Add Admin on WeChat to Join YUNYI API Support Group'
                )}
              </span>
            </div>
            <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '好友验证备注请填写「云驿+用户名」或「进群」，支持拉群交流、额度充值、定制渠道对接与售后技术支持。',
                'Include "YunYi + username" or "Join Group" in your friend request note for group access, quota top-ups, channel onboarding, and technical support.'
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
