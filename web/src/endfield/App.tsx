import { BookOpen, Languages, LifeBuoy, Megaphone, Menu, Moon, Smartphone, Sun, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import brandLogo from './brand-logo.png'

import {
  fetchLegalDocuments,
  fetchSelf,
  fetchStatus,
  fetchUserLegalConsents,
  formatQuota,
  logoutUser,
  restoreSession,
  type LegalDocKey,
  type LegalDocumentsMeta,
  type SystemStatus,
  type UserInfo,
} from './api'
import { AnnouncementsModal } from './AnnouncementsModal'
import {
  ANNOUNCEMENTS_SEEN_KEY,
  isContentSeen,
  markContentSeen,
} from './announcements'
import { isYunYiMobileAppShell } from './clientEnv'
import { ContactAdminQrModal } from './ContactAdminCard'
import { ContextMenu } from './ContextMenu'
import { EndfieldBackdrop } from './EndfieldBackdrop'
import { scrambleElement, toggleThemeWithReveal } from './fx'
import { pick, setSiteTextOverrides, tr, type Lang } from './i18n'
import { LegalConsentModal } from './LegalConsentModal'
import { LegalFooter } from './LegalFooter'
import { MobileAppDownloadModal } from './MobileAppDownloadModal'
import { NoticeModal } from './NoticeModal'
import { TicketModal } from './TicketModal'
import { UserMenuDropdown } from './UserMenuDropdown'
import { AdminPage } from './pages/AdminPage'
import { AuthPage } from './pages/AuthPage'
import { DocsPage } from './pages/DocsPage'
import { KeysPage } from './pages/KeysPage'
import { LandingPage } from './pages/LandingPage'
import { LegalPage } from './pages/LegalPage'
import { LogsPage } from './pages/LogsPage'
import { OverviewPage } from './pages/OverviewPage'
import { PlaygroundPage } from './pages/PlaygroundPage'
import { PricingPage } from './pages/PricingPage'
import { QualityReportPage } from './pages/QualityReportPage'
import { WalletProfilePage } from './pages/WalletProfilePage'

function normalizePath(raw: string): string {
  const path = raw.split('?')[0].replace(/\/+$/, '') || '/'
  if (path === '/login') return '/sign-in'
  if (path === '/register') return '/sign-up'
  if (path === '/reset') return '/user/reset'
  if (path === '/legal') return '/terms'
  if (path === '/dashboard/overview' || path === '/dashboard/models') return '/dashboard'
  if (path === '/token') return '/keys'
  if (path.startsWith('/usage-logs')) return '/logs'
  if (path === '/profile' || path === '/security') return '/wallet'
  if (
    path.startsWith('/channels') ||
    path.startsWith('/users') ||
    path.startsWith('/redemption-codes') ||
    path.startsWith('/system-settings') ||
    path.startsWith('/system-info')
  ) {
    return '/admin'
  }
  return path
}

export function App() {
  const [path, setPath] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  )
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    return localStorage.getItem('ef-theme') !== 'light'
  })
  const [lang, setLang] = useState<Lang>(() => {
    if (typeof window === 'undefined') return 'zh'
    return localStorage.getItem('ef-lang') === 'en' ? 'en' : 'zh'
  })
  const [status, setStatus] = useState<SystemStatus>({})
  const [, setSiteTextsRev] = useState(0)
  const [user, setUser] = useState<UserInfo | null>(null)

  useEffect(() => {
    setSiteTextOverrides(status.site_texts)
    setSiteTextsRev((r) => r + 1)
  }, [status.site_texts])
  const [booting, setBooting] = useState(true)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [announcementsOpen, setAnnouncementsOpen] = useState(false)
  const [announcementsMode, setAnnouncementsMode] = useState<'latest' | 'all'>('all')
  const [ticketOpen, setTicketOpen] = useState(false)
  const [wechatOpen, setWechatOpen] = useState(false)
  const [downloadModalOpen, setDownloadModalOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [walletTab, setWalletTab] = useState<'wallet' | 'profile' | null>(null)
  const [navNonce, setNavNonce] = useState(0)
  const [legalMeta, setLegalMeta] = useState<LegalDocumentsMeta | null>(null)
  const [needsLegalReconsent, setNeedsLegalReconsent] = useState(false)
  const isAppShell = useMemo(() => isYunYiMobileAppShell(), [])

  useEffect(() => {
    void fetchLegalDocuments().then((meta) => setLegalMeta(meta))
  }, [])

  const refreshLegalConsents = useCallback(async () => {
    if (!user) {
      setNeedsLegalReconsent(false)
      return
    }
    const state = await fetchUserLegalConsents()
    setNeedsLegalReconsent(Boolean(state?.needs_reconsent))
  }, [user])

  useEffect(() => {
    void refreshLegalConsents()
  }, [refreshLegalConsents])

  useEffect(() => {
    const onConsentRequired = () => setNeedsLegalReconsent(true)
    window.addEventListener('yunyi:legal-consent-required', onConsentRequired)
    return () => window.removeEventListener('yunyi:legal-consent-required', onConsentRequired)
  }, [])
  const balRef = useRef<HTMLSpanElement>(null)

  const announcements = status.announcements ?? []
  const announcementsKey = JSON.stringify(announcements)
  const hasUnseenAnnouncements =
    announcements.length > 0 &&
    !isContentSeen(ANNOUNCEMENTS_SEEN_KEY, announcementsKey)

  // A new announcement pops the notifications modal; the entry notice only
  // auto-opens when there is nothing unseen, so the two modals never stack.
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (
      announcements.length > 0 &&
      !isContentSeen(ANNOUNCEMENTS_SEEN_KEY, announcementsKey)
    ) {
      setAnnouncementsMode('latest')
      setAnnouncementsOpen(true)
      markContentSeen(ANNOUNCEMENTS_SEEN_KEY, announcementsKey)
      return
    }
    if (
      user &&
      !announcementsOpen &&
      localStorage.getItem('yunyi-notice-dismissed') !== '1'
    ) {
      setNoticeOpen(true)
    }
  }, [user, status, announcementsKey, announcements.length, announcementsOpen])

  const openAnnouncements = () => {
    setAnnouncementsMode('all')
    setAnnouncementsOpen(true)
    markContentSeen(ANNOUNCEMENTS_SEEN_KEY, announcementsKey)
  }

  const handleCloseNotice = (dontShowAgain: boolean) => {
    if (dontShowAgain && typeof window !== 'undefined') {
      localStorage.setItem('yunyi-notice-dismissed', '1')
    }
    setNoticeOpen(false)
  }

  useEffect(() => {
    localStorage.setItem('ef-lang', lang)
  }, [lang])

  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('light', 'dark')
    root.classList.add(dark ? 'dark' : 'light')
    localStorage.setItem('ef-theme', dark ? 'dark' : 'light')
  }, [dark])

  const navigate = useCallback((next: string) => {
    setMobileNavOpen(false)
    const qIdx = next.indexOf('?')
    const query = qIdx >= 0 ? next.slice(qIdx) : ''
    const target = normalizePath(next)
    if (
      target === '/docs' &&
      typeof window !== 'undefined' &&
      !isAppShell &&
      window.innerWidth >= 1024
    ) {
      const opened = window.open(`${target}${query}`, '_blank', 'noopener,noreferrer')
      if (opened) return
    }
    if (target === '/wallet') {
      const tabParam = new URLSearchParams(query).get('tab')
      setWalletTab(tabParam === 'profile' ? 'profile' : 'wallet')
    }
    const fullUrl = `${target}${query}`
    if (
      typeof window !== 'undefined' &&
      `${window.location.pathname}${window.location.search}` !== fullUrl
    ) {
      window.history.pushState({}, '', fullUrl)
    }
    if (target === path && query.length > 0) {
      setNavNonce((n) => n + 1)
    }
    setPath(target)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [isAppShell, path])

  useEffect(() => {
    const onPop = () => {
      const nextPath = normalizePath(window.location.pathname)
      setPath(nextPath)
      if (nextPath === '/wallet') {
        const tabParam = new URLSearchParams(window.location.search).get('tab')
        setWalletTab(tabParam === 'profile' ? 'profile' : 'wallet')
      }
      setNavNonce((n) => n + 1)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (!mobileNavOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileNavOpen])

  const refreshUser = useCallback(async () => {
    const u = await fetchSelf()
    setUser(u)
  }, [])

  const refreshStatus = useCallback(async () => {
    const st = await fetchStatus()
    setStatus(st)
  }, [])

  useEffect(() => {
    const boot = async () => {
      try {
        const [st, u] = await Promise.all([fetchStatus(), restoreSession()])
        setStatus(st)
        setUser(u)
        if (st.setup === false) {
          navigate('/setup')
        }
      } finally {
        setBooting(false)
      }
    }
    void boot()
  }, [navigate])

  // Silently recover session when mobile WebView/tab returns from background
  useEffect(() => {
    if (typeof document === 'undefined') return
    const onResume = () => {
      if (document.visibilityState !== 'visible') return
      void restoreSession().then((u) => {
        if (u) setUser(u)
      })
    }
    document.addEventListener('visibilitychange', onResume)
    window.addEventListener('pageshow', onResume)
    return () => {
      document.removeEventListener('visibilitychange', onResume)
      window.removeEventListener('pageshow', onResume)
    }
  }, [])

  const handleAuthSuccess = useCallback(
    async (nextPath: string) => {
      const u = await fetchSelf()
      setUser(u)
      navigate(nextPath)
    },
    [navigate]
  )

  const handleLogout = async () => {
    await logoutUser()
    setUser(null)
    navigate('/')
  }

  const systemName =
    status.system_name && status.system_name !== 'New API'
      ? status.system_name
      : '云驿 · YunYi API'
  const quotaPerUnit = status.quota_per_unit || 500000
  const isAdmin = (user?.role ?? 0) >= 10

  useEffect(() => {
    document.title = systemName
  }, [systemName])

  useEffect(() => {
    document.querySelectorAll('link[rel*="icon"]').forEach((el) => el.remove())
    const link = document.createElement('link')
    link.rel = 'icon'
    link.type = 'image/png'
    link.href = brandLogo
    document.head.appendChild(link)
  }, [])

  // Auth / setup routes guard
  const protectedPaths = ['/dashboard', '/keys', '/playground', '/logs', '/wallet', '/admin']
  const effectivePath =
    !booting && !user && protectedPaths.includes(path)
      ? '/sign-in'
      : !booting && user && !isAdmin && path === '/admin'
        ? '/dashboard'
        : path

  const navItems: Array<{ to: string; num: string; label: string; auth?: boolean; admin?: boolean }> =
    user
      ? [
          { to: '/dashboard', num: '01', label: tr(lang, 'overview') },
          { to: '/keys', num: '02', label: tr(lang, 'keys') },
          { to: '/pricing', num: '03', label: tr(lang, 'modelShort') },
          { to: '/playground', num: '04', label: tr(lang, 'playground') },
          { to: '/logs', num: '05', label: tr(lang, 'logs') },
          { to: '/wallet', num: '06', label: tr(lang, 'wallet') },
          ...(isAdmin ? [{ to: '/admin', num: '07', label: tr(lang, 'dispatch'), admin: true }] : []),
        ]
      : [
          { to: '/', num: '01', label: tr(lang, 'portal') },
          { to: '/pricing', num: '02', label: tr(lang, 'models') },
          { to: '/docs', num: '03', label: pick(lang, '文档', 'Docs') },
        ]

  const legalDocKey: LegalDocKey | null =
    effectivePath === '/terms'
      ? 'terms'
      : effectivePath === '/privacy'
        ? 'privacy'
        : effectivePath === '/disclaimer'
          ? 'disclaimer'
          : null

  return (
    <div className='relative flex min-h-dvh flex-col bg-[var(--ef-paper)] text-[var(--ef-ink)]'>
      <EndfieldBackdrop />
      {/* Constant Dark Endfield Command Bar */}
      <header className='ef-safe-top sticky top-0 z-50 border-b border-white/10 bg-[var(--ef-cmd)] text-[var(--ef-cmd-text)]'>
        <div className='mx-auto flex h-[52px] max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6'>
          {/* Brand */}
          <button
            type='button'
            onClick={() => navigate('/')}
            className='flex min-w-0 shrink items-center gap-2 text-left sm:gap-2.5'
          >
            <img
              src={brandLogo}
              alt={systemName}
              className='size-7 shrink-0 object-contain'
            />
            <span className='ef-mono truncate text-xs font-extrabold tracking-wider uppercase sm:text-sm'>
              {systemName}
            </span>
          </button>

          {/* Center Numbered Module Nav */}
          <nav className='ml-2 mr-auto hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] lg:flex [&::-webkit-scrollbar]:hidden'>
            {navItems.map((item) => {
              const active = effectivePath === item.to
              return (
                <button
                  key={item.to}
                  type='button'
                  onClick={() => navigate(item.to)}
                  className={`ef-mono group relative flex h-[52px] shrink-0 items-center gap-1 whitespace-nowrap px-1.5 text-xs font-bold tracking-wider uppercase transition-colors duration-150 xl:px-2.5 ${
                    active
                      ? 'bg-white/10 text-[var(--ef-signal)]'
                      : 'text-[#a3a3a3] hover:bg-white/10 hover:text-[var(--ef-signal)]'
                  }`}
                >
                  <span className='text-[10px] opacity-60'>{item.num}</span>
                  <span>{'//'}</span>
                  <span>{item.label}</span>
                  <span
                    className={`absolute inset-x-1.5 bottom-0 h-[3px] bg-[var(--ef-signal)] transition-opacity duration-150 ${
                      active ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'
                    }`}
                  />
                </button>
              )
            })}
          </nav>

          {/* Right Telemetry & Actions */}
          <div className='flex shrink-0 items-center gap-1.5 sm:gap-2'>
            {user && (
              <div
                onMouseEnter={() => scrambleElement(balRef.current, 320)}
                title={pick(lang, '当前可用余额（站内 ¥1 = $1 额度）', 'Available balance (¥1 = $1 credit)')}
                className='ef-mono hidden w-auto max-w-[164px] shrink-0 items-center justify-between gap-2 overflow-hidden border border-white/15 bg-white/5 px-2.5 py-1 text-xs sm:flex lg:hidden xl:flex'
              >
                <span className='shrink-0 text-[#a3a3a3]'>{pick(lang, '余额', 'BAL')}</span>
                <span
                  ref={balRef}
                  className='inline-block truncate text-right font-bold text-[var(--ef-signal)]'
                >
                  {formatQuota(user.quota, quotaPerUnit)}
                </span>
              </div>
            )}

            {!isAppShell && (
              <button
                type='button'
                title={pick(lang, '下载手机客户端', 'Download Mobile App')}
                aria-label={pick(lang, '下载手机客户端', 'Download Mobile App')}
                onClick={() => setDownloadModalOpen(true)}
                className='ef-mono hidden h-8 items-center gap-1 border border-[var(--ef-signal)]/50 bg-[var(--ef-signal)]/10 px-2 text-[11px] font-bold text-[var(--ef-signal)] hover:bg-[var(--ef-signal)]/20 sm:flex'
              >
                <Smartphone className='size-3.5' />
                <span className='hidden 2xl:inline'>{pick(lang, '手机端', 'App')}</span>
              </button>
            )}

            {user && (
              <button
                type='button'
                title={pick(lang, '保姆级接入教程', 'Setup Tutorials & Docs')}
                aria-label={pick(lang, '保姆级接入教程', 'Setup Tutorials & Docs')}
                onClick={() => navigate('/docs')}
                className={`ef-mono hidden h-8 items-center gap-1 border bg-white/5 px-2 text-[11px] font-bold hover:border-white/40 sm:flex ${
                  effectivePath === '/docs'
                    ? 'border-[var(--ef-signal)] text-[var(--ef-signal)]'
                    : 'border-white/15 text-[#ededed] hover:text-[var(--ef-signal)]'
                }`}
              >
                <BookOpen className='size-3.5' />
                <span className='hidden 2xl:inline'>{pick(lang, '教程', 'Docs')}</span>
              </button>
            )}

            <button
              type='button'
              title={tr(lang, 'toLang')}
              onClick={() => setLang((l) => (l === 'zh' ? 'en' : 'zh'))}
              className='ef-mono hidden h-8 items-center gap-1 border border-white/15 bg-white/5 px-2 text-[11px] font-bold text-[#ededed] hover:border-white/40 hover:text-[var(--ef-signal)] sm:flex'
            >
              <Languages className='size-3.5' />
              <span>{lang === 'zh' ? 'ZH' : 'EN'}</span>
            </button>

            <button
              type='button'
              title={dark ? tr(lang, 'toLight') : tr(lang, 'toDark')}
              onClick={(e) => toggleThemeWithReveal(e, () => setDark((d) => !d))}
              className='hidden size-8 items-center justify-center border border-white/15 bg-white/5 text-[#ededed] hover:border-white/40 sm:flex'
            >
              {dark ? <Sun className='size-4' /> : <Moon className='size-4' />}
            </button>

            {user ? (
              <UserMenuDropdown
                user={user}
                lang={lang}
                hasUnseenAnnouncements={hasUnseenAnnouncements}
                onNavigate={navigate}
                onOpenTicket={() => setTicketOpen(true)}
                onOpenWechat={() => setWechatOpen(true)}
                onOpenAnnouncements={openAnnouncements}
                onLogout={handleLogout}
              />
            ) : (
              <button
                type='button'
                onClick={() => navigate('/sign-in')}
                className='ef-btn-signal ef-cut-sm px-3 py-1.5 text-xs uppercase sm:px-4'
              >
                {tr(lang, 'signIn')}
              </button>
            )}

            {/* Mobile Hamburger Menu Button */}
            <button
              type='button'
              aria-label={mobileNavOpen ? pick(lang, '关闭导航菜单', 'Close menu') : pick(lang, '展开导航菜单', 'Open menu')}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((open) => !open)}
              className={`flex size-9 items-center justify-center border bg-white/5 transition-colors lg:hidden ${
                mobileNavOpen
                  ? 'border-[var(--ef-signal)] text-[var(--ef-signal)]'
                  : 'border-white/15 text-[#ededed] hover:border-white/40'
              }`}
            >
              {mobileNavOpen ? <X className='size-4.5' /> : <Menu className='size-4.5' />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Nav Panel */}
        {mobileNavOpen && (
          <>
            <button
              type='button'
              aria-label={pick(lang, '关闭菜单遮罩', 'Close menu overlay')}
              onClick={() => setMobileNavOpen(false)}
              className='fixed inset-x-0 top-[52px] bottom-0 z-40 cursor-default bg-black/55 backdrop-blur-[1px] lg:hidden'
            />
            <nav className='ef-safe-bottom absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-52px)] overflow-y-auto border-t border-white/10 bg-[var(--ef-cmd)] px-3 py-3 shadow-2xl lg:hidden'>
              {user && (
                <div className='ef-mono mb-3 flex items-center justify-between border border-white/15 bg-white/5 px-3 py-2 text-xs'>
                  <span className='text-[#a3a3a3]'>{pick(lang, '当前余额', 'BALANCE')}</span>
                  <span className='font-bold text-[var(--ef-signal)]'>
                    {formatQuota(user.quota, quotaPerUnit)}
                  </span>
                </div>
              )}

              <div className='flex flex-col gap-1'>
                {navItems.map((item) => {
                  const active = effectivePath === item.to
                  return (
                    <button
                      key={item.to}
                      type='button'
                      onClick={() => navigate(item.to)}
                      className={`ef-mono flex min-h-[44px] w-full items-center justify-between border-l-2 px-3 py-2.5 text-left text-xs font-bold tracking-wider uppercase transition-colors ${
                        active
                          ? 'border-[var(--ef-signal)] bg-white/10 text-[var(--ef-signal)]'
                          : 'border-transparent text-[#d4d4d4] hover:bg-white/5 hover:text-[var(--ef-signal)]'
                      }`}
                    >
                      <span>
                        <span className='mr-2 opacity-55'>{item.num} //</span>
                        {item.label}
                      </span>
                      {active && <span className='text-[10px]'>ACTIVE</span>}
                    </button>
                  )
                })}
              </div>

              <div className='mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 sm:hidden'>
                <button
                  type='button'
                  onClick={() => {
                    setMobileNavOpen(false)
                    setTicketOpen(true)
                  }}
                  className='ef-mono flex min-h-[40px] items-center justify-center gap-1.5 border border-white/15 bg-white/5 px-2 text-xs font-bold text-[#ededed]'
                >
                  <LifeBuoy className='size-3.5 text-[var(--ef-signal)]' />
                  <span>{pick(lang, '发送工单', 'Ticket')}</span>
                </button>
                <button
                  type='button'
                  onClick={() => {
                    setMobileNavOpen(false)
                    openAnnouncements()
                  }}
                  className='ef-mono relative flex min-h-[40px] items-center justify-center gap-1.5 border border-white/15 bg-white/5 px-2 text-xs font-bold text-[#ededed]'
                >
                  <Megaphone className='size-3.5 text-[var(--ef-signal)]' />
                  <span>{pick(lang, '最近通知', 'Notices')}</span>
                  {hasUnseenAnnouncements && !announcementsOpen && (
                    <span className='absolute top-1.5 right-1.5 size-2 rounded-full bg-red-500' />
                  )}
                </button>
              </div>

              {!isAppShell && (
                <button
                  type='button'
                  onClick={() => {
                    setMobileNavOpen(false)
                    setDownloadModalOpen(true)
                  }}
                  className='ef-btn-signal ef-cut-sm ef-mono mt-2.5 flex min-h-[42px] w-full items-center justify-center gap-2 px-3 py-2 text-xs uppercase'
                >
                  <Smartphone className='size-4' />
                  <span>{pick(lang, '下载手机客户端', 'Download Mobile App')}</span>
                </button>
              )}

              <div className='mt-2.5 flex items-center gap-2 border-t border-white/10 pt-2.5 sm:hidden'>
                {user && (
                  <button
                    type='button'
                    onClick={() => navigate('/docs')}
                    className='ef-mono flex min-h-[40px] flex-1 items-center justify-center gap-1.5 border border-white/15 bg-white/5 px-2 text-xs font-bold text-[#ededed]'
                  >
                    <BookOpen className='size-3.5 text-[var(--ef-signal)]' />
                    <span>{pick(lang, '文档', 'Docs')}</span>
                  </button>
                )}
                <button
                  type='button'
                  onClick={() => setLang((l) => (l === 'zh' ? 'en' : 'zh'))}
                  className='ef-mono flex min-h-[40px] flex-1 items-center justify-center gap-1.5 border border-white/15 bg-white/5 px-2 text-xs font-bold text-[#ededed]'
                >
                  <Languages className='size-3.5 text-[var(--ef-signal)]' />
                  <span>{lang === 'zh' ? 'ZH' : 'EN'}</span>
                </button>
                <button
                  type='button'
                  onClick={(e) => toggleThemeWithReveal(e, () => setDark((d) => !d))}
                  className='ef-mono flex min-h-[40px] flex-1 items-center justify-center gap-1.5 border border-white/15 bg-white/5 px-2 text-xs font-bold text-[#ededed]'
                >
                  {dark ? <Sun className='size-3.5 text-[var(--ef-signal)]' /> : <Moon className='size-3.5 text-[var(--ef-signal)]' />}
                  <span>{dark ? pick(lang, '浅色', 'Light') : pick(lang, '深色', 'Dark')}</span>
                </button>
              </div>
            </nav>
          </>
        )}
      </header>

      {/* Main Content */}
      <div className='flex-1'>
      {booting ? (
        <div className='ef-mono flex min-h-[60vh] items-center justify-center text-xs tracking-widest text-[var(--ef-ink-2)] uppercase'>
          INITIALIZING_RELAY_TERMINAL...
        </div>
      ) : effectivePath === '/' ? (
        <LandingPage
          status={status}
          user={user}
          lang={lang}
          onNavigate={navigate}
          onOpenNotice={() => setNoticeOpen(true)}
          showMobileAppDownload={!isAppShell}
          onOpenMobileDownload={() => setDownloadModalOpen(true)}
        />
      ) : effectivePath === '/setup' ? (
        <AuthPage
          mode='setup'
          status={status}
          lang={lang}
          onSuccess={handleAuthSuccess}
          onNavigate={navigate}
        />
      ) : effectivePath === '/user/reset' ? (
        <AuthPage
          mode='reset'
          status={status}
          lang={lang}
          onSuccess={handleAuthSuccess}
          onNavigate={navigate}
        />
      ) : effectivePath === '/sign-in' ? (
        <AuthPage
          mode='login'
          status={status}
          lang={lang}
          onSuccess={handleAuthSuccess}
          onNavigate={navigate}
        />
      ) : effectivePath === '/sign-up' ? (
        <AuthPage
          mode='register'
          status={status}
          lang={lang}
          onSuccess={handleAuthSuccess}
          onNavigate={navigate}
        />
      ) : (
        <main
          key={`${effectivePath}:${navNonce}`}
          className={`ef-wipe-in relative z-10 mx-auto w-full ${
            effectivePath === '/dashboard'
              ? 'max-w-[2400px] px-3 py-5 pb-12 sm:px-6 sm:py-8 sm:pb-28 lg:px-10 xl:px-14 2xl:px-[5%]'
              : effectivePath === '/playground'
                ? 'max-w-7xl px-0 py-0 pb-0 sm:px-6 sm:py-8 sm:pb-28'
                : 'max-w-7xl px-3 py-5 pb-12 sm:px-6 sm:py-8 sm:pb-28'
          }`}
        >
          {effectivePath === '/pricing' && <PricingPage lang={lang} onNavigate={navigate} />}
          {effectivePath === '/quality' && (
            <QualityReportPage lang={lang} onNavigate={navigate} />
          )}
          {effectivePath === '/docs' && (
            <DocsPage
              status={status}
              lang={lang}
              onNavigate={navigate}
              showMobileAppDownload={!isAppShell}
              onOpenMobileDownload={() => setDownloadModalOpen(true)}
            />
          )}
          {legalDocKey && (
            <LegalPage
              docKey={legalDocKey}
              lang={lang}
              user={user}
              onNavigate={navigate}
              onConsentChanged={() => void refreshLegalConsents()}
            />
          )}
          {effectivePath === '/dashboard' && user && (
            <OverviewPage
              user={user}
              status={status}
              lang={lang}
              onNavigate={navigate}
              onRefreshUser={refreshUser}
              onOpenNotice={() => setNoticeOpen(true)}
            />
          )}
          {effectivePath === '/keys' && user && <KeysPage status={status} lang={lang} />}
          {effectivePath === '/playground' && user && (
            <PlaygroundPage status={status} lang={lang} />
          )}
          {effectivePath === '/logs' && user && <LogsPage user={user} status={status} lang={lang} />}
          {effectivePath === '/wallet' && user && (
            <WalletProfilePage
              user={user}
              status={status}
              lang={lang}
              onRefreshUser={refreshUser}
              requestedTab={walletTab}
            />
          )}
          {effectivePath === '/admin' && user && isAdmin && (
            <AdminPage
              user={user}
              status={status}
              lang={lang}
              onNavigate={navigate}
              onRefreshStatus={refreshStatus}
            />
          )}
        </main>
      )}
      </div>
      <div className={effectivePath === '/playground' ? 'hidden sm:block' : undefined}>
        <LegalFooter
          lang={lang}
          onNavigate={navigate}
          onOpenWechat={() => setWechatOpen(true)}
          legalVersion={legalMeta?.version}
          pendingReview={legalMeta?.pending_review}
        />
      </div>
      <div className='fixed right-4 bottom-14 z-40 hidden flex-col items-end gap-2 sm:flex'>
        <button
          type='button'
          onClick={() => setTicketOpen(true)}
          aria-label={pick(lang, '发送工单', 'Submit ticket')}
          className='ef-cut-btn flex items-center gap-1.5 border border-[var(--ef-rule)] bg-[var(--ef-panel)] px-3 py-2 text-xs font-bold text-[var(--ef-ink)] shadow-xl hover:border-[var(--ef-signal)]'
        >
          <LifeBuoy className='size-4 text-[var(--ef-signal)]' />
          <span>{pick(lang, '发送工单', 'Ticket')}</span>
        </button>
        <button
          type='button'
          onClick={openAnnouncements}
          aria-label={pick(lang, '最近通知', 'Recent notices')}
          className='ef-cut-btn relative flex items-center gap-1.5 border border-[var(--ef-rule)] bg-[var(--ef-panel)] px-3 py-2 text-xs font-bold text-[var(--ef-ink)] shadow-xl hover:border-[var(--ef-signal)]'
        >
          <Megaphone className='size-4 text-[var(--ef-signal)]' />
          <span>{pick(lang, '最近通知', 'Notices')}</span>
          {hasUnseenAnnouncements && !announcementsOpen && (
            <span className='absolute -top-1 -right-1 size-2.5 rounded-full bg-red-500' />
          )}
        </button>
      </div>
      <MobileAppDownloadModal
        open={downloadModalOpen}
        lang={lang}
        downloadUrl={(() => {
          const raw = status.site_texts
          if (!raw) return undefined
          if (typeof raw === 'string') {
            try {
              const parsed = JSON.parse(raw) as Record<string, unknown>
              return typeof parsed.mobile_app_download_url === 'string'
                ? parsed.mobile_app_download_url
                : undefined
            } catch {
              return undefined
            }
          }
          const val = (raw as Record<string, unknown>).mobile_app_download_url
          return typeof val === 'string' ? val : undefined
        })()}
        onClose={() => setDownloadModalOpen(false)}
      />
      <TicketModal
        open={ticketOpen}
        lang={lang}
        user={user}
        contactEmail={status.contact_email}
        onClose={() => setTicketOpen(false)}
      />
      <AnnouncementsModal
        open={announcementsOpen}
        lang={lang}
        items={announcements}
        mode={announcementsMode}
        onShowAll={() => setAnnouncementsMode('all')}
        onClose={() => setAnnouncementsOpen(false)}
      />
      <NoticeModal open={noticeOpen} lang={lang} onClose={handleCloseNotice} />
      <ContactAdminQrModal
        open={wechatOpen}
        lang={lang}
        onClose={() => setWechatOpen(false)}
      />
      <LegalConsentModal
        open={Boolean(user && needsLegalReconsent && !legalDocKey)}
        lang={lang}
        version={legalMeta?.version || 'V1.0'}
        onAccepted={refreshLegalConsents}
        onLogout={handleLogout}
        onOpenTicket={() => setTicketOpen(true)}
      />
      <ContextMenu
        lang={lang}
        dark={dark}
        isLoggedIn={Boolean(user)}
        onNavigate={navigate}
        onToggleTheme={() => setDark((d) => !d)}
        onToggleLang={() => setLang((l) => (l === 'zh' ? 'en' : 'zh'))}
        onOpenTicket={() => setTicketOpen(true)}
        onOpenNotices={openAnnouncements}
      />
    </div>
  )
}
