import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export type EndfieldModalSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export type EndfieldModalLayer = 'base' | 'nested' | 'confirm' | 'alert'

const SIZE_CLASSES: Record<EndfieldModalSize, string> = {
  xs: 'max-w-xs',
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
}

const LAYER_CLASSES: Record<EndfieldModalLayer, string> = {
  base: 'z-[100]',
  nested: 'z-[105]',
  confirm: 'z-[110]',
  alert: 'z-[120]',
}

interface EndfieldModalProps {
  open: boolean
  onClose?: () => void
  size?: EndfieldModalSize
  layer?: EndfieldModalLayer
  accent?: 'signal' | 'danger'
  closeOnBackdrop?: boolean
  closeOnEsc?: boolean
  eyebrow?: ReactNode
  title?: ReactNode
  leading?: ReactNode
  headerExtra?: ReactNode
  footer?: ReactNode
  hideHeader?: boolean
  bodyClassName?: string
  panelClassName?: string
  children: ReactNode
}

export function EndfieldModal({
  open,
  onClose,
  size = 'xl',
  layer = 'base',
  accent = 'signal',
  closeOnBackdrop = false,
  closeOnEsc = true,
  eyebrow,
  title,
  leading,
  headerExtra,
  footer,
  hideHeader = false,
  bodyClassName = '',
  panelClassName = '',
  children,
}: EndfieldModalProps) {
  useEffect(() => {
    if (!open || !closeOnEsc || !onClose) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, closeOnEsc, onClose])

  if (!open || typeof document === 'undefined') return null

  const accentBg = accent === 'danger' ? 'bg-[var(--ef-red)]' : 'bg-[var(--ef-signal)]'
  const borderCls =
    accent === 'danger' ? 'border-[var(--ef-red)]/50' : 'border-[var(--ef-rule)]'
  const overlayBg = layer === 'alert' ? 'bg-black/80' : 'bg-black/75'

  return createPortal(
    <div
      onClick={closeOnBackdrop ? onClose : undefined}
      className={`fixed inset-0 ${LAYER_CLASSES[layer]} flex items-center justify-center ${overlayBg} p-3 sm:p-4 sm:backdrop-blur-xs`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`ef-cut-panel ef-panel ef-assemble flex max-h-[86dvh] w-full ${SIZE_CLASSES[size]} flex-col overflow-hidden border ${borderCls} shadow-2xl ${panelClassName}`}
      >
        <div className={`h-1 w-full shrink-0 ${accentBg}`} />
        {!hideHeader && (
          <div className='flex shrink-0 items-center justify-between gap-2 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-4 py-3 sm:px-6 sm:py-3.5'>
            <div className='flex min-w-0 items-center gap-3'>
              {leading}
              <div className='min-w-0'>
                {eyebrow && (
                  <div
                    className={`ef-eyebrow ${accent === 'danger' ? 'text-[var(--ef-red)]' : ''}`}
                  >
                    {eyebrow}
                  </div>
                )}
                {title && (
                  <h2 className='mt-0.5 truncate text-lg font-extrabold tracking-tight'>
                    {title}
                  </h2>
                )}
              </div>
            </div>
            <div className='flex shrink-0 items-center gap-2'>
              {headerExtra}
              {onClose && (
                <button
                  type='button'
                  aria-label='Close'
                  onClick={onClose}
                  className='flex size-8 items-center justify-center border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                >
                  <X className='size-4' />
                </button>
              )}
            </div>
          </div>
        )}
        <div className={`min-h-0 flex-1 overflow-y-auto ${bodyClassName}`}>{children}</div>
        {footer && (
          <div className='flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-4 py-3 sm:px-6 sm:py-3.5'>
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
