import { AlertTriangle } from 'lucide-react'
import type { ReactNode } from 'react'

import { EndfieldModal } from './EndfieldModal'
import { pick, type Lang } from './i18n'

interface ConfirmModalProps {
  open: boolean
  title: string
  message: string
  lang: Lang
  danger?: boolean
  busy?: boolean
  confirmDisabled?: boolean
  children?: ReactNode
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  open,
  title,
  message,
  lang,
  danger = true,
  busy = false,
  confirmDisabled = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <EndfieldModal
      open={open}
      onClose={busy ? undefined : onCancel}
      size='md'
      layer='confirm'
      accent={danger ? 'danger' : 'signal'}
      hideHeader
      bodyClassName='p-6'
    >
      <div className='flex items-start gap-3'>
        <AlertTriangle
          className='mt-0.5 size-5 shrink-0'
          style={{ color: danger ? 'var(--ef-red)' : 'var(--ef-signal)' }}
        />
        <div className='min-w-0 flex-1'>
          <div className='ef-eyebrow'>{'// CONFIRM_ACTION'}</div>
          <h3 className='mt-1 text-base font-extrabold'>{title}</h3>
          <p className='mt-2 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
            {message}
          </p>
          {children}
        </div>
      </div>

      <div className='mt-6 flex justify-end gap-2'>
        <button
          type='button'
          disabled={busy}
          onClick={onCancel}
          className='ef-btn-outline px-4 py-2 text-xs disabled:opacity-50'
        >
          {pick(lang, '取消', 'Cancel')}
        </button>
        <button
          type='button'
          disabled={busy || confirmDisabled}
          onClick={onConfirm}
          className={`ef-cut-btn px-5 py-2 text-xs font-bold uppercase disabled:cursor-not-allowed disabled:opacity-50 ${
            danger
              ? 'bg-[var(--ef-red)] text-white hover:brightness-95'
              : 'ef-btn-signal'
          }`}
        >
          {busy ? pick(lang, '处理中...', 'Working...') : pick(lang, '确认执行', 'Confirm')}
        </button>
      </div>
    </EndfieldModal>
  )
}
