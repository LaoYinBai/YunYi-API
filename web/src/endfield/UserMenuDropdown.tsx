import {
  BookOpen,
  ChevronDown,
  FileText,
  KeyRound,
  LifeBuoy,
  LogOut,
  Megaphone,
  MessageCircle,
  Scale,
  ShieldCheck,
  UserCog,
  Wallet,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { UserInfo } from './api'
import { pick, type Lang } from './i18n'

interface UserMenuDropdownProps {
  user: UserInfo
  lang: Lang
  hasUnseenAnnouncements?: boolean
  onNavigate: (path: string) => void
  onOpenTicket: () => void
  onOpenWechat: () => void
  onOpenAnnouncements: () => void
  onLogout: () => Promise<void>
}

export function UserMenuDropdown(props: UserMenuDropdownProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const run = (fn: () => void) => {
    setOpen(false)
    fn()
  }

  return (
    <div ref={containerRef} className='relative'>
      <button
        type='button'
        aria-haspopup='menu'
        aria-expanded={open}
        title={props.user.username}
        onClick={() => setOpen((v) => !v)}
        className={`ef-mono flex max-w-[112px] items-center gap-1.5 border bg-white/5 px-2 py-1.5 text-xs font-bold transition sm:max-w-[144px] sm:px-2.5 xl:max-w-[168px] ${
          open
            ? 'border-[var(--ef-signal)] text-[var(--ef-signal)]'
            : 'border-white/15 text-[#ededed] hover:border-white/40'
        }`}
      >
        <span className='truncate'>{props.user.username}</span>
        <ChevronDown
          className={`size-3.5 shrink-0 opacity-75 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role='menu'
          className='ef-cut-panel ef-assemble absolute right-0 z-[80] mt-2 w-64 border border-white/15 bg-[#121317] text-[#ededed] shadow-2xl'
        >
          <div className='h-[2px] w-full bg-[var(--ef-signal)]' />

          {/* User header */}
          <div className='border-b border-white/10 px-3.5 py-3'>
            <div className='flex items-center justify-between gap-2'>
              <span className='ef-mono truncate text-xs font-extrabold text-white'>
                {props.user.display_name || props.user.username}
              </span>
              {props.user.group && (
                <span className='ef-mono shrink-0 border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-[var(--ef-signal)]'>
                  {props.user.group}
                </span>
              )}
            </div>
            <div className='ef-mono mt-0.5 truncate text-[11px] text-[#a3a3a3]'>
              {props.user.email || props.user.username}
            </div>
          </div>

          {/* Account & Security */}
          <div className='border-b border-white/10 py-1.5'>
            <div className='ef-mono px-3.5 py-1 text-[10px] tracking-widest text-[#737373] uppercase'>
              {pick(props.lang, '账户与安全', 'ACCOUNT & SECURITY')}
            </div>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(() => props.onNavigate('/wallet?tab=wallet'))}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <Wallet className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, '钱包与额度充值', 'Wallet & Credits')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(() => props.onNavigate('/wallet?tab=profile'))}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <UserCog className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, '资料与安全（2FA / 密码）', 'Profile & Security')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(() => props.onNavigate('/keys'))}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <KeyRound className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, 'API 密钥管理', 'API Keys')}</span>
            </button>
          </div>

          {/* Help & Support */}
          <div className='border-b border-white/10 py-1.5'>
            <div className='ef-mono px-3.5 py-1 text-[10px] tracking-widest text-[#737373] uppercase'>
              {pick(props.lang, '帮助与支持', 'HELP & SUPPORT')}
            </div>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(() => props.onNavigate('/docs'))}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <BookOpen className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, '接入文档与客户端下载', 'Docs & Client Downloads')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(props.onOpenTicket)}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <LifeBuoy className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, '提交工单 / 寻求帮助', 'Submit Ticket')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(props.onOpenWechat)}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <MessageCircle className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, '站长微信 · 进售后群', 'WeChat · Support Group')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(props.onOpenAnnouncements)}
              className='flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <span className='inline-flex items-center gap-2.5'>
                <Megaphone className='size-3.5 shrink-0 opacity-75' />
                <span>{pick(props.lang, '最近通知与公告', 'Announcements')}</span>
              </span>
              {props.hasUnseenAnnouncements && (
                <span className='size-2 rounded-full bg-red-500' />
              )}
            </button>
          </div>

          {/* Legal & Privacy */}
          <div className='border-b border-white/10 py-1.5'>
            <div className='ef-mono px-3.5 py-1 text-[10px] tracking-widest text-[#737373] uppercase'>
              {pick(props.lang, '协议与隐私', 'LEGAL & PRIVACY')}
            </div>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(() => props.onNavigate('/terms'))}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <FileText className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, '用户服务协议', 'Terms of Service')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(() => props.onNavigate('/privacy'))}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <ShieldCheck className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, '隐私政策与授权管理', 'Privacy & Consents')}</span>
            </button>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(() => props.onNavigate('/disclaimer'))}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#ededed] hover:bg-white/10 hover:text-[var(--ef-signal)]'
            >
              <Scale className='size-3.5 shrink-0 opacity-75' />
              <span>{pick(props.lang, '服务免责声明', 'Service Disclaimer')}</span>
            </button>
          </div>

          {/* Logout */}
          <div className='py-1.5'>
            <button
              type='button'
              role='menuitem'
              onClick={() => run(() => void props.onLogout())}
              className='flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-bold text-[#ff6b6b] hover:bg-red-500/15'
            >
              <LogOut className='size-3.5 shrink-0' />
              <span>{pick(props.lang, '退出登录', 'Sign Out')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
