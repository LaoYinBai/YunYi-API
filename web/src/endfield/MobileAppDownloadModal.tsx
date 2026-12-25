import { Download, ExternalLink, Smartphone } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

import { EndfieldModal } from './EndfieldModal'
import { pick, type Lang } from './i18n'

interface MobileAppDownloadModalProps {
  open: boolean
  lang: Lang
  downloadUrl?: string
  onClose: () => void
}

export function MobileAppDownloadModal({
  open,
  lang,
  downloadUrl,
  onClose,
}: MobileAppDownloadModalProps) {
  const cleanUrl = (downloadUrl || '').trim()

  return (
    <EndfieldModal
      open={open}
      onClose={onClose}
      size='md'
      closeOnBackdrop
      eyebrow='// MOBILE_CLIENT'
      title={pick(lang, '下载云驿手机端', 'Download YunYi Mobile App')}
      leading={
        <div className='flex size-8 shrink-0 items-center justify-center border border-[var(--ef-signal)]/40 bg-[var(--ef-signal)]/15 text-[var(--ef-signal)]'>
          <Smartphone className='size-4' />
        </div>
      }
    >
      <div className='space-y-4 p-5 sm:p-6'>
        <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
          {pick(
            lang,
            '专为移动端优化的云驿 API 客户端，支持随时查看余额与账单日志、管理密钥、在手机上直接调用全站模型与生图。',
            'Dedicated YunYi API mobile client for managing keys, checking usage logs, and chatting with all models on the go.'
          )}
        </p>

        {cleanUrl ? (
          <div className='space-y-4'>
            <div className='flex flex-col items-center gap-3 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/50 p-4'>
              <div className='bg-white p-2.5'>
                <QRCodeSVG value={cleanUrl} size={148} level='M' />
              </div>
              <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                {pick(lang, '手机扫码直接下载安装包', 'Scan QR code on your phone to download')}
              </span>
            </div>

            <a
              href={cleanUrl}
              target='_blank'
              rel='noopener noreferrer'
              className='ef-btn-signal ef-cut-btn ef-mono flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-2.5 text-xs uppercase'
            >
              <Download className='size-4' />
              <span>{pick(lang, '立即下载安装包', 'Download Now')}</span>
              <ExternalLink className='size-3.5' />
            </a>
          </div>
        ) : (
          <div className='space-y-3 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40 p-4'>
            <div className='ef-mono text-xs font-bold text-[var(--ef-signal)]'>
              {pick(lang, '安装包即将上线', 'INSTALLER COMING SOON')}
            </div>
            <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '云驿手机端 WebView 客户端正在封装验收中，发布后将直接在此开放下载。当前可先在手机浏览器点击「添加到主屏幕」获得近原生体验。',
                'The dedicated mobile WebView client is currently being finalized. For now, use "Add to Home Screen" in your mobile browser for an app-like experience.'
              )}
            </p>
          </div>
        )}
      </div>
    </EndfieldModal>
  )
}
