import { Check, Copy, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { TokenItem } from '../api'
import { EndfieldModal } from '../EndfieldModal'
import { pick, type Lang } from '../i18n'

interface TokenIssuedModalProps {
  issued: { token: TokenItem; fullKey: string } | null
  baseUrl: string
  lang: Lang
  onClose: () => void
  onImportCCSwitch: (token: TokenItem) => void
}

export function TokenIssuedModal({
  issued,
  baseUrl,
  lang,
  onClose,
  onImportCCSwitch,
}: TokenIssuedModalProps) {
  const [copiedField, setCopiedField] = useState<'url' | 'key' | null>(null)

  useEffect(() => {
    setCopiedField(null)
  }, [issued?.token.id])

  const handleCopy = (field: 'url' | 'key', value: string) => {
    if (!value) return
    void navigator.clipboard?.writeText(value)
    setCopiedField(field)
    window.setTimeout(() => setCopiedField(null), 1600)
  }

  return (
    <EndfieldModal
      open={Boolean(issued)}
      onClose={onClose}
      size='lg'
      layer='base'
      eyebrow={'// TOKEN_ISSUED · 00'}
      title={pick(lang, '密钥签发成功', 'API Key Issued')}
      bodyClassName='space-y-4 p-6 text-xs'
      footer={
        <>
          <span />
          <div className='flex flex-wrap items-center justify-end gap-2'>
            <button
              type='button'
              onClick={() => issued && onImportCCSwitch(issued.token)}
              className='ef-btn-outline ef-cut-sm inline-flex h-9 items-center gap-1.5 px-4 text-xs font-bold'
            >
              <Zap className='size-3.5' />
              <span>{pick(lang, '一键导入 CC Switch', 'Import to CC Switch')}</span>
            </button>
            <button
              type='button'
              onClick={onClose}
              className='ef-btn-signal ef-cut-btn inline-flex h-9 items-center gap-1.5 px-5 text-xs font-bold uppercase'
            >
              <Check className='size-3.5' />
              <span>{pick(lang, '我已导入', 'I Have Imported')}</span>
            </button>
          </div>
        </>
      }
    >
      {issued && (
        <>
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
            <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/50 px-3.5 py-2.5'>
              <div className='ef-eyebrow text-[10px]'>{pick(lang, '名称', 'NAME')}</div>
              <div className='mt-1 truncate text-sm font-bold'>{issued.token.name}</div>
            </div>
            <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/50 px-3.5 py-2.5'>
              <div className='ef-eyebrow text-[10px]'>{pick(lang, '分组', 'GROUP')}</div>
              <div className='ef-mono mt-1 text-sm font-bold'>
                {issued.token.group || 'default'}
              </div>
            </div>
          </div>

          <div>
            <div className='ef-eyebrow mb-1'>
              {pick(lang, '请求地址 (BASE URL)', 'REQUEST URL')}
            </div>
            <div className='flex items-center gap-2'>
              <input readOnly className='ef-input ef-mono min-w-0 flex-1' value={baseUrl} />
              <button
                type='button'
                onClick={() => handleCopy('url', baseUrl)}
                className='ef-btn-outline inline-flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-xs'
              >
                {copiedField === 'url' ? (
                  <Check className='size-3.5 text-[var(--ef-green)]' />
                ) : (
                  <Copy className='size-3.5' />
                )}
                <span>
                  {copiedField === 'url' ? pick(lang, '已复制', 'Copied') : pick(lang, '复制', 'Copy')}
                </span>
              </button>
            </div>
          </div>

          <div>
            <div className='ef-eyebrow mb-1'>{pick(lang, 'API 密钥', 'API KEY')}</div>
            <div className='flex items-center gap-2'>
              <input
                readOnly
                className='ef-input ef-mono min-w-0 flex-1'
                value={issued.fullKey}
              />
              <button
                type='button'
                onClick={() => handleCopy('key', issued.fullKey)}
                className='ef-btn-outline inline-flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-xs'
              >
                {copiedField === 'key' ? (
                  <Check className='size-3.5 text-[var(--ef-green)]' />
                ) : (
                  <Copy className='size-3.5' />
                )}
                <span>
                  {copiedField === 'key' ? pick(lang, '已复制', 'Copied') : pick(lang, '复制', 'Copy')}
                </span>
              </button>
            </div>
          </div>
        </>
      )}
    </EndfieldModal>
  )
}
