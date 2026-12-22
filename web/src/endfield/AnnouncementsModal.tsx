import { useEffect, useRef, useState } from 'react'

import { Markdown } from '@/components/ui/markdown'
import { getPreviewText } from '@/features/dashboard/lib/text'
import { getAnnouncementColorClass } from '@/lib/colors'
import { cn } from '@/lib/utils'

import type { AnnouncementItem } from './api'
import brandLogo from './brand-logo.png'
import { EndfieldModal } from './EndfieldModal'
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

  return (
    <EndfieldModal
      open={props.open}
      onClose={props.onClose}
      size='xl'
      layer='base'
      leading={<img src={brandLogo} alt='' className='size-8 shrink-0 object-contain' />}
      eyebrow={'// NOTICES'}
      title={pick(props.lang, '最近通知', 'Recent Notices')}
      footer={
        <>
          <span />
          <button
            type='button'
            onClick={props.onClose}
            className='ef-btn-signal ef-cut-btn px-5 py-2 text-xs uppercase'
          >
            {pick(props.lang, '知道了', 'Got it')}
          </button>
        </>
      }
    >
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
    </EndfieldModal>
  )
}
