import { Bell, Check, Copy, ExternalLink, LogOut, Shield, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import {
  deleteLoginSession,
  fetchAffCode,
  fetchLoginSessions,
  fetchTopUpHistory,
  formatQuota,
  formatTime,
  redeemCode,
  revokeOtherSessions,
  transferAffQuota,
  updateSelf,
  updateUserSetting,
  type SessionItem,
  type SystemStatus,
  type TopUpRecord,
  type UserInfo,
} from '../api'
import { ConfirmModal } from '../ConfirmModal'
import { ContactAdminCard } from '../ContactAdminCard'
import { pick, tr, type Lang } from '../i18n'
import { TwoFASection } from '../TwoFASection'

interface WalletProfilePageProps {
  user: UserInfo
  status: SystemStatus
  lang: Lang
  onRefreshUser: () => Promise<void>
  requestedTab?: 'wallet' | 'profile' | null
}

export function WalletProfilePage({
  user,
  status,
  lang,
  onRefreshUser,
  requestedTab,
}: WalletProfilePageProps) {
  const [subTab, setSubTab] = useState<'wallet' | 'profile'>(() => {
    if (requestedTab) return requestedTab
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'profile') {
      return 'profile'
    }
    return 'wallet'
  })

  useEffect(() => {
    if (requestedTab) setSubTab(requestedTab)
  }, [requestedTab])
  const [code, setCode] = useState('')
  const [displayName, setDisplayName] = useState(user.display_name || user.username)
  const [originalPassword, setOriginalPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  // Wallet extras
  const [topups, setTopups] = useState<TopUpRecord[]>([])
  const [affCode, setAffCode] = useState(user.aff_code || '')
  const [copiedAff, setCopiedAff] = useState(false)
  const [copiedAffCode, setCopiedAffCode] = useState(false)

  // Sessions
  const [sessions, setSessions] = useState<SessionItem[]>([])
  const [confirmRevokeOthers, setConfirmRevokeOthers] = useState(false)

  const quotaPerUnit = status.quota_per_unit || 500000
  const topUpLink = typeof status.top_up_link === 'string' ? status.top_up_link : ''

  // Low-balance email alert state (synced from user.setting JSON)
  const [alertEnabled, setAlertEnabled] = useState(true)
  const [alertThresholdUsd, setAlertThresholdUsd] = useState('3')
  const [alertEmail, setAlertEmail] = useState('')
  const [alertBusy, setAlertBusy] = useState(false)

  useEffect(() => {
    try {
      const parsed = user.setting
        ? (JSON.parse(user.setting) as {
            quota_warning_enabled?: boolean
            quota_warning_threshold?: number
            notification_email?: string
          })
        : {}
      setAlertEnabled(parsed.quota_warning_enabled !== false)
      const rawThreshold = Number(parsed.quota_warning_threshold || 0)
      if (rawThreshold > 0) {
        const usd = rawThreshold / quotaPerUnit
        setAlertThresholdUsd(Number.isInteger(usd) ? String(usd) : usd.toFixed(2).replace(/\.?0+$/, ''))
      } else {
        setAlertThresholdUsd('3')
      }
      setAlertEmail(typeof parsed.notification_email === 'string' ? parsed.notification_email : '')
    } catch {
      setAlertEnabled(true)
      setAlertThresholdUsd('3')
      setAlertEmail('')
    }
  }, [user.setting, quotaPerUnit])

  const handleSaveAlert = async (e: FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    const usd = Number(alertThresholdUsd.trim())
    if (!Number.isFinite(usd) || usd < 0) {
      setErr(pick(lang, '请输入有效的预警阈值（≥ 0）', 'Please enter a valid alert threshold (≥ 0)'))
      return
    }
    const emailTrimmed = alertEmail.trim()
    if (emailTrimmed && !emailTrimmed.includes('@')) {
      setErr(pick(lang, '通知邮箱格式不正确', 'Invalid notification email address'))
      return
    }
    setAlertBusy(true)
    try {
      const res = await updateUserSetting({
        notify_type: 'email',
        quota_warning_enabled: alertEnabled,
        quota_warning_threshold: usd > 0 ? Math.round(usd * quotaPerUnit) : 0,
        notification_email: emailTrimmed,
      })
      if (!res?.success) {
        setErr(res?.message || pick(lang, '保存余额预警失败', 'Failed to save balance alert'))
        return
      }
      setMsg(pick(lang, '余额预警设置已保存', 'Low-balance alert settings saved.'))
      await onRefreshUser()
    } catch {
      setErr(pick(lang, '保存余额预警失败，请稍后重试', 'Failed to save balance alert. Please try again.'))
    } finally {
      setAlertBusy(false)
    }
  }

  const loadWalletExtras = async () => {
    const [history, aff] = await Promise.all([fetchTopUpHistory(), fetchAffCode()])
    setTopups(history)
    if (aff) setAffCode(aff)
  }

  const loadSessions = async () => {
    const list = await fetchLoginSessions()
    setSessions(list)
  }

  useEffect(() => {
    if (subTab === 'wallet') {
      void loadWalletExtras()
    } else {
      void loadSessions()
    }
  }, [subTab])

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    if (!code.trim()) {
      setErr(pick(lang, '请输入兑换码', 'Please enter a voucher code'))
      return
    }
    setBusy(true)
    try {
      const res = await redeemCode(code.trim())
      if (!res?.success) {
        setErr(res?.message || pick(lang, '兑换失败', 'Redemption failed'))
        return
      }
      setMsg(pick(lang, '额度兑换成功！', 'Voucher redeemed successfully.'))
      setCode('')
      await Promise.all([onRefreshUser(), loadWalletExtras()])
    } catch {
      setErr(pick(lang, '兑换请求失败，请检查网络后重试', 'Redemption failed. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const handleCopyInvite = () => {
    if (!affCode) return
    const link = `${window.location.origin}/sign-up?aff=${encodeURIComponent(affCode)}`
    void navigator.clipboard?.writeText(link)
    setCopiedAff(true)
    window.setTimeout(() => setCopiedAff(false), 1800)
  }

  const handleCopyAffCode = () => {
    if (!affCode) return
    void navigator.clipboard?.writeText(affCode)
    setCopiedAffCode(true)
    window.setTimeout(() => setCopiedAffCode(false), 1800)
  }

  const handleTransferAff = async () => {
    const pendingQuota = user.aff_quota || 0
    if (pendingQuota <= 0) return
    setMsg('')
    setErr('')
    setBusy(true)
    try {
      const res = await transferAffQuota(pendingQuota)
      if (!res?.success) {
        setErr(res?.message || pick(lang, '划转失败', 'Transfer failed'))
        return
      }
      setMsg(pick(lang, '邀请奖励已划转至可用余额', 'Referral rewards transferred to balance'))
      await onRefreshUser()
    } catch {
      setErr(pick(lang, '划转请求失败，请稍后重试', 'Transfer failed. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    setBusy(true)
    try {
      const res = await updateSelf({
        display_name: displayName.trim(),
        password: newPassword || undefined,
        original_password: originalPassword || undefined,
      })
      if (!res?.success) {
        setErr(res?.message || pick(lang, '更新失败', 'Update failed'))
        return
      }
      setMsg(pick(lang, '账号资料已更新', 'Account profile updated'))
      setOriginalPassword('')
      setNewPassword('')
      await onRefreshUser()
    } catch {
      setErr(pick(lang, '更新资料失败，请稍后重试', 'Profile update failed. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteSession = async (sid: string) => {
    const res = await deleteLoginSession(sid)
    if (res?.success) {
      setMsg(pick(lang, '已注销该登录会话', 'Session revoked'))
      await loadSessions()
    }
  }

  const handleRevokeOthers = async () => {
    setConfirmRevokeOthers(false)
    const res = await revokeOtherSessions()
    if (res?.success) {
      setMsg(pick(lang, '已下线所有其他登录设备', 'All other sessions revoked'))
      await loadSessions()
    }
  }

  const inviteUrl = affCode
    ? `${window.location.origin}/sign-up?aff=${encodeURIComponent(affCode)}`
    : ''

  // The rebate ratio this account actually earns, from the backend
  // (/api/user/self aff_ratio: own override, else the site-wide default).
  // Never hardcode a percentage here: it varies per account.
  const affRatioPct =
    typeof user.aff_ratio === 'number' && user.aff_ratio > 0
      ? `${Number.parseFloat((user.aff_ratio * 100).toFixed(2))}%`
      : ''

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 06 · ACCOUNT_AND_CREDITS'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {tr(lang, 'walletTitle')}
          </h1>
        </div>

        {/* Secondary Sub-Menu */}
        <div className='flex border border-[var(--ef-rule)] bg-[var(--ef-panel)]'>
          <button
            type='button'
            onClick={() => {
              setMsg('')
              setErr('')
              setSubTab('wallet')
            }}
            className={`ef-mono px-4 py-2 text-xs font-bold uppercase ${
              subTab === 'wallet'
                ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
            }`}
          >
            {tr(lang, 'tabWallet')}
          </button>
          <button
            type='button'
            onClick={() => {
              setMsg('')
              setErr('')
              setSubTab('profile')
            }}
            className={`ef-mono border-l border-[var(--ef-rule)] px-4 py-2 text-xs font-bold uppercase ${
              subTab === 'profile'
                ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
            }`}
          >
            {tr(lang, 'tabProfile')}
          </button>
        </div>
      </div>

      {err && (
        <div className='border border-[var(--ef-red)] bg-[var(--ef-red)]/10 px-4 py-2.5 text-xs text-[var(--ef-red)]'>
          {err}
        </div>
      )}
      {msg && (
        <div className='border border-[var(--ef-green)] bg-[var(--ef-green)]/10 px-4 py-2.5 text-xs text-[var(--ef-green)]'>
          {msg}
        </div>
      )}

      {subTab === 'wallet' ? (
        <div className='space-y-6'>
          <div className='grid grid-cols-1 gap-6 lg:grid-cols-12'>
            <div className='ef-panel ef-corner-box p-6 lg:col-span-5'>
              <div className='ef-eyebrow'>CURRENT_BALANCE</div>
              <div className='ef-mono mt-2 text-4xl font-extrabold'>
                {formatQuota(user.quota, quotaPerUnit)}
              </div>
              <div className='mt-4 grid grid-cols-2 gap-3 border-t border-[var(--ef-rule)] pt-4 text-xs'>
                <div>
                  <div className='ef-eyebrow'>USED</div>
                  <div className='ef-mono mt-1 font-bold'>
                    {formatQuota(user.used_quota, quotaPerUnit)}
                  </div>
                </div>
                <div>
                  <div className='ef-eyebrow'>GROUP</div>
                  <div className='ef-mono mt-1 font-bold'>{user.group || 'default'}</div>
                </div>
              </div>
              {topUpLink && (
                <a
                  href={topUpLink}
                  target='_blank'
                  rel='noreferrer'
                  className='ef-btn-outline mt-4 inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs uppercase'
                >
                  <span>{pick(lang, '前往自助充值页', 'Open Top-Up Portal')}</span>
                  <ExternalLink className='size-3.5' />
                </a>
              )}
            </div>

            <form onSubmit={handleRedeem} className='ef-panel p-6 lg:col-span-7'>
              <div className='ef-eyebrow text-[var(--ef-ink)]'>{'// REDEEM_VOUCHER'}</div>
              <p className='mt-2 text-xs text-[var(--ef-ink-2)]'>
                {pick(
                  lang,
                  '输入管理员签发的兑换码即可立即充入可用额度。外模 1 元 = $1.00 美元额度，国模 1 元 = 1.00 元额度。',
                  'Enter a voucher code to top up your balance. Overseas: ¥1 = $1.00 USD; Domestic: ¥1 = ¥1.00 CNY.'
                )}
              </p>
              <div className='mt-4 flex flex-wrap gap-3'>
                <input
                  type='text'
                  className='ef-input ef-mono w-full min-w-0 sm:min-w-[220px] sm:flex-1'
                  placeholder={pick(lang, '输入兑换码...', 'Enter voucher code...')}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
                <button
                  type='submit'
                  disabled={busy}
                  className='ef-btn-signal ef-cut-btn px-6 py-2.5 text-xs uppercase'
                >
                  {busy ? 'REDEEMING...' : tr(lang, 'redeemBtn')}
                </button>
              </div>
            </form>
          </div>

          <form onSubmit={handleSaveAlert} className='ef-panel p-6'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <div className='flex items-center gap-2'>
                <Bell className='size-4 text-[var(--ef-signal)]' />
                <div className='ef-eyebrow text-[var(--ef-ink)]'>
                  {pick(lang, '// LOW_BALANCE_ALERT · 余额预警', '// LOW_BALANCE_ALERT')}
                </div>
              </div>
              <label className='inline-flex cursor-pointer items-center gap-2 text-xs font-bold'>
                <input
                  type='checkbox'
                  checked={alertEnabled}
                  onChange={(e) => setAlertEnabled(e.target.checked)}
                  className='size-4 accent-[var(--ef-signal)]'
                />
                <span>
                  {alertEnabled
                    ? pick(lang, '已开启邮件提醒', 'Email Alert ON')
                    : pick(lang, '已关闭邮件提醒', 'Email Alert OFF')}
                </span>
              </label>
            </div>
            <p className='mt-2 text-xs text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '当余额首次跌破阈值时向邮箱发送一次提醒（默认 $3.00，充值拉回阈值以上后重新生效，不会重复刷屏）。',
                'Sends one email when your balance drops below the threshold (default $3.00). Re-arms after you top up above it.'
              )}
            </p>
            <div className='mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end'>
              <div className='sm:col-span-3'>
                <label className='ef-eyebrow mb-1 block'>
                  {pick(lang, 'THRESHOLD // 预警阈值 ($)', 'THRESHOLD ($)')}
                </label>
                <input
                  type='number'
                  min='0'
                  step='0.5'
                  className='ef-input ef-mono'
                  value={alertThresholdUsd}
                  onChange={(e) => setAlertThresholdUsd(e.target.value)}
                  disabled={!alertEnabled}
                />
              </div>
              <div className='sm:col-span-6'>
                <label className='ef-eyebrow mb-1 block'>
                  {pick(lang, 'NOTIFY_EMAIL // 通知邮箱（留空发注册邮箱）', 'NOTIFY EMAIL (BLANK = ACCOUNT EMAIL)')}
                </label>
                <input
                  type='email'
                  className='ef-input ef-mono'
                  placeholder={user.email || pick(lang, '留空默认发送至注册邮箱', 'Defaults to your account email')}
                  value={alertEmail}
                  onChange={(e) => setAlertEmail(e.target.value)}
                  disabled={!alertEnabled}
                />
              </div>
              <div className='sm:col-span-3'>
                <button
                  type='submit'
                  disabled={alertBusy}
                  className='ef-btn-outline h-10 w-full px-4 text-xs font-bold uppercase hover:border-[var(--ef-signal)]'
                >
                  {alertBusy
                    ? pick(lang, '保存中...', 'SAVING...')
                    : pick(lang, '保存预警设置', 'SAVE ALERT')}
                </button>
              </div>
            </div>
          </form>

          <ContactAdminCard lang={lang} />

          {/* Referral / Affiliate */}
          <div className='ef-panel p-6'>
            <div className='flex flex-wrap items-center justify-between gap-4'>
              <div>
                <div className='ef-eyebrow text-[var(--ef-ink)]'>
                  {pick(lang, '// REFERRAL_PROGRAM · 邀请返利', '// REFERRAL_PROGRAM')}
                </div>
              </div>
              <div className='flex flex-wrap items-center gap-4 text-xs'>
                <div>
                  <div className='ef-eyebrow text-[10px]'>
                    {pick(lang, '已邀请人数', 'INVITED')}
                  </div>
                  <div className='ef-mono font-bold'>{user.aff_count ?? 0}</div>
                </div>
                <div>
                  <div className='ef-eyebrow text-[10px]'>
                    {pick(lang, '待划转奖励', 'PENDING')}
                  </div>
                  <div className='ef-mono font-bold text-[var(--ef-signal)]'>
                    {formatQuota(user.aff_quota ?? 0, quotaPerUnit)}
                  </div>
                </div>
                <div>
                  <div className='ef-eyebrow text-[10px]'>
                    {pick(lang, '累计奖励', 'TOTAL')}
                  </div>
                  <div className='ef-mono font-bold'>
                    {formatQuota(user.aff_history_quota ?? 0, quotaPerUnit)}
                  </div>
                </div>
              </div>
            </div>

            {inviteUrl && (
              <>
                <div className='mt-4 grid gap-3 md:grid-cols-2'>
                  <div>
                    <div className='ef-eyebrow mb-1.5 text-[10px]'>
                      {pick(lang, '我的邀请码', 'MY INVITE CODE')}
                    </div>
                    <div className='flex gap-2'>
                      <input
                        readOnly
                        className='ef-input ef-mono min-w-0 flex-1 opacity-85'
                        value={affCode}
                      />
                      <button
                        type='button'
                        onClick={handleCopyAffCode}
                        className='ef-btn-outline inline-flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs'
                      >
                        {copiedAffCode ? (
                          <Check className='size-3.5 text-[var(--ef-green)]' />
                        ) : (
                          <Copy className='size-3.5' />
                        )}
                        <span>
                          {copiedAffCode
                            ? pick(lang, '已复制', 'Copied')
                            : pick(lang, '复制邀请码', 'Copy Invite Code')}
                        </span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <div className='ef-eyebrow mb-1.5 text-[10px]'>
                      {pick(lang, '邀请链接', 'INVITE LINK')}
                    </div>
                    <div className='flex gap-2'>
                      <input
                        readOnly
                        className='ef-input ef-mono min-w-0 flex-1 opacity-85'
                        value={inviteUrl}
                      />
                      <button
                        type='button'
                        onClick={handleCopyInvite}
                        className='ef-btn-outline inline-flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs'
                      >
                        {copiedAff ? (
                          <Check className='size-3.5 text-[var(--ef-green)]' />
                        ) : (
                          <Copy className='size-3.5' />
                        )}
                        <span>
                          {copiedAff
                            ? pick(lang, '已复制链接', 'Copied')
                            : pick(lang, '复制邀请链接', 'Copy Invite Link')}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
                <div className='mt-4 border border-[var(--ef-green)]/30 bg-[var(--ef-green)]/10 px-4 py-3 text-xs'>
                  <div className='ef-eyebrow text-[var(--ef-green)]'>
                    {pick(lang, '使用说明', 'HOW IT WORKS')}
                  </div>
                  <ol className='mt-2 list-decimal space-y-1 pl-4 text-[var(--ef-ink-2)]'>
                    <li>
                      {pick(lang, '将邀请码或邀请链接分享给新用户。', 'Share your invite code or link with new users.')}
                    </li>
                    <li>
                      {pick(
                        lang,
                        affRatioPct
                          ? `被邀请人充值后，您可获得 ${affRatioPct} 的返利额度。`
                          : '被邀请人充值后，您可获得返利额度。',
                        affRatioPct
                          ? `When an invitee tops up, you earn a ${affRatioPct} rebate.`
                          : 'When an invitee tops up, you earn a rebate.'
                      )}
                    </li>
                    <li>
                      {pick(lang, '返利额度可随时划转至可用余额。', 'Rebate quota can be transferred to your balance at any time.')}
                    </li>
                  </ol>
                </div>
              </>
            )}
          </div>

          {/* Rebate Transfer */}
          <div className='ef-panel p-6'>
            <div className='flex flex-wrap items-center justify-between gap-4'>
              <div>
                <div className='ef-eyebrow text-[var(--ef-ink)]'>
                  {pick(lang, '// REBATE_TRANSFER · 返利额度转余额', '// REBATE_TRANSFER')}
                </div>
                <p className='mt-1 text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '将当前可用返利额度一键转入账户余额。', 'Transfer your available rebate quota to your account balance in one click.')}
                </p>
                {(user.aff_quota ?? 0) > 0 ? (
                  <p className='mt-2 text-xs text-[var(--ef-green)]'>
                    {pick(
                      lang,
                      `当前可转入额度：${formatQuota(user.aff_quota ?? 0, quotaPerUnit)}`,
                      `Transferable now: ${formatQuota(user.aff_quota ?? 0, quotaPerUnit)}`
                    )}
                  </p>
                ) : (
                  <p className='mt-2 text-xs text-[var(--ef-signal)]'>
                    {pick(lang, '当前没有可转入额度', 'No transferable rebate quota right now')}
                  </p>
                )}
              </div>
              <button
                type='button'
                disabled={busy || (user.aff_quota ?? 0) <= 0}
                onClick={() => void handleTransferAff()}
                className='ef-btn-signal ef-cut-sm px-3.5 py-2 text-xs uppercase disabled:cursor-not-allowed disabled:opacity-40'
              >
                {pick(lang, '转入余额', 'Transfer to Balance')}
              </button>
            </div>
          </div>

          {/* Top-up History */}
          <div className='ef-panel overflow-x-auto'>
            <div className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-4 py-3 sm:px-5'>
              <span className='ef-eyebrow text-[var(--ef-ink)]'>
                {pick(lang, '// TOPUP_HISTORY · 充值与兑换记录', '// TOPUP_HISTORY')}
              </span>
            </div>
            {/* Mobile Top-up Cards */}
            <div className='divide-y divide-[var(--ef-rule)] md:hidden'>
              {topups.length === 0 ? (
                <div className='ef-mono px-4 py-8 text-center text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '暂无充值记录', 'No top-up records yet')}
                </div>
              ) : (
                topups.map((t) => (
                  <div key={t.id} className='space-y-1.5 px-4 py-3 text-xs'>
                    <div className='flex items-center justify-between gap-2'>
                      <span className='ef-mono font-extrabold text-[var(--ef-ink)]'>
                        ${Number(t.amount || 0).toFixed(2)}
                      </span>
                      <span className='ef-mono bg-[var(--ef-chip)] px-2 py-0.5 text-[11px] font-bold'>
                        {t.status || 'completed'}
                      </span>
                    </div>
                    <div className='ef-mono flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ef-ink-2)]'>
                      <span>{t.payment_method || 'voucher'}</span>
                      <span>{formatTime(t.create_time)}</span>
                    </div>
                    <div className='ef-mono break-all text-[11px] text-[var(--ef-ink-3)]'>
                      {t.trade_no || `#${t.id}`}
                    </div>
                  </div>
                ))
              )}
            </div>
            <table className='hidden w-full min-w-[540px] text-left text-xs md:table'>
              <thead>
                <tr className='border-b border-[var(--ef-rule)]'>
                  <th className='ef-eyebrow px-4 py-2.5'>{tr(lang, 'colTime')}</th>
                  <th className='ef-eyebrow px-4 py-2.5'>{pick(lang, '订单号', 'TRADE NO')}</th>
                  <th className='ef-eyebrow px-4 py-2.5'>{pick(lang, '方式', 'METHOD')}</th>
                  <th className='ef-eyebrow px-4 py-2.5'>{pick(lang, '额度', 'AMOUNT')}</th>
                  <th className='ef-eyebrow px-4 py-2.5'>{tr(lang, 'colStatus')}</th>
                </tr>
              </thead>
              <tbody className='divide-y divide-[var(--ef-rule)]'>
                {topups.length === 0 ? (
                  <tr>
                    <td colSpan={5} className='ef-mono px-4 py-8 text-center text-[var(--ef-ink-2)]'>
                      {pick(lang, '暂无充值记录', 'No top-up records yet')}
                    </td>
                  </tr>
                ) : (
                  topups.map((t) => (
                    <tr key={t.id} className='hover:bg-[var(--ef-panel-muted)]/60'>
                      <td className='ef-mono px-4 py-2.5 text-[var(--ef-ink-2)]'>
                        {formatTime(t.create_time)}
                      </td>
                      <td className='ef-mono px-4 py-2.5'>{t.trade_no || `#${t.id}`}</td>
                      <td className='ef-mono px-4 py-2.5'>{t.payment_method || 'voucher'}</td>
                      <td className='ef-mono px-4 py-2.5 font-bold'>
                        ${Number(t.amount || 0).toFixed(2)}
                      </td>
                      <td className='ef-mono px-4 py-2.5'>{t.status || 'completed'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className='grid grid-cols-1 gap-6 lg:grid-cols-12'>
          <form onSubmit={handleUpdateProfile} className='ef-panel space-y-4 p-6 lg:col-span-5'>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>{'// OPERATOR_PROFILE'}</div>
            <div>
              <label className='ef-eyebrow mb-1 block'>{tr(lang, 'username')}</label>
              <input
                type='text'
                className='ef-input ef-mono opacity-60'
                value={user.username}
                disabled
              />
            </div>
            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, '显示名称', 'Display Name')}
              </label>
              <input
                type='text'
                className='ef-input'
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className='border-t border-[var(--ef-rule)] pt-4'>
              <div className='ef-eyebrow mb-3'>
                {pick(lang, '修改密码（可选）', 'Change Password (Optional)')}
              </div>
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <input
                  type='password'
                  className='ef-input ef-mono'
                  placeholder={pick(lang, '原密码', 'Current password')}
                  value={originalPassword}
                  onChange={(e) => setOriginalPassword(e.target.value)}
                />
                <input
                  type='password'
                  className='ef-input ef-mono'
                  placeholder={pick(lang, '新密码', 'New password')}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>
            <button
              type='submit'
              disabled={busy}
              className='ef-btn-signal ef-cut-btn px-6 py-2.5 text-xs uppercase'
            >
              {busy ? 'SAVING...' : tr(lang, 'saveChanges')}
            </button>
          </form>

          {/* Active Sessions & 2FA */}
          <div className='space-y-6 lg:col-span-7'>
          <TwoFASection lang={lang} onMessage={setMsg} onError={setErr} />
          <div className='ef-panel'>
            <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-5 py-3'>
              <div className='flex items-center gap-2'>
                <Shield className='size-4 text-[var(--ef-signal)]' />
                <span className='ef-eyebrow text-[var(--ef-ink)]'>
                  {pick(lang, '// ACTIVE_SESSIONS · 在线登录设备', '// ACTIVE_SESSIONS')}
                </span>
              </div>
              {sessions.length > 1 && (
                <button
                  type='button'
                  onClick={() => setConfirmRevokeOthers(true)}
                  className='ef-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[var(--ef-red)]'
                >
                  <LogOut className='size-3.5' />
                  <span>{pick(lang, '下线其他设备', 'Revoke Others')}</span>
                </button>
              )}
            </div>

            <div className='divide-y divide-[var(--ef-rule)]'>
              {sessions.length === 0 ? (
                <div className='ef-mono p-6 text-center text-xs text-[var(--ef-ink-2)]'>
                  {pick(lang, '当前仅存在本机活动会话', 'Only this session is active')}
                </div>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.sid}
                    className='flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs'
                  >
                    <div className='min-w-0 flex-1'>
                      <div className='flex items-center gap-2'>
                        <span className='ef-mono font-bold'>{s.ip || 'Unknown IP'}</span>
                        {s.current && (
                          <span className='ef-mono bg-[var(--ef-green)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-green)]'>
                            {pick(lang, '当前设备', 'CURRENT')}
                          </span>
                        )}
                      </div>
                      <div className='mt-0.5 truncate text-[11px] text-[var(--ef-ink-2)]'>
                        {s.user_agent || 'Browser Session'}
                      </div>
                      {s.last_active_at && (
                        <div className='ef-mono mt-0.5 text-[10px] text-[var(--ef-ink-2)]'>
                          {pick(lang, '最后活跃：', 'Last active: ')}
                          {formatTime(s.last_active_at)}
                        </div>
                      )}
                    </div>
                    {!s.current && (
                      <button
                        type='button'
                        title={pick(lang, '注销此会话', 'Revoke Session')}
                        onClick={() => void handleDeleteSession(s.sid)}
                        className='ef-btn-outline p-1.5 text-[var(--ef-red)]'
                      >
                        <Trash2 className='size-3.5' />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmRevokeOthers}
        lang={lang}
        title={pick(lang, '强制下线其他设备', 'Revoke Other Sessions')}
        message={pick(
          lang,
          '确定立即注销除当前浏览器外的所有其他登录会话？',
          'Immediately sign out all other active sessions except this browser?'
        )}
        onCancel={() => setConfirmRevokeOthers(false)}
        onConfirm={() => void handleRevokeOthers()}
      />
    </div>
  )
}
