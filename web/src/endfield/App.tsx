import { BookOpen, Languages, LifeBuoy, LogOut, Megaphone, Moon, Sun } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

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
import { ContextMenu } from './ContextMenu'
import { EndfieldBackdrop } from './EndfieldBackdrop'
import { scrambleElement, toggleThemeWithReveal } from './fx'
import { pick, setSiteTextOverrides, tr, type Lang } from './i18n'
import { LegalFooter } from './LegalFooter'
import { NoticeModal } from './NoticeModal'
import { TicketModal } from './TicketModal'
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
  const [ticketOpen, setTicketOpen] = useState(false)
  const [legalMeta, setLegalMeta] = useState<LegalDocumentsMeta | null>(null)
  const [needsLegalReconsent, setNeedsLegalReconsent] = useState(false)
  const [reconsentDismissed, setReconsentDismissed] = useState(false)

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
    const qIdx = next.indexOf('?')
    const query = qIdx >= 0 ? next.slice(qIdx) : ''
    const target = normalizePath(next)
    const fullUrl = `${target}${query}`
    if (
      typeof window !== 'undefined' &&
      `${window.location.pathname}${window.location.search}` !== fullUrl
    ) {
      window.history.pushState({}, '', fullUrl)
    }
    setPath(target)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [])

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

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
    !booting && !user && protectedPaths.includes(path) ? '/sign-in' : path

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
      <header className='sticky top-0 z-50 border-b border-white/10 bg-[var(--ef-cmd)] text-[var(--ef-cmd-text)]'>
        <div className='mx-auto flex h-[52px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6'>
          {/* Brand */}
          <button
            type='button'
            onClick={() => navigate('/')}
            className='flex shrink-0 items-center gap-2.5 text-left'
          >
            <img
              src={brandLogo}
              alt={systemName}
              className='size-7 shrink-0 object-contain'
            />
            <span className='ef-mono text-sm font-extrabold tracking-wider uppercase'>
              {systemName}
            </span>
          </button>

          {/* Center Numbered Module Nav */}
          <nav className='ml-3 mr-auto hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] lg:flex [&::-webkit-scrollbar]:hidden'>
            {navItems.map((item) => {
              const active = effectivePath === item.to
              return (
                <button
                  key={item.to}
                  type='button'
                  onClick={() => navigate(item.to)}
                  className={`ef-mono group relative flex h-[52px] shrink-0 items-center gap-1 whitespace-nowrap px-2 text-xs font-bold tracking-wider uppercase transition-colors duration-150 xl:px-2.5 ${
                    active
                      ? 'bg-white/10 text-[var(--ef-signal)]'
                      : 'text-[#a3a3a3] hover:bg-white/10 hover:text-[var(--ef-signal)]'
                  }`}
                >
                  <span className='text-[10px] opacity-60'>{item.num}</span>
                  <span>{'//'}</span>
                  <span>{item.label}</span>
                  <span
                    className={`absolute inset-x-2 bottom-0 h-[3px] bg-[var(--ef-signal)] transition-opacity duration-150 ${
                      active ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'
                    }`}
                  />
                </button>
              )
            })}
          </nav>

          {/* Right Telemetry & Actions */}
          <div className='flex shrink-0 items-center gap-2'>
            {user && (
              <div
                onMouseEnter={() => scrambleElement(balRef.current, 320)}
                className='ef-mono hidden w-[120px] shrink-0 items-center justify-between overflow-hidden border border-white/15 bg-white/5 px-2 py-1 text-xs sm:flex lg:hidden xl:flex xl:w-[132px] xl:px-2.5'
              >
                <span className='shrink-0 text-[#a3a3a3]'>BAL</span>
                <span
                  ref={balRef}
                  className='inline-block truncate text-right font-bold text-[var(--ef-signal)]'
                >
                  {formatQuota(user.quota, quotaPerUnit)}
                </span>
              </div>
            )}

            {user && (
              <button
                type='button'
                title={pick(lang, '接入文档', 'API Docs')}
                aria-label={pick(lang, '接入文档', 'API Docs')}
                onClick={() => navigate('/docs')}
                className={`flex size-8 items-center justify-center border bg-white/5 hover:border-white/40 ${
                  effectivePath === '/docs'
                    ? 'border-[var(--ef-signal)] text-[var(--ef-signal)]'
                    : 'border-white/15 text-[#ededed] hover:text-[var(--ef-signal)]'
                }`}
              >
                <BookOpen className='size-4' />
              </button>
            )}

            <button
              type='button'
              title={tr(lang, 'toLang')}
              onClick={() => setLang((l) => (l === 'zh' ? 'en' : 'zh'))}
              className='ef-mono flex h-8 items-center gap-1 border border-white/15 bg-white/5 px-2 text-[11px] font-bold text-[#ededed] hover:border-white/40 hover:text-[var(--ef-signal)]'
            >
              <Languages className='size-3.5' />
              <span>{lang === 'zh' ? 'ZH' : 'EN'}</span>
            </button>

            <button
              type='button'
              title={dark ? tr(lang, 'toLight') : tr(lang, 'toDark')}
              onClick={(e) => toggleThemeWithReveal(e, () => setDark((d) => !d))}
              className='flex size-8 items-center justify-center border border-white/15 bg-white/5 text-[#ededed] hover:border-white/40'
            >
              {dark ? <Sun className='size-4' /> : <Moon className='size-4' />}
            </button>

            {user ? (
              <div className='flex items-center gap-1.5'>
                <button
                  type='button'
                  title={user.username}
                  onClick={() => navigate('/wallet')}
                  className='ef-mono max-w-[120px] truncate border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-bold hover:border-white/40 xl:max-w-[148px]'
                >
                  {user.username}
                </button>
                <button
                  type='button'
                  title={tr(lang, 'signOut')}
                  onClick={() => void handleLogout()}
                  className='flex size-8 items-center justify-center border border-white/15 bg-white/5 text-[#a3a3a3] hover:text-[#ff6b6b]'
                >
                  <LogOut className='size-4' />
                </button>
              </div>
            ) : (
              <button
                type='button'
                onClick={() => navigate('/sign-in')}
                className='ef-btn-signal ef-cut-sm px-4 py-1.5 text-xs uppercase'
              >
                {tr(lang, 'signIn')}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className='flex overflow-x-auto border-t border-white/10 px-3 lg:hidden'>
          {navItems.map((item) => {
            const active = effectivePath === item.to
            return (
              <button
                key={item.to}
                type='button'
                onClick={() => navigate(item.to)}
                className={`ef-mono shrink-0 px-3 py-2 text-[11px] font-bold uppercase ${
                  active ? 'text-[var(--ef-signal)]' : 'text-[#a3a3a3]'
                }`}
              >
                {item.num} // {item.label}
              </button>
            )
          })}
        </div>
      </header>

      {/* Major Legal Change / Pending Consent Banner */}
      {user && needsLegalReconsent && !reconsentDismissed && !legalDocKey && (
        <div className='relative z-40 border-b border-[var(--ef-orange)]/50 bg-[var(--ef-orange)]/10'>
          <div className='mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-[var(--ef-ink)] sm:px-6'>
            <span>
              {pick(
                lang,
                `法律协议已更新至 ${legalMeta?.version || 'V1.0'}，请查阅并确认《用户服务协议》与《隐私政策》。`,
                `Legal documents updated to ${legalMeta?.version || 'V1.0'}. Please review and confirm Terms & Privacy Policy.`
              )}
            </span>
            <div className='flex items-center gap-2'>
              <button
                type='button'
                onClick={() => navigate('/terms')}
                className='ef-btn-signal ef-cut-sm px-2.5 py-1 text-[11px] font-bold'
              >
                {pick(lang, '前往查阅确认', 'Review')}
              </button>
              <button
                type='button'
                onClick={() => setReconsentDismissed(true)}
                className='ef-mono text-[11px] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              >
                {pick(lang, '稍后', 'Later')}
              </button>
            </div>
          </div>
        </div>
      )}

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
        <main key={effectivePath} className='ef-wipe-in relative z-10 mx-auto max-w-7xl px-4 py-8 pb-28 sm:px-6'>
          {effectivePath === '/pricing' && <PricingPage lang={lang} onNavigate={navigate} />}
          {effectivePath === '/quality' && (
            <QualityReportPage lang={lang} onNavigate={navigate} />
          )}
          {effectivePath === '/docs' && (
            <DocsPage status={status} lang={lang} onNavigate={navigate} />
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
            <WalletProfilePage user={user} status={status} lang={lang} onRefreshUser={refreshUser} />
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
      <LegalFooter
        lang={lang}
        onNavigate={navigate}
        legalVersion={legalMeta?.version}
        pendingReview={legalMeta?.pending_review}
      />
      <div className='fixed right-4 bottom-12 z-40 flex flex-col items-end gap-2 sm:bottom-14'>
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
        onClose={() => setAnnouncementsOpen(false)}
      />
      <NoticeModal open={noticeOpen} lang={lang} onClose={handleCloseNotice} />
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
