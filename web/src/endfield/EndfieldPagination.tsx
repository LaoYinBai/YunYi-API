import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'

import { pick, tr, type Lang } from './i18n'

export interface EndfieldPaginationProps {
  page: number
  totalPages?: number
  totalItems?: number
  summaryText?: string
  hasNext?: boolean
  loading?: boolean
  hideOnSinglePage?: boolean
  lang: Lang
  onPageChange: (nextPage: number) => void
}

type PageToken = number | 'prev-ellipsis' | 'next-ellipsis'

function buildPageTokens(page: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const tokens: PageToken[] = [1]
  let start = Math.max(2, page - 1)
  let end = Math.min(totalPages - 1, page + 1)

  if (page <= 4) {
    start = 2
    end = 5
  } else if (page >= totalPages - 3) {
    start = totalPages - 4
    end = totalPages - 1
  }

  if (start > 2) {
    tokens.push('prev-ellipsis')
  }
  for (let p = start; p <= end; p++) {
    tokens.push(p)
  }
  if (end < totalPages - 1) {
    tokens.push('next-ellipsis')
  }
  tokens.push(totalPages)
  return tokens
}

export function EndfieldPagination({
  page,
  totalPages,
  totalItems,
  summaryText,
  hasNext = false,
  loading = false,
  hideOnSinglePage = false,
  lang,
  onPageChange,
}: EndfieldPaginationProps) {
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState(String(page))
  const containerRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const knownTotal = typeof totalPages === 'number' && Number.isFinite(totalPages) && totalPages >= 1
  const safeTotalPages = knownTotal ? Math.floor(totalPages) : undefined
  const canPrev = page > 1 && !loading
  const canNext = (safeTotalPages !== undefined ? page < safeTotalPages : hasNext) && !loading

  const tokens = useMemo(
    () => (safeTotalPages !== undefined ? buildPageTokens(page, safeTotalPages) : []),
    [page, safeTotalPages]
  )

  const quickPresets = useMemo(() => {
    if (!safeTotalPages || safeTotalPages <= 100) return []
    const raw = [
      1,
      Math.round(safeTotalPages * 0.25),
      Math.round(safeTotalPages * 0.5),
      Math.round(safeTotalPages * 0.75),
      safeTotalPages,
      Math.max(1, page - 10),
      Math.max(1, page - 1),
      page,
      Math.min(safeTotalPages, page + 1),
      Math.min(safeTotalPages, page + 10),
    ]
    return Array.from(new Set(raw)).sort((a, b) => a - b)
  }, [page, safeTotalPages])

  useEffect(() => {
    if (!open) return
    setInputValue(String(page))
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 0)

    const handleMouseDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, page])

  if (hideOnSinglePage && safeTotalPages !== undefined && safeTotalPages <= 1) {
    return null
  }

  const goToPage = (target: number) => {
    const parsed = Math.floor(target)
    if (!Number.isFinite(parsed)) return
    const clamped =
      safeTotalPages !== undefined ? Math.min(safeTotalPages, Math.max(1, parsed)) : Math.max(1, parsed)
    setOpen(false)
    if (clamped !== page && !loading) {
      onPageChange(clamped)
    }
  }

  const handleJumpSubmit = (event: FormEvent) => {
    event.preventDefault()
    const num = Number(inputValue.trim())
    if (!Number.isFinite(num)) return
    goToPage(num)
  }

  const summary =
    summaryText ??
    (typeof totalItems === 'number'
      ? pick(lang, `共 ${totalItems.toLocaleString('en-US')} 条`, `${totalItems.toLocaleString('en-US')} items`)
      : undefined)

  const renderPopover = () =>
    open ? (
      <div
        role='dialog'
        aria-label={pick(lang, '跳转至指定页', 'Jump to page')}
        className='absolute bottom-full left-1/2 z-40 mb-2 w-64 -translate-x-1/2 border border-[var(--ef-rule)] bg-[var(--ef-panel)] p-3 shadow-xl sm:left-auto sm:right-0 sm:translate-x-0'
      >
        <div className='mb-2 flex items-center justify-between text-xs'>
          <span className='font-semibold text-[var(--ef-ink)]'>
            {pick(lang, '跳转至指定页', 'Jump to page')}
          </span>
          {safeTotalPages !== undefined && (
            <span className='ef-mono text-[var(--ef-ink-2)]'>1 – {safeTotalPages}</span>
          )}
        </div>

        <form noValidate onSubmit={handleJumpSubmit} className='flex items-center gap-1.5'>
          <input
            ref={inputRef}
            type='number'
            inputMode='numeric'
            min={1}
            max={safeTotalPages}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            aria-label={pick(lang, '目标页码', 'Target page number')}
            className='ef-mono h-8 min-w-0 flex-1 border border-[var(--ef-rule)] bg-[var(--ef-paper)] px-2.5 text-xs text-[var(--ef-ink)] outline-none focus:border-[var(--ef-signal)]'
          />
          <button
            type='submit'
            className='h-8 shrink-0 bg-[var(--ef-signal)] px-3 text-xs font-bold text-[var(--ef-on-signal)] hover:opacity-90'
          >
            {pick(lang, '跳转', 'Go')}
          </button>
        </form>

        {safeTotalPages !== undefined && safeTotalPages > 1 && safeTotalPages <= 100 && (
          <div className='mt-2.5 grid max-h-40 grid-cols-5 gap-1 overflow-y-auto border-t border-[var(--ef-rule)] pt-2.5'>
            {Array.from({ length: safeTotalPages }, (_, idx) => idx + 1).map((p) => {
              const active = p === page
              return (
                <button
                  key={p}
                  type='button'
                  onClick={() => goToPage(p)}
                  aria-current={active ? 'page' : undefined}
                  className={`ef-mono h-7 border text-xs transition-colors ${
                    active
                      ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)] font-bold text-[var(--ef-on-signal)]'
                      : 'border-[var(--ef-rule)] bg-[var(--ef-paper)] text-[var(--ef-ink)] hover:border-[var(--ef-ink)]'
                  }`}
                >
                  {p}
                </button>
              )
            })}
          </div>
        )}

        {safeTotalPages !== undefined && safeTotalPages > 100 && (
          <div className='mt-2.5 grid grid-cols-5 gap-1 border-t border-[var(--ef-rule)] pt-2.5'>
            {quickPresets.map((p) => {
              const active = p === page
              return (
                <button
                  key={p}
                  type='button'
                  onClick={() => goToPage(p)}
                  aria-current={active ? 'page' : undefined}
                  className={`ef-mono h-7 border px-1 text-xs transition-colors ${
                    active
                      ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)] font-bold text-[var(--ef-on-signal)]'
                      : 'border-[var(--ef-rule)] bg-[var(--ef-paper)] text-[var(--ef-ink)] hover:border-[var(--ef-ink)]'
                  }`}
                >
                  {p}
                </button>
              )
            })}
          </div>
        )}
      </div>
    ) : null

  return (
    <div
      ref={containerRef}
      className={`flex flex-wrap items-center gap-3 pt-1 ${summary ? 'justify-between' : 'justify-end'}`}
    >
      {summary && <span className='ef-mono text-xs text-[var(--ef-ink-2)]'>{summary}</span>}

      <div className='relative flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end'>
        <button
          type='button'
          disabled={!canPrev}
          onClick={() => goToPage(page - 1)}
          className='ef-btn-outline inline-flex h-8 shrink-0 items-center gap-1 px-2.5 text-xs disabled:opacity-40 sm:px-3'
        >
          <ChevronLeft className='size-3.5' />
          <span>{tr(lang, 'prevPage')}</span>
        </button>

        {/* Mobile clickable page indicator / jump trigger */}
        <button
          type='button'
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup='dialog'
          className='ef-btn-outline ef-mono inline-flex h-8 items-center gap-1 px-2.5 text-xs sm:hidden'
        >
          <span>
            {safeTotalPages !== undefined ? `PAGE ${page} / ${safeTotalPages}` : `PAGE ${page}`}
          </span>
          <ChevronDown className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>

        {/* Desktop numbered pagination strip */}
        {safeTotalPages !== undefined && (
          <div className='hidden items-center gap-1 sm:flex'>
            {tokens.map((token) => {
              if (token === 'prev-ellipsis') {
                return (
                  <button
                    key='prev-ellipsis'
                    type='button'
                    disabled={loading}
                    title={pick(lang, '向前 5 页', 'Back 5 pages')}
                    onClick={() => goToPage(Math.max(1, page - 5))}
                    className='ef-btn-outline ef-mono inline-flex h-8 min-w-8 items-center justify-center px-1.5 text-xs text-[var(--ef-ink-2)] disabled:opacity-40'
                  >
                    …
                  </button>
                )
              }
              if (token === 'next-ellipsis') {
                return (
                  <button
                    key='next-ellipsis'
                    type='button'
                    disabled={loading}
                    title={pick(lang, '向后 5 页', 'Forward 5 pages')}
                    onClick={() => goToPage(Math.min(safeTotalPages, page + 5))}
                    className='ef-btn-outline ef-mono inline-flex h-8 min-w-8 items-center justify-center px-1.5 text-xs text-[var(--ef-ink-2)] disabled:opacity-40'
                  >
                    …
                  </button>
                )
              }
              const active = token === page
              return (
                <button
                  key={token}
                  type='button'
                  disabled={loading}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => goToPage(token)}
                  className={
                    active
                      ? 'ef-mono inline-flex h-8 min-w-8 items-center justify-center border border-[var(--ef-signal)] bg-[var(--ef-signal)] px-2 text-xs font-bold text-[var(--ef-on-signal)]'
                      : 'ef-btn-outline ef-mono inline-flex h-8 min-w-8 items-center justify-center px-2 text-xs disabled:opacity-40'
                  }
                >
                  {token}
                </button>
              )
            })}
          </div>
        )}

        <button
          type='button'
          disabled={!canNext}
          onClick={() => goToPage(page + 1)}
          className='ef-btn-outline inline-flex h-8 shrink-0 items-center gap-1 px-2.5 text-xs disabled:opacity-40 sm:px-3'
        >
          <span>{tr(lang, 'nextPage')}</span>
          <ChevronRight className='size-3.5' />
        </button>

        {/* Desktop clickable jump-to-page trigger */}
        <button
          type='button'
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup='dialog'
          className='ef-btn-outline ef-mono hidden h-8 shrink-0 items-center gap-1 px-2.5 text-xs sm:inline-flex'
        >
          <span>
            {safeTotalPages !== undefined
              ? `${page} / ${safeTotalPages}`
              : pick(lang, `跳页 (${page})`, `Jump (${page})`)}
          </span>
          <ChevronDown className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>

        {renderPopover()}
      </div>
    </div>
  )
}
