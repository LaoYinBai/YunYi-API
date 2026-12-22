import { Check, Copy, KeyRound, ShieldCheck, ShieldOff } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState, type FormEvent } from 'react'

import {
  disable2FA,
  enable2FA,
  fetch2FAStatus,
  requestSecurityProof,
  setup2FA,
  type TwoFASetupPayload,
  type TwoFAStatusData,
} from './api'
import { pick, type Lang } from './i18n'

interface TwoFASectionProps {
  lang: Lang
  onMessage: (msg: string) => void
  onError: (err: string) => void
}

export function TwoFASection({ lang, onMessage, onError }: TwoFASectionProps) {
  const [status, setStatus] = useState<TwoFAStatusData>({ enabled: false })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  // Setup state
  const [passwordInput, setPasswordInput] = useState('')
  const [setupData, setSetupData] = useState<TwoFASetupPayload | null>(null)
  const [totpCode, setTotpCode] = useState('')
  const [copiedSecret, setCopiedSecret] = useState(false)
  const [copiedCodes, setCopiedCodes] = useState(false)

  // Disable state
  const [disableCode, setDisableCode] = useState('')

  const loadStatus = async () => {
    setLoading(true)
    try {
      setStatus(await fetch2FAStatus())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadStatus()
  }, [])

  const handleStartSetup = async (e: FormEvent) => {
    e.preventDefault()
    onMessage('')
    onError('')
    if (!passwordInput) {
      onError(pick(lang, '请输入当前登录密码以核验身份', 'Enter your current password'))
      return
    }
    setBusy(true)
    try {
      const verifyRes = await requestSecurityProof({
        scope: '2fa.setup',
        method: 'password',
        password: passwordInput,
      })
      if (!verifyRes?.success || !verifyRes?.data?.proof_token) {
        onError(verifyRes?.message || pick(lang, '密码校验失败', 'Password verification failed'))
        return
      }
      const setupRes = await setup2FA(verifyRes.data.proof_token as string)
      if (!setupRes?.success || !setupRes?.data?.flow_token) {
        onError(setupRes?.message || pick(lang, '初始化 2FA 失败', 'Failed to initialize 2FA'))
        return
      }
      setSetupData(setupRes.data as TwoFASetupPayload)
      setPasswordInput('')
      setTotpCode('')
    } catch {
      onError(pick(lang, '请求失败，请检查网络或密码', 'Request failed, check your password'))
    } finally {
      setBusy(false)
    }
  }

  const handleEnable = async (e: FormEvent) => {
    e.preventDefault()
    if (!setupData) return
    onMessage('')
    onError('')
    if (!totpCode.trim()) {
      onError(pick(lang, '请输入 6 位动态验证码', 'Enter the 6-digit code'))
      return
    }
    setBusy(true)
    try {
      const res = await enable2FA(setupData.flow_token, totpCode.trim())
      if (!res?.success) {
        onError(res?.message || pick(lang, '验证码错误或已过期', 'Invalid or expired code'))
        return
      }
      setSetupData(null)
      setTotpCode('')
      onMessage(pick(lang, '两步验证（2FA）已启用，请妥善保存备用恢复码', '2FA enabled'))
      await loadStatus()
    } catch {
      onError(pick(lang, '启用失败，请重试', 'Failed to enable 2FA'))
    } finally {
      setBusy(false)
    }
  }

  const handleDisable = async (e: FormEvent) => {
    e.preventDefault()
    onMessage('')
    onError('')
    if (!disableCode.trim()) {
      onError(pick(lang, '请输入当前 6 位动态验证码或备用恢复码', 'Enter your 2FA code'))
      return
    }
    setBusy(true)
    try {
      const verifyRes = await requestSecurityProof({
        scope: '2fa.disable',
        method: '2fa',
        code: disableCode.trim(),
      })
      if (!verifyRes?.success || !verifyRes?.data?.proof_token) {
        onError(verifyRes?.message || pick(lang, '2FA 验证失败', '2FA verification failed'))
        return
      }
      const res = await disable2FA(verifyRes.data.proof_token as string)
      if (!res?.success) {
        onError(res?.message || pick(lang, '关闭 2FA 失败', 'Failed to disable 2FA'))
        return
      }
      setDisableCode('')
      onMessage(pick(lang, '两步验证（2FA）已关闭', '2FA disabled'))
      await loadStatus()
    } catch {
      onError(pick(lang, '关闭失败，请确认验证码是否正确', 'Failed to disable 2FA'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='ef-panel p-6'>
      <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] pb-3'>
        <div className='flex items-center gap-2'>
          <KeyRound className='size-4 text-[var(--ef-signal)]' />
          <span className='ef-eyebrow text-[var(--ef-ink)]'>
            {pick(lang, '// TWO_FACTOR_AUTH · 两步验证 (2FA)', '// TWO_FACTOR_AUTH')}
          </span>
        </div>
        <span
          className={`ef-mono px-2 py-0.5 text-[11px] font-bold ${
            status.enabled
              ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
              : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
          }`}
        >
          {loading ? 'CHECKING...' : status.enabled ? 'ENABLED' : 'DISABLED'}
        </span>
      </div>

      {loading ? (
        <div className='ef-mono py-6 text-center text-xs text-[var(--ef-ink-2)]'>
          LOADING_2FA_STATUS...
        </div>
      ) : status.enabled ? (
        <form onSubmit={handleDisable} className='mt-4 space-y-3'>
          <div className='flex items-center gap-2 text-xs text-[var(--ef-green)]'>
            <ShieldCheck className='size-4 shrink-0' />
            <span>
              {pick(
                lang,
                `账号已开启 TOTP 两步验证${typeof status.backup_codes_remaining === 'number' ? `（剩余备用恢复码：${status.backup_codes_remaining}）` : ''}`,
                `TOTP 2FA is active${typeof status.backup_codes_remaining === 'number' ? ` (${status.backup_codes_remaining} backup codes left)` : ''}`
              )}
            </span>
          </div>
          <div className='flex flex-wrap gap-2'>
            <input
              type='text'
              className='ef-input ef-mono w-full min-w-0 sm:min-w-[200px] sm:flex-1'
              placeholder={pick(lang, '输入 6 位动态码或备用码关闭 2FA', '6-digit code or backup code')}
              value={disableCode}
              onChange={(e) => setDisableCode(e.target.value)}
            />
            <button
              type='submit'
              disabled={busy}
              className='ef-btn-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[var(--ef-red)]'
            >
              <ShieldOff className='size-3.5' />
              <span>{busy ? 'PROCESSING...' : pick(lang, '关闭 2FA', 'Disable 2FA')}</span>
            </button>
          </div>
        </form>
      ) : setupData ? (
        <div className='mt-4 space-y-4'>
          <div className='flex flex-wrap items-start gap-5'>
            <div className='shrink-0 border border-[var(--ef-rule)] bg-white p-2.5'>
              <QRCodeSVG value={setupData.qr_code_data} size={156} />
            </div>
            <div className='w-full min-w-0 space-y-3 text-xs sm:min-w-[220px] sm:flex-1'>
              <p className='text-[var(--ef-ink-2)]'>
                {pick(
                  lang,
                  '请用 Google Authenticator / Bitwarden / Authy 扫描左侧二维码，或手动输入密钥：',
                  'Scan with Google Authenticator / Bitwarden / Authy, or enter secret manually:'
                )}
              </p>
              <div className='flex items-center gap-2'>
                <code className='ef-mono flex-1 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-3 py-2 text-xs break-all select-all'>
                  {setupData.secret}
                </code>
                <button
                  type='button'
                  onClick={() => {
                    void navigator.clipboard?.writeText(setupData.secret)
                    setCopiedSecret(true)
                    window.setTimeout(() => setCopiedSecret(false), 1500)
                  }}
                  className='ef-btn-outline p-2'
                >
                  {copiedSecret ? <Check className='size-3.5 text-[var(--ef-green)]' /> : <Copy className='size-3.5' />}
                </button>
              </div>
              {setupData.backup_codes?.length > 0 && (
                <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 p-3'>
                  <div className='mb-1.5 flex items-center justify-between gap-2'>
                    <span className='ef-eyebrow text-[var(--ef-ink)]'>
                      {pick(lang, '备用恢复码（请离线保存）', 'BACKUP CODES (SAVE NOW)')}
                    </span>
                    <button
                      type='button'
                      onClick={() => {
                        void navigator.clipboard?.writeText(setupData.backup_codes.join('\n'))
                        setCopiedCodes(true)
                        window.setTimeout(() => setCopiedCodes(false), 1500)
                      }}
                      className='ef-btn-outline inline-flex items-center gap-1 px-2 py-1 text-[11px]'
                    >
                      {copiedCodes ? <Check className='size-3 text-[var(--ef-green)]' /> : <Copy className='size-3' />}
                      <span>{copiedCodes ? pick(lang, '已复制', 'Copied') : pick(lang, '复制全部', 'Copy All')}</span>
                    </button>
                  </div>
                  <div className='ef-mono grid grid-cols-2 gap-1 text-[11px] sm:grid-cols-4'>
                    {setupData.backup_codes.map((c) => (
                      <span key={c} className='select-all'>{c}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleEnable} className='flex flex-wrap gap-2 border-t border-[var(--ef-rule)] pt-3'>
            <input
              type='text'
              inputMode='numeric'
              className='ef-input ef-mono w-full min-w-0 sm:min-w-[200px] sm:flex-1'
              placeholder={pick(lang, '输入验证器上的 6 位动态码确认启用', 'Enter 6-digit TOTP code')}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
            />
            <button
              type='submit'
              disabled={busy}
              className='ef-btn-signal ef-cut-sm px-5 py-2 text-xs uppercase'
            >
              {busy ? 'VERIFYING...' : pick(lang, '确认启用 2FA', 'Enable 2FA')}
            </button>
            <button
              type='button'
              onClick={() => {
                setSetupData(null)
                setTotpCode('')
              }}
              className='ef-btn-outline px-4 py-2 text-xs'
            >
              {pick(lang, '取消', 'Cancel')}
            </button>
          </form>
        </div>
      ) : (
        <form onSubmit={handleStartSetup} className='mt-4 space-y-3'>
          <p className='text-xs text-[var(--ef-ink-2)]'>
            {pick(
              lang,
              '建议管理员和常用账号开启 TOTP 两步验证（支持 Google Authenticator / Authy / Bitwarden）。',
              'Enable TOTP 2FA (Google Authenticator / Authy / Bitwarden) to protect your account.'
            )}
          </p>
          <div className='flex flex-wrap gap-2'>
            <input
              type='password'
              className='ef-input ef-mono w-full min-w-0 sm:min-w-[200px] sm:flex-1'
              placeholder={pick(lang, '输入当前登录密码以开始绑定', 'Current password to begin setup')}
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
            />
            <button
              type='submit'
              disabled={busy}
              className='ef-btn-signal ef-cut-sm px-5 py-2 text-xs uppercase'
            >
              {busy ? 'VERIFYING...' : pick(lang, '开始绑定 2FA', 'Set Up 2FA')}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
