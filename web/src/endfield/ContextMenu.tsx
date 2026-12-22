import {
  BookOpen,
  ClipboardCopy,
  ClipboardPaste,
  ExternalLink,
  Key,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  Megaphone,
  Moon,
  RefreshCw,
  Scissors,
  Sparkles,
  Sun,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { pick, type Lang } from './i18n'

interface ContextMenuProps {
  lang: Lang
  dark: boolean
  isLoggedIn: boolean
  onNavigate: (path: string) => void
  onToggleTheme: () => void
  onToggleLang: () => void
  onOpenTicket: () => void
  onOpenNotices: () => void
}

interface MenuState {
  x: number
  y: number
  selectedText: string
  linkHref: string | null
  editableEl: HTMLInputElement | HTMLTextAreaElement | null
}

export function ContextMenu({
  lang,
  dark,
  isLoggedIn,
  onNavigate,
  onToggleTheme,
  onToggleLang,
  onOpenTicket,
  onOpenNotices,
}: ContextMenuProps) {
  const [menu, setMenu] = useState<MenuState | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      // Shift + right-click or touch devices fall through to native menu.
      if (e.shiftKey || window.matchMedia?.('(pointer: coarse)').matches) return
      e.preventDefault()

      const target = e.target as HTMLElement | null
      const editable = target?.closest('input, textarea')
      const editableEl =
        editable instanceof HTMLInputElement || editable instanceof HTMLTextAreaElement
          ? editable
          : null
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null
      const selectedText = (window.getSelection()?.toString() || '').trim()

      const estW = 224
      const estH = 380
      const x = Math.min(e.clientX, Math.max(8, window.innerWidth - estW - 8))
      const y = Math.min(e.clientY, Math.max(8, window.innerHeight - estH - 8))

      setMenu({
        x,
        y,
        selectedText,
        linkHref: anchor?.href || null,
        editableEl,
      })
    }

    const onClose = () => setMenu(null)
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null)
    }

    document.addEventListener('contextmenu', onContextMenu)
    document.addEventListener('mousedown', onMouseDown)
    window.addEventListener('scroll', onClose, { passive: true, capture: true })
    window.addEventListener('resize', onClose)
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('scroll', onClose, { capture: true })
      window.removeEventListener('resize', onClose)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  if (!menu || typeof document === 'undefined') return null

  const closeAndRun = (fn: () => void) => {
    setMenu(null)
    fn()
  }

  const copyText = (text: string) => {
    void navigator.clipboard?.writeText(text)
  }

  const pasteIntoEditable = async (el: HTMLInputElement | HTMLTextAreaElement) => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text) return
      const start = el.selectionStart ?? el.value.length
      const end = el.selectionEnd ?? el.value.length
      el.focus()
      el.setRangeText(text, start, end, 'end')
      el.dispatchEvent(new Event('input', { bubbles: true }))
    } catch {
      // Clipboard read may be blocked without permission.
    }
  }

  const itemCls =
    'flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-xs font-medium text-[var(--ef-ink)] transition-colors hover:bg-[var(--ef-signal)] hover:font-bold hover:text-[var(--ef-on-signal)]'

  return createPortal(
    <div
      ref={menuRef}
      role='menu'
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: menu.x, top: menu.y }}
      className='ef-cut-panel fixed z-[200] w-56 overflow-hidden border border-[var(--ef-rule-strong)] bg-[var(--ef-panel)] shadow-2xl'
    >
      <div className='h-0.5 w-full bg-[var(--ef-signal)]' />
      <div className='py-1'>
        {menu.selectedText && (
          <button
            type='button'
            role='menuitem'
            className={itemCls}
            onClick={() => closeAndRun(() => copyText(menu.selectedText))}
          >
            <ClipboardCopy className='size-3.5 shrink-0' />
            <span>{pick(lang, '复制选中文本', 'Copy Selection')}</span>
          </button>
        )}

        {menu.editableEl && (
          <>
            <button
              type='button'
              role='menuitem'
              className={itemCls}
              onClick={() =>
                closeAndRun(() => {
                  menu.editableEl?.focus()
                  menu.editableEl?.select()
                })
              }
            >
              <Scissors className='size-3.5 shrink-0' />
              <span>{pick(lang, '全选输入框', 'Select All')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              className={itemCls}
              onClick={() =>
                closeAndRun(() => {
                  if (menu.editableEl) void pasteIntoEditable(menu.editableEl)
                })
              }
            >
              <ClipboardPaste className='size-3.5 shrink-0' />
              <span>{pick(lang, '粘贴', 'Paste')}</span>
            </button>
          </>
        )}

        {menu.linkHref && (
          <>
            <button
              type='button'
              role='menuitem'
              className={itemCls}
              onClick={() =>
                closeAndRun(() => window.open(menu.linkHref!, '_blank', 'noopener,noreferrer'))
              }
            >
              <ExternalLink className='size-3.5 shrink-0' />
              <span>{pick(lang, '新标签页打开', 'Open in New Tab')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              className={itemCls}
              onClick={() => closeAndRun(() => copyText(menu.linkHref!))}
            >
              <Link2 className='size-3.5 shrink-0' />
              <span>{pick(lang, '复制链接地址', 'Copy Link')}</span>
            </button>
          </>
        )}

        {(menu.selectedText || menu.editableEl || menu.linkHref) && (
          <div className='my-1 border-t border-[var(--ef-rule)]' />
        )}

        {isLoggedIn && (
          <>
            <button
              type='button'
              role='menuitem'
              className={itemCls}
              onClick={() => closeAndRun(() => onNavigate('/dashboard'))}
            >
              <LayoutDashboard className='size-3.5 shrink-0' />
              <span>{pick(lang, '控制台总览', 'Overview')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              className={itemCls}
              onClick={() => closeAndRun(() => onNavigate('/keys'))}
            >
              <Key className='size-3.5 shrink-0' />
              <span>{pick(lang, '密钥管理', 'API Keys')}</span>
            </button>
          </>
        )}
        <button
          type='button'
          role='menuitem'
          className={itemCls}
          onClick={() => closeAndRun(() => onNavigate('/pricing'))}
        >
          <Sparkles className='size-3.5 shrink-0' />
          <span>{pick(lang, '模型广场', 'Model Catalog')}</span>
        </button>
        <button
          type='button'
          role='menuitem'
          className={itemCls}
          onClick={() => closeAndRun(() => onNavigate('/docs'))}
        >
          <BookOpen className='size-3.5 shrink-0' />
          <span>{pick(lang, '接入文档', 'API Docs')}</span>
        </button>

        <div className='my-1 border-t border-[var(--ef-rule)]' />

        <button
          type='button'
          role='menuitem'
          className={itemCls}
          onClick={() => closeAndRun(onOpenTicket)}
        >
          <LifeBuoy className='size-3.5 shrink-0' />
          <span>{pick(lang, '发送工单', 'Submit Ticket')}</span>
        </button>
        <button
          type='button'
          role='menuitem'
          className={itemCls}
          onClick={() => closeAndRun(onOpenNotices)}
        >
          <Megaphone className='size-3.5 shrink-0' />
          <span>{pick(lang, '最近通知', 'Recent Notices')}</span>
        </button>

        <div className='my-1 border-t border-[var(--ef-rule)]' />

        <button
          type='button'
          role='menuitem'
          className={itemCls}
          onClick={() => closeAndRun(() => copyText(window.location.href))}
        >
          <Link2 className='size-3.5 shrink-0' />
          <span>{pick(lang, '复制页面链接', 'Copy Page URL')}</span>
        </button>
        <button
          type='button'
          role='menuitem'
          className={itemCls}
          onClick={() => closeAndRun(() => window.location.reload())}
        >
          <RefreshCw className='size-3.5 shrink-0' />
          <span>{pick(lang, '刷新页面', 'Reload')}</span>
        </button>
        <button
          type='button'
          role='menuitem'
          className={itemCls}
          onClick={() => closeAndRun(onToggleTheme)}
        >
          {dark ? <Sun className='size-3.5 shrink-0' /> : <Moon className='size-3.5 shrink-0' />}
          <span>{dark ? pick(lang, '切换亮色主题', 'Light Theme') : pick(lang, '切换暗色主题', 'Dark Theme')}</span>
        </button>
        <button
          type='button'
          role='menuitem'
          className={itemCls}
          onClick={() => closeAndRun(onToggleLang)}
        >
          <Languages className='size-3.5 shrink-0' />
          <span>{lang === 'zh' ? 'Switch to English' : '切换为中文'}</span>
        </button>
      </div>
      <div className='ef-mono border-t border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3 py-1 text-[10px] text-[var(--ef-ink-3)]'>
        {pick(lang, '// SHIFT+右键 使用原生菜单', '// SHIFT+CLICK → Native')}
      </div>
    </div>,
    document.body
  )
}
