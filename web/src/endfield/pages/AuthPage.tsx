import { AlertCircle, ArrowLeft, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import {
  loginUser,
  registerUser,
  resetPasswordWithToken,
  sendEmailVerificationCode,
  sendPasswordResetEmail,
  submitSetup,
  verify2FALogin,
  type SystemStatus,
} from '../api'
import brandLogo from '../brand-logo.png'
import { BannedAccountModal } from '../ContactAdminCard'
import { pick, tr, type Lang } from '../i18n'

interface AuthPageProps {
  mode: 'login' | 'register' | 'setup' | 'reset'
  status: SystemStatus
  lang: Lang
  onSuccess: (nextPath: string) => Promise<void>
  onNavigate: (path: string) => void
}

const PAGER_ITEMS = [
  { code: '01', label: 'UNIFIED_PROTOCOL', value: '/v1/*' },
  { code: '02', label: 'TOKEN_QUOTA', value: 'REALTIME_METERING' },
  { code: '03', label: 'CHANNEL_ROUTING', value: 'AUTO_FAILOVER' },
] as const

const isDefiniteBannedMessage = (msg: string): boolean => {
  const trimmed = msg.trim()
  if (/incorrect|wrong|invalid|用户名或密码/i.test(trimmed)) return false
  return (
    /^(user has been banned|account has been (banned|disabled))/i.test(trimmed) ||
    /已被封禁|已被禁用/.test(trimmed)
  )
}

export function AuthPage({ mode, status, lang, onSuccess, onNavigate }: AuthPageProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [email, setEmail] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [agreedTermsAndAge, setAgreedTermsAndAge] = useState(false)
  const [agreedCrossBorder, setAgreedCrossBorder] = useState(false)
  const [isSendingCode, setIsSendingCode] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [affCode, setAffCode] = useState(() =>
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('aff') || ''
      : ''
  )
  const [resetEmail, setResetEmail] = useState(() =>
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('email') || ''
      : ''
  )
  const [resetToken] = useState(() =>
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('token') || ''
      : ''
  )
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [resetConfirmPassword, setResetConfirmPassword] = useState('')
  const [resetDone, setResetDone] = useState(false)
  const [twoFAFlowToken, setTwoFAFlowToken] = useState('')
  const [twoFACode, setTwoFACode] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [bannedOpen, setBannedOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [pagerIdx, setPagerIdx] = useState(0)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const turnstileBoxRef = useRef<HTMLDivElement>(null)
  const turnstileWidgetIdRef = useRef<string | null>(null)

  const turnstileEnabled =
    mode !== 'setup' &&
    !(mode === 'reset' && Boolean(resetToken)) &&
    !twoFAFlowToken &&
    Boolean(status.turnstile_check) &&
    Boolean(status.turnstile_site_key)

  const emailVerificationRequired =
    mode === 'register' && Boolean(status.email_verification)

  // 30s resend countdown for the email verification code
  useEffect(() => {
    if (secondsLeft <= 0) return
    const timer = window.setInterval(
      () => setSecondsLeft((s) => Math.max(0, s - 1)),
      1000
    )
    return () => window.clearInterval(timer)
  }, [secondsLeft])

  const handleSendVerificationCode = async () => {
    if (!email.trim()) {
      setError(pick(lang, '请先输入邮箱', 'Please enter your email first'))
      return
    }
    if (turnstileEnabled && !turnstileToken) {
      setError(pick(lang, '请先完成人机安全验证', 'Please complete the security check'))
      return
    }
    setIsSendingCode(true)
    try {
      const res = await sendEmailVerificationCode(email.trim(), turnstileToken)
      if (res?.success) {
        setSecondsLeft(30)
        setNotice(pick(lang, '验证码已发送，请查收邮箱', 'Verification code sent, check your inbox'))
        return
      }
      setError(res?.message || pick(lang, '验证码发送失败', 'Failed to send verification code'))
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        pick(lang, '验证码发送失败', 'Failed to send verification code')
      setError(msg)
    } finally {
      setIsSendingCode(false)
    }
  }

  useEffect(() => {
    if (!turnstileEnabled || !status.turnstile_site_key) return
    let cancelled = false

    const renderWidget = () => {
      if (cancelled || !turnstileBoxRef.current) return
      const win = window as unknown as {
        turnstile?: {
          render: (
            el: HTMLElement,
            opts: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void }
          ) => string
          remove: (id: string) => void
          reset: (id: string) => void
        }
      }
      if (!win.turnstile) return
      if (turnstileWidgetIdRef.current) {
        try {
          win.turnstile.remove(turnstileWidgetIdRef.current)
        } catch {
          // ignore
        }
      }
      turnstileWidgetIdRef.current = win.turnstile.render(turnstileBoxRef.current, {
        sitekey: status.turnstile_site_key!,
        callback: (token: string) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
      })
    }

    const existing = document.getElementById('cf-turnstile-script') as HTMLScriptElement | null
    if (existing) {
      renderWidget()
    } else {
      const script = document.createElement('script')
      script.id = 'cf-turnstile-script'
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.onload = renderWidget
      document.head.appendChild(script)
    }

    return () => {
      cancelled = true
      const win = window as unknown as { turnstile?: { remove: (id: string) => void } }
      if (turnstileWidgetIdRef.current && win.turnstile) {
        try {
          win.turnstile.remove(turnstileWidgetIdRef.current)
        } catch {
          // ignore
        }
        turnstileWidgetIdRef.current = null
      }
    }
  }, [turnstileEnabled, status.turnstile_site_key, mode])

  const systemName =
    status.system_name && status.system_name !== 'New API'
      ? status.system_name
      : '云驿 · YUNYI API'

  // Auto-cycle bottom-left protocol pager every 4s
  useEffect(() => {
    const timer = window.setInterval(() => {
      setPagerIdx((i) => (i + 1) % PAGER_ITEMS.length)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  // 60fps Endfield orbital precision dial + scanline sweep canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches
    if (reducedMotion || coarsePointer) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let mx = 0.5
    let my = 0.5
    let cx = 0.5
    let cy = 0.5

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        mx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
        my = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w > 0 && h > 0) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove, { passive: true })

    const start = performance.now()
    const draw = (now: number) => {
      const t = (now - start) / 1000
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w === 0 || h === 0) {
        raf = requestAnimationFrame(draw)
        return
      }

      cx += (mx - cx) * 0.06
      cy += (my - cy) * 0.06

      ctx.clearRect(0, 0, w, h)

      // Orbital center offset slightly right/up with gentle pointer parallax
      const ox = w * 0.62 + (cx - 0.5) * -28
      const oy = h * 0.44 + (cy - 0.5) * -22
      const baseR = Math.min(w, h) * 0.38

      // 1. Outer dashed ring (slow CW)
      ctx.save()
      ctx.translate(ox, oy)
      ctx.rotate(t * 0.06)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
      ctx.lineWidth = 1
      ctx.setLineDash([4, 8])
      ctx.beginPath()
      ctx.arc(0, 0, baseR * 1.15, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      // 2. Precision tick ring (CCW)
      ctx.save()
      ctx.translate(ox, oy)
      ctx.rotate(-t * 0.09)
      for (let i = 0; i < 72; i++) {
        const angle = (i / 72) * Math.PI * 2
        const major = i % 6 === 0
        const r1 = baseR * (major ? 0.88 : 0.93)
        const r2 = baseR * 0.97
        ctx.strokeStyle = major
          ? 'rgba(255, 250, 0, 0.38)'
          : 'rgba(255, 255, 255, 0.14)'
        ctx.lineWidth = major ? 1.5 : 1
        ctx.beginPath()
        ctx.moveTo(Math.cos(angle) * r1, Math.sin(angle) * r1)
        ctx.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2)
        ctx.stroke()
      }
      ctx.restore()

      // 3. Inner arc + rotating vernier sweep
      ctx.save()
      ctx.translate(ox, oy)
      ctx.rotate(t * 0.24)
      ctx.strokeStyle = 'rgba(255, 250, 0, 0.45)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(0, 0, baseR * 0.62, -0.4, 0.9)
      ctx.stroke()

      ctx.strokeStyle = 'rgba(0, 255, 162, 0.28)'
      ctx.beginPath()
      ctx.arc(0, 0, baseR * 0.62, Math.PI - 0.3, Math.PI + 0.6)
      ctx.stroke()

      // Sweep ray
      const grad = ctx.createLinearGradient(0, 0, baseR * 0.95, 0)
      grad.addColorStop(0, 'rgba(255, 250, 0, 0.22)')
      grad.addColorStop(1, 'rgba(255, 250, 0, 0)')
      ctx.strokeStyle = grad
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(baseR * 0.95, 0)
      ctx.stroke()
      ctx.restore()

      // 4. Center crosshair
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(ox - 12, oy)
      ctx.lineTo(ox + 12, oy)
      ctx.moveTo(ox, oy - 12)
      ctx.lineTo(ox, oy + 12)
      ctx.stroke()

      // 5. Horizontal scanline wave looping top-to-bottom
      const scanY = ((t * 46) % (h + 80)) - 40
      const scanGrad = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 2)
      scanGrad.addColorStop(0, 'rgba(255, 250, 0, 0)')
      scanGrad.addColorStop(1, 'rgba(255, 250, 0, 0.08)')
      ctx.fillStyle = scanGrad
      ctx.fillRect(0, scanY - 30, w, 32)
      ctx.fillStyle = 'rgba(255, 250, 0, 0.22)'
      ctx.fillRect(0, scanY, w, 1)

      raf = requestAnimationFrame(draw)
    }

    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')

    if (twoFAFlowToken) {
      if (!twoFACode.trim()) {
        setError(pick(lang, '请输入 6 位动态验证码或备用恢复码', 'Enter your 2FA code'))
        return
      }
      setLoading(true)
      try {
        const res = await verify2FALogin(twoFAFlowToken, twoFACode.trim())
        if (!res?.success) {
          setError(res?.message || pick(lang, '验证码错误或已过期', 'Invalid or expired code'))
          return
        }
        await onSuccess('/dashboard')
      } catch {
        setError(pick(lang, '2FA 验证失败，请重试', '2FA verification failed'))
      } finally {
        setLoading(false)
      }
      return
    }

    if (mode === 'reset') {
      if (resetToken && resetEmail.trim()) {
        if (resetNewPassword.length < 8 || resetNewPassword.length > 128) {
          setError(pick(lang, '新密码长度需在 8 到 128 位之间', 'Password must be 8–128 characters'))
          return
        }
        if (resetNewPassword !== resetConfirmPassword) {
          setError(pick(lang, '两次输入的新密码不一致', 'Passwords do not match'))
          return
        }
        setLoading(true)
        try {
          const res = await resetPasswordWithToken(
            resetEmail.trim(),
            resetToken,
            resetNewPassword,
            resetConfirmPassword
          )
          if (!res?.success) {
            setError(res?.message || pick(lang, '重置链接无效或已过期', 'Reset link invalid or expired'))
            return
          }
          setResetDone(true)
          setResetNewPassword('')
          setResetConfirmPassword('')
          setNotice(
            pick(lang, '密码已重置成功！请返回登录并使用新密码登录。', 'Password updated! Sign in with your new password.')
          )
        } catch {
          setError(pick(lang, '重置失败，请重新申请重置邮件', 'Reset failed, request a new link'))
        } finally {
          setLoading(false)
        }
        return
      }
      if (!resetEmail.trim()) {
        setError(pick(lang, '请输入注册邮箱', 'Please enter your email'))
        return
      }
      if (turnstileEnabled && !turnstileToken) {
        setError(pick(lang, '请先完成人机安全验证', 'Please complete the security check'))
        return
      }
      setLoading(true)
      try {
        const res = await sendPasswordResetEmail(resetEmail.trim(), turnstileToken)
        if (!res?.success) {
          setError(res?.message || pick(lang, '发送失败，请稍后重试', 'Failed to send reset email'))
          return
        }
        setNotice(
          pick(
            lang,
            '如果该邮箱已注册，我们已发送密码重置链接，请查收邮箱（含垃圾箱）。',
            'If this email is registered, a password reset link has been sent.'
          )
        )
      } catch {
        setError(pick(lang, '发送失败，请稍后重试', 'Failed to send reset email'))
      } finally {
        setLoading(false)
      }
      return
    }

    if (mode === 'register') {
      if (!email.trim()) {
        setError(pick(lang, '请先输入邮箱', 'Please enter your email first'))
        return
      }
      if (emailVerificationRequired && !verificationCode.trim()) {
        setError(pick(lang, '请输入邮箱验证码', 'Please enter the email verification code'))
        return
      }
      if (!password) {
        setError(pick(lang, '请输入密码', 'Please enter your password'))
        return
      }
    } else if (!username.trim() || !password) {
      setError(pick(lang, '请输入用户名和密码', 'Please enter username and password'))
      return
    }
    if ((mode === 'register' || mode === 'setup') && password !== confirmPassword) {
      setError(pick(lang, '两次输入的密码不一致', 'Passwords do not match'))
      return
    }
    if (turnstileEnabled && !turnstileToken) {
      setError(pick(lang, '请先完成人机安全验证', 'Please complete the security check'))
      return
    }

    setLoading(true)
    try {
      if (mode === 'setup') {
        const res = await submitSetup({
          username: username.trim(),
          password,
          confirmPassword,
        })
        if (!res?.success) {
          setError(res?.message || pick(lang, '初始化失败', 'Setup failed'))
          return
        }
        setNotice(
          pick(lang, '系统初始化完成，正在跳转登录...', 'Setup complete, redirecting to sign in...')
        )
        window.setTimeout(() => onNavigate('/sign-in'), 800)
        return
      }

      if (mode === 'register') {
        if (!agreedTermsAndAge) {
          setError(
            pick(
              lang,
              '请先勾选确认年满 18 周岁，并已阅读同意《用户服务协议》《隐私政策》及《服务免责声明》',
              'Please confirm you are 18+ and agree to the Terms, Privacy Policy, and Disclaimer'
            )
          )
          return
        }
        // No username is collected: the server derives it from the email
        // local part. Login after registration uses the email, which the
        // server accepts as a login identifier.
        const res = await registerUser(
          '',
          password,
          email.trim(),
          affCode.trim(),
          turnstileToken,
          verificationCode.trim(),
          {
            terms_agreed: true,
            privacy_agreed: true,
            age_confirmed: true,
            cross_border_agreed: agreedCrossBorder,
          }
        )
        if (!res?.success) {
          setError(res?.message || pick(lang, '注册失败', 'Registration failed'))
          return
        }
        setNotice(pick(lang, '注册成功，正在自动登录...', 'Registered, signing in...'))
        const loginRes = await loginUser(email.trim(), password, turnstileToken)
        if (loginRes?.success) {
          await onSuccess('/dashboard')
        } else {
          onNavigate('/sign-in')
        }
        return
      }

      if (!agreedTermsAndAge) {
        setError(
          pick(
            lang,
            '请先勾选确认年满 18 周岁，并已阅读同意《用户服务协议》《隐私政策》及《服务免责声明》',
            'Please confirm you are 18+ and agree to the Terms, Privacy Policy, and Disclaimer'
          )
        )
        return
      }
      const res = await loginUser(username.trim(), password, turnstileToken, {
        terms_agreed: true,
        privacy_agreed: true,
        age_confirmed: true,
        cross_border_agreed: agreedCrossBorder,
      })
      if (!res?.success) {
        const msg = res?.message || pick(lang, '用户名或密码错误', 'Invalid username or password')
        if (isDefiniteBannedMessage(msg)) {
          setBannedOpen(true)
        }
        setError(msg)
        return
      }
      if (res?.data?.require_verification && res?.data?.flow_token) {
        setTwoFAFlowToken(String(res.data.flow_token))
        setNotice(pick(lang, '该账号已开启两步验证，请输入 6 位动态验证码。', 'Enter your 6-digit 2FA code to complete sign-in.'))
        return
      }
      await onSuccess('/dashboard')
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        pick(lang, '请求失败，请检查网络连接', 'Request failed, check network connection')
      if (isDefiniteBannedMessage(msg)) {
        setBannedOpen(true)
      }
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const titleMap = {
    login: twoFAFlowToken ? pick(lang, '两步验证', 'Two-Factor Check') : tr(lang, 'authLogin'),
    register: tr(lang, 'authRegister'),
    setup: tr(lang, 'authSetup'),
    reset: pick(lang, '找回密码', 'Reset Password'),
  }

  const eyebrowMap = {
    login: twoFAFlowToken ? '// AUTH · 2FA_VERIFY' : '// AUTH · SIGN_IN',
    register: '// AUTH · REGISTER',
    setup: '// AUTH · SETUP',
    reset: '// AUTH · PASSWORD_RESET',
  }

  const activePager = PAGER_ITEMS[pagerIdx]

  let sendCodeLabel = tr(lang, 'sendCode')
  if (isSendingCode) {
    sendCodeLabel = tr(lang, 'processing')
  } else if (secondsLeft > 0) {
    sendCodeLabel = pick(lang, `重新发送 (${secondsLeft}s)`, `Resend (${secondsLeft}s)`)
  }

  return (
    <div className='grid min-h-[calc(100vh-52px)] grid-cols-1 lg:grid-cols-12'>
      {/* Left Endfield Orbital Canvas Showcase */}
      <div className='relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-[#121317] p-10 text-[#ededed] lg:col-span-6 lg:flex xl:p-12'>
        {/* 60fps Orbital Dial + Scanline Canvas */}
        <canvas
          ref={canvasRef}
          aria-hidden='true'
          className='pointer-events-none absolute inset-0 h-full w-full'
        />

        {/* Giant Marquee Ghost Typography */}
        <div
          aria-hidden='true'
          className='pointer-events-none absolute inset-x-0 top-20 overflow-hidden select-none opacity-[0.06]'
        >
          <div className='ef-marquee-track ef-mono text-[6.5rem] leading-none font-black tracking-tighter text-transparent'>
            <span className='pr-16' style={{ WebkitTextStroke: '1.5px #ffffff' }}>
              {'YUNYI // RELAY_POST · UNIFIED_GATEWAY //'}
            </span>
            <span className='pr-16' style={{ WebkitTextStroke: '1.5px #ffffff' }}>
              {'YUNYI // RELAY_POST · UNIFIED_GATEWAY //'}
            </span>
          </div>
        </div>

        {/* Top Status Line */}
        <div className='relative z-10 flex items-center justify-between border-b border-white/10 pb-4'>
          <span className='ef-mono text-xs tracking-widest text-[#a3a3a3] uppercase'>
            {`// ${systemName.toUpperCase()}`}
          </span>
          <span className='ef-mono flex items-center gap-2 text-xs text-[#00ffa2]'>
            <span className='inline-block size-2 bg-[#00ffa2]' />
            NODE_ONLINE
          </span>
        </div>

        {/* Center Facility Title */}
        <div className='relative z-10 my-auto max-w-lg space-y-5'>
          <div className='flex items-center gap-3'>
            <img
              src={brandLogo}
              alt='YUNYI API'
              className='size-14 shrink-0 object-contain'
            />
            <div className='h-1.5 w-12 bg-[#fffa00]' />
          </div>
          <h2 className='ef-mono text-4xl leading-tight font-extrabold tracking-tight text-white xl:text-5xl'>
            YUNYI API
          </h2>
          <p className='text-base leading-relaxed text-[#a3a3a3]'>
            {tr(lang, 'authSub')}
          </p>
        </div>

        {/* Bottom-Left Endfield Pager */}
        <div className='relative z-10 flex items-center justify-between gap-4 border border-white/10 bg-[#0d0e11]/90 px-4 py-3'>
          <div className='min-w-0 flex-1'>
            <div className='ef-mono flex items-center gap-2.5 text-xs'>
              <span className='font-bold text-[#fffa00]'>{activePager.code} / 03</span>
              <span className='text-[#525252]'>·</span>
              <span className='truncate font-semibold text-white'>{activePager.label}</span>
              <span className='text-[#525252]'>·</span>
              <span className='truncate text-[#a3a3a3]'>{activePager.value}</span>
            </div>
            <div className='mt-2 h-0.5 w-full bg-white/10'>
              <div key={pagerIdx} className='ef-pager-bar h-full w-full bg-[#fffa00]' />
            </div>
          </div>
          <div className='flex shrink-0 items-center gap-1'>
            <button
              type='button'
              aria-label='Previous'
              onClick={() =>
                setPagerIdx((i) => (i - 1 + PAGER_ITEMS.length) % PAGER_ITEMS.length)
              }
              className='flex size-7 items-center justify-center border border-white/15 bg-white/5 text-[#a3a3a3] hover:text-white'
            >
              <ChevronLeft className='size-3.5' />
            </button>
            <button
              type='button'
              aria-label='Next'
              onClick={() => setPagerIdx((i) => (i + 1) % PAGER_ITEMS.length)}
              className='flex size-7 items-center justify-center border border-white/15 bg-white/5 text-[#a3a3a3] hover:text-white'
            >
              <ChevronRight className='size-3.5' />
            </button>
          </div>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className='relative z-10 flex items-center justify-center px-2.5 py-5 sm:px-8 sm:py-10 lg:col-span-6'>
        <div className='ef-cut-panel ef-panel ef-assemble w-full max-w-[440px] shadow-xl'>
          <div className='h-1 w-full bg-[var(--ef-signal)]' />
          <div className='flex items-center justify-between gap-2 border-b border-[var(--ef-rule)] px-4 py-2.5 sm:px-6 sm:py-3'>
            <span className='ef-eyebrow text-[var(--ef-ink)]'>{eyebrowMap[mode]}</span>
            <button
              type='button'
              onClick={() => onNavigate('/')}
              className='ef-mono inline-flex items-center gap-1 text-xs text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
            >
              <ArrowLeft className='size-3.5' />
              <span>{tr(lang, 'backHome')}</span>
            </button>
          </div>

          <div className='p-4 sm:p-8'>
            <h1 className='text-xl font-extrabold tracking-tight sm:text-2xl'>{titleMap[mode]}</h1>

            {error && (
              <div className='mt-4 flex items-start gap-2 border border-[var(--ef-red)] bg-[var(--ef-red)]/10 p-3 text-xs text-[var(--ef-red)]'>
                <AlertCircle className='mt-0.5 size-4 shrink-0' />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className='mt-4 flex items-start gap-2 border border-[var(--ef-green)] bg-[var(--ef-green)]/10 p-3 text-xs text-[var(--ef-green)]'>
                <ShieldCheck className='mt-0.5 size-4 shrink-0' />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className='mt-4 space-y-3.5 sm:mt-6 sm:space-y-4'>
              {twoFAFlowToken ? (
                <div>
                  <label className='ef-eyebrow mb-1.5 block'>
                    {pick(lang, '2FA 动态验证码 / 备用恢复码', '2FA / BACKUP CODE')}
                  </label>
                  <input
                    type='text'
                    inputMode='numeric'
                    className='ef-input ef-mono'
                    value={twoFACode}
                    onChange={(e) => setTwoFACode(e.target.value)}
                    placeholder='123456'
                    autoComplete='one-time-code'
                  />
                </div>
              ) : mode === 'reset' ? (
                <>
                  <div>
                    <label className='ef-eyebrow mb-1.5 block'>{tr(lang, 'email')}</label>
                    <input
                      type='email'
                      className='ef-input ef-mono'
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder='name@example.com'
                      autoComplete='email'
                      disabled={Boolean(resetToken)}
                    />
                  </div>
                  {resetToken && !resetDone && (
                    <>
                      <div>
                        <label className='ef-eyebrow mb-1.5 block'>
                          {pick(lang, '新密码', 'NEW PASSWORD')}
                        </label>
                        <input
                          type='password'
                          className='ef-input ef-mono'
                          value={resetNewPassword}
                          onChange={(e) => setResetNewPassword(e.target.value)}
                          placeholder={pick(lang, '请输入新密码（至少 8 位）', 'At least 8 characters')}
                          autoComplete='new-password'
                          minLength={8}
                          maxLength={128}
                        />
                      </div>
                      <div>
                        <label className='ef-eyebrow mb-1.5 block'>
                          {pick(lang, '确认新密码', 'CONFIRM NEW PASSWORD')}
                        </label>
                        <input
                          type='password'
                          className='ef-input ef-mono'
                          value={resetConfirmPassword}
                          onChange={(e) => setResetConfirmPassword(e.target.value)}
                          placeholder={pick(lang, '请再次输入新密码', 'Re-enter your new password')}
                          autoComplete='new-password'
                          minLength={8}
                          maxLength={128}
                        />
                      </div>
                    </>
                  )}
                </>
              ) : mode !== 'register' && (
                <div>
                  <label className='ef-eyebrow mb-1.5 block'>{tr(lang, 'username')}</label>
                  <input
                    type='text'
                    className='ef-input ef-mono'
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={tr(lang, 'username')}
                    autoComplete='username'
                  />
                </div>
              )}

              {!twoFAFlowToken && mode === 'register' && (
                <div>
                  <label className='ef-eyebrow mb-1.5 block'>{tr(lang, 'email')}</label>
                  <input
                    type='email'
                    className='ef-input ef-mono'
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder='name@example.com'
                    autoComplete='email'
                  />
                </div>
              )}

              {mode === 'register' && emailVerificationRequired && (
                <div>
                  <label className='ef-eyebrow mb-1.5 block'>
                    {tr(lang, 'verificationCode')}
                  </label>
                  <div className='flex gap-2'>
                    <input
                      type='text'
                      inputMode='numeric'
                      maxLength={6}
                      className='ef-input ef-mono min-w-0 flex-1'
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                      placeholder={tr(lang, 'verificationCode')}
                      autoComplete='one-time-code'
                    />
                    <button
                      type='button'
                      disabled={isSendingCode || secondsLeft > 0 || !email.trim()}
                      onClick={handleSendVerificationCode}
                      className='ef-mono shrink-0 border border-white/15 bg-white/5 px-3 text-xs text-[var(--ef-ink)] hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50'
                    >
                      {sendCodeLabel}
                    </button>
                  </div>
                </div>
              )}

              {!twoFAFlowToken && mode !== 'reset' && (
                <div>
                  <label className='ef-eyebrow mb-1.5 block'>{tr(lang, 'password')}</label>
                  <input
                    type='password'
                    className='ef-input ef-mono'
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tr(lang, 'password')}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  />
                </div>
              )}

              {!twoFAFlowToken && (mode === 'register' || mode === 'setup') && (
                <div>
                  <label className='ef-eyebrow mb-1.5 block'>{tr(lang, 'confirmPassword')}</label>
                  <input
                    type='password'
                    className='ef-input ef-mono'
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={tr(lang, 'confirmPassword')}
                    autoComplete='new-password'
                  />
                </div>
              )}

              {!twoFAFlowToken && mode === 'register' && (
                <div>
                  <label className='ef-eyebrow mb-1.5 block'>
                    {pick(lang, '邀请码（可选）', 'Invite Code (Optional)')}
                  </label>
                  <input
                    type='text'
                    className='ef-input ef-mono'
                    value={affCode}
                    onChange={(e) => setAffCode(e.target.value)}
                    placeholder={pick(lang, '如有邀请码可填写', 'Optional referral code')}
                  />
                </div>
              )}

              {!twoFAFlowToken && (mode === 'register' || mode === 'login') && (
                <div className='space-y-2.5 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-3 text-[11px] leading-relaxed text-[var(--ef-ink-2)]'>
                  <label className='flex cursor-pointer items-start gap-2'>
                    <input
                      type='checkbox'
                      checked={agreedTermsAndAge}
                      onChange={(e) => setAgreedTermsAndAge(e.target.checked)}
                      className='mt-0.5 size-3.5 shrink-0 accent-[var(--ef-signal)]'
                    />
                    <span>
                      {pick(lang, '我已年满 18 周岁，并已阅读且同意 ', 'I confirm I am 18+ and agree to the ')}
                      <a
                        href='/terms'
                        target='_blank'
                        rel='noopener noreferrer'
                        className='font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
                      >
                        {pick(lang, '《用户服务协议》', 'Terms')}
                      </a>
                      {'、'}
                      <a
                        href='/privacy'
                        target='_blank'
                        rel='noopener noreferrer'
                        className='font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
                      >
                        {pick(lang, '《隐私政策》', 'Privacy Policy')}
                      </a>
                      {pick(lang, ' 与 ', ' and ')}
                      <a
                        href='/disclaimer'
                        target='_blank'
                        rel='noopener noreferrer'
                        className='font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
                      >
                        {pick(lang, '《服务免责声明》', 'Disclaimer')}
                      </a>
                      {pick(
                        lang,
                        '（请重点关注免责、限责、计费及退款条款）。',
                        ' (please note liability, billing, and refund clauses).'
                      )}
                    </span>
                  </label>
                  <label className='flex cursor-pointer items-start gap-2 border-t border-[var(--ef-rule)] pt-2'>
                    <input
                      type='checkbox'
                      checked={agreedCrossBorder}
                      onChange={(e) => setAgreedCrossBorder(e.target.checked)}
                      className='mt-0.5 size-3.5 shrink-0 accent-[var(--ef-signal)]'
                    />
                    <span>
                      <span className='ef-mono mr-1 border border-[var(--ef-orange)]/50 bg-[var(--ef-orange)]/10 px-1 py-0.5 text-[10px] font-bold text-[var(--ef-orange)]'>
                        {pick(lang, '单独同意', 'SEPARATE')}
                      </span>
                      {pick(
                        lang,
                        '（可选，独立授权）我已知悉并同意：为完成模型推理，请求内容可能跨境传输至中国香港及境外上游服务商（详见《隐私政策》第六、七节）。',
                        '(Optional separate consent) I consent to cross-border transfer of request payloads to Hong Kong and overseas upstream providers.'
                      )}
                    </span>
                  </label>
                </div>
              )}

              {turnstileEnabled && (
                <div className='pt-1'>
                  <div ref={turnstileBoxRef} />
                </div>
              )}

              <button
                type='submit'
                disabled={loading || (mode === 'reset' && resetDone)}
                className='ef-btn-signal ef-cut-btn mt-2 h-11 w-full text-sm tracking-wider uppercase'
              >
                {loading
                  ? tr(lang, 'processing')
                  : twoFAFlowToken
                    ? pick(lang, '验证并登录', 'Verify & Sign In')
                    : mode === 'reset'
                      ? resetDone
                        ? pick(lang, '密码已重置', 'Password Updated')
                        : resetToken
                          ? pick(lang, '确认重置密码', 'Confirm Reset')
                          : pick(lang, '发送重置邮件', 'Send Reset Link')
                      : mode === 'setup'
                        ? tr(lang, 'setupBtn')
                        : mode === 'register'
                          ? tr(lang, 'registerBtn')
                          : tr(lang, 'signIn')}
              </button>
              {twoFAFlowToken && (
                <button
                  type='button'
                  onClick={() => {
                    setTwoFAFlowToken('')
                    setTwoFACode('')
                    setError('')
                    setNotice('')
                  }}
                  className='ef-btn-outline h-10 w-full text-xs uppercase'
                >
                  {pick(lang, '返回账号密码登录', 'Back to Password Login')}
                </button>
              )}
            </form>

            {mode !== 'setup' && !twoFAFlowToken && (
              <div className='mt-6 border-t border-[var(--ef-rule)] pt-4 text-center text-xs text-[var(--ef-ink-2)]'>
                {mode === 'login' ? (
                  <div className='flex flex-wrap items-center justify-center gap-x-4 gap-y-2'>
                    <span>
                      {tr(lang, 'noAccount')}{' '}
                      <button
                        type='button'
                        onClick={() => onNavigate('/sign-up')}
                        className='font-bold text-[var(--ef-ink)] underline underline-offset-4'
                      >
                        {tr(lang, 'registerNow')}
                      </button>
                    </span>
                    <button
                      type='button'
                      onClick={() => {
                        const prefill = username.trim().includes('@')
                          ? `?email=${encodeURIComponent(username.trim())}`
                          : ''
                        onNavigate(`/user/reset${prefill}`)
                      }}
                      className='font-semibold text-[var(--ef-ink-2)] underline underline-offset-4 hover:text-[var(--ef-ink)]'
                    >
                      {pick(lang, '忘记密码？', 'Forgot password?')}
                    </button>
                  </div>
                ) : (
                  <>
                    {tr(lang, 'hasAccount')}{' '}
                    <button
                      type='button'
                      onClick={() => onNavigate('/sign-in')}
                      className='font-bold text-[var(--ef-ink)] underline underline-offset-4'
                    >
                      {tr(lang, 'backLogin')}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <BannedAccountModal
        open={bannedOpen}
        lang={lang}
        contactEmail={status.contact_email}
        onClose={() => setBannedOpen(false)}
      />
    </div>
  )
}
