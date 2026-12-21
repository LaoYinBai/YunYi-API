import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { Markdown } from '@/components/ui/markdown'
import { getPreviewText } from '@/features/dashboard/lib/text'
import { getAnnouncementColorClass } from '@/lib/colors'
import { cn } from '@/lib/utils'

import type { AnnouncementItem } from './api'
import brandLogo from './brand-logo.png'
import { pick, type Lang } from './i18n'

interface AnnouncementsModalProps {
  open: boolean
  lang: Lang
  items: AnnouncementItem[]
  onClose: () => void
}

function itemKey(item: AnnouncementItem, idx: number): string {
  return item.id !== undefined ? `announcement-${item.id}` : `announcement-${idx}`
}

function formatPublishDate(value?: string): string {
  if (!value) return ''
  return value.slice(0, 16).replace('T', ' ')
}

export function AnnouncementsModal(props: AnnouncementsModalProps) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (props.open && !wasOpenRef.current) {
      setExpandedKey(
        props.items.length > 0 ? itemKey(props.items[0], 0) : null
      )
    }
    wasOpenRef.current = props.open
  }, [props.open, props.items])

  if (!props.open || typeof document === 'undefined') return null

  return createPortal(
    <div className='fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs'>
      <div className='ef-cut-panel ef-panel ef-assemble max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[var(--ef-rule)] shadow-2xl'>
        <div className='h-1 w-full bg-[var(--ef-signal)]' />

        {/* Header */}
        <div className='flex items-center justify-between border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-6 py-3.5'>
          <div className='flex items-center gap-3'>
            <img src={brandLogo} alt='' className='size-8 shrink-0 object-contain' />
            <div>
              <div className='ef-eyebrow'>{'// NOTICES'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold tracking-tight'>
                {pick(props.lang, '最近通知', 'Recent Notices')}
              </h2>
            </div>
          </div>
          <button
            type='button'
            aria-label='Close'
            onClick={props.onClose}
            className='flex size-8 items-center justify-center border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
          >
            <X className='size-4' />
          </button>
        </div>

        {/* Body */}
        {props.items.length === 0 ? (
          <div className='p-6 text-sm text-[var(--ef-ink-2)]'>
            {pick(props.lang, '暂无通知', 'No notices yet')}
          </div>
        ) : (
          <div className='space-y-3 p-6'>
            {props.items.map((item, idx) => {
              const key = itemKey(item, idx)
              const expanded = expandedKey === key
              return (
                <div
                  key={key}
                  className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60'
                >
                  <button
                    type='button'
                    onClick={() => setExpandedKey(expanded ? null : key)}
                    className='flex w-full items-start gap-3 px-4 py-3 text-left'
                  >
                    <span
                      className={cn(
                        'mt-1.5 inline-block size-2 shrink-0 rounded-full',
                        getAnnouncementColorClass(item.type)
                      )}
                    />
                    <span className='min-w-0 flex-1'>
                      <span className='block truncate text-sm font-bold text-[var(--ef-ink)]'>
                        {getPreviewText(item.content ?? '', 60)}
                      </span>
                      <span className='mt-0.5 block text-xs text-[var(--ef-ink-2)]'>
                        {formatPublishDate(item.publishDate)}
                      </span>
                    </span>
                  </button>
                  {expanded && (
                    <div className='border-t border-[var(--ef-rule)] px-4 py-3'>
                      <Markdown className='text-xs leading-relaxed [&_a]:text-[var(--ef-signal)] [&_p]:text-[var(--ef-ink)]'>
                        {item.content ?? ''}
                      </Markdown>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Footer */}
        <div className='flex items-center justify-end border-t border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-6 py-3.5'>
          <button
            type='button'
            onClick={props.onClose}
            className='ef-btn-signal ef-cut-btn px-5 py-2 text-xs uppercase'
          >
            {pick(props.lang, '知道了', 'Got it')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
