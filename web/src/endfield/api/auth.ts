import {
  api,
  applyAuthBundle,
  bootstrapAuthentication,
  clearAuthentication,
  resolveAuthentication,
} from '@/lib/api'

import { isYunYiMobileAppShell, notifyAppShellAuthChanged } from '../clientEnv'
import type { SessionItem, SystemStatus, TwoFAStatusData, UserInfo } from './types'

export async function fetchStatus(): Promise<SystemStatus> {
  const res = await api.get('/api/status', { skipErrorHandler: true })
  return (res.data?.data ?? {}) as SystemStatus
}

export async function fetchNotice(): Promise<string> {
  try {
    const res = await api.get('/api/notice', { skipErrorHandler: true })
    return typeof res.data?.data === 'string' ? res.data.data : ''
  } catch {
    return ''
  }
}

export async function submitSetup(payload: {
  username: string
  password: string
  confirmPassword: string
  self_use_mode_enabled?: boolean
  demo_site_enabled?: boolean
}) {
  const res = await api.post('/api/setup', payload)
  return res.data
}

export async function loginUser(
  username: string,
  password: string,
  turnstile = '',
  legalConsents?: RegisterLegalConsents
) {
  const url = turnstile
    ? `/api/user/login?turnstile=${encodeURIComponent(turnstile)}`
    : '/api/user/login'
  const res = await api.post(url, {
    username,
    password,
    legal_consents: legalConsents,
  })
  if (res.data?.success && res.data?.data && !res.data?.data?.require_verification) {
    applyAuthBundle(res.data.data)
    notifyAppShellAuthChanged()
  }
  return res.data
}

export async function verify2FALogin(flowToken: string, code: string) {
  const res = await api.post('/api/user/login/2fa', {
    flow_token: flowToken,
    method: '2fa',
    code: code.trim(),
  })
  if (res.data?.success && res.data?.data) {
    applyAuthBundle(res.data.data)
    notifyAppShellAuthChanged()
  }
  return res.data
}

export async function sendPasswordResetEmail(email: string, turnstile = '') {
  const res = await api.get('/api/reset_password', {
    params: { email: email.trim(), turnstile: turnstile || undefined },
    skipErrorHandler: true,
  })
  return res.data
}

export async function resetPasswordWithToken(
  email: string,
  token: string,
  password?: string,
  confirmPassword?: string
) {
  const res = await api.post(
    '/api/user/reset',
    {
      email: email.trim(),
      token: token.trim(),
      password: password || undefined,
      confirm_password: confirmPassword || undefined,
    },
    { skipErrorHandler: true }
  )
  return res.data
}

export async function fetch2FAStatus(): Promise<TwoFAStatusData> {
  try {
    const res = await api.get('/api/user/2fa/status', { skipErrorHandler: true })
    if (res.data?.success && res.data?.data) {
      return res.data.data as TwoFAStatusData
    }
  } catch {
    // ignore
  }
  return { enabled: false }
}

export async function requestSecurityProof(payload: {
  scope: '2fa.setup' | '2fa.disable' | '2fa.backup_codes' | 'admin.user.delete'
  method: 'password' | '2fa'
  password?: string
  code?: string
  context?: Record<string, unknown>
}) {
  const res = await api.post('/api/verify', payload, { skipErrorHandler: true })
  return res.data
}

export async function setup2FA(proofToken: string) {
  const res = await api.post(
    '/api/user/2fa/setup',
    {},
    {
      headers: { 'X-Security-Proof': proofToken },
      skipErrorHandler: true,
    }
  )
  return res.data
}

export async function enable2FA(flowToken: string, code: string) {
  const res = await api.post(
    '/api/user/2fa/enable',
    { flow_token: flowToken, code: code.trim() },
    { skipErrorHandler: true }
  )
  if (res.data?.success && res.data?.data) {
    applyAuthBundle(res.data.data)
  }
  return res.data
}

export async function disable2FA(proofToken: string) {
  const res = await api.post(
    '/api/user/2fa/disable',
    {},
    {
      headers: { 'X-Security-Proof': proofToken },
      skipErrorHandler: true,
    }
  )
  if (res.data?.success && res.data?.data) {
    applyAuthBundle(res.data.data)
  }
  return res.data
}

export async function sendEmailVerificationCode(email: string, turnstile = '') {
  const res = await api.get('/api/verification', {
    params: { email, turnstile },
    skipErrorHandler: true,
  })
  return res.data
}

export interface RegisterLegalConsents {
  terms_agreed: boolean
  privacy_agreed: boolean
  age_confirmed: boolean
  cross_border_agreed: boolean
  terms_version?: string
  privacy_version?: string
}

export async function registerUser(
  username: string,
  password: string,
  email = '',
  affCode = '',
  turnstile = '',
  verificationCode = '',
  legalConsents?: RegisterLegalConsents
) {
  const url = turnstile
    ? `/api/user/register?turnstile=${encodeURIComponent(turnstile)}`
    : '/api/user/register'
  const res = await api.post(url, {
    username,
    password,
    email,
    aff_code: affCode,
    verification_code: verificationCode || undefined,
    legal_consents: legalConsents,
  })
  return res.data
}

export async function logoutUser() {
  try {
    await api.post('/api/user/auth/logout', undefined, { skipErrorHandler: true })
  } finally {
    clearAuthentication()
    notifyAppShellAuthChanged()
  }
}

export async function restoreSession(): Promise<UserInfo | null> {
  try {
    // Inside the mobile WebView shell, always contact the refresh endpoint on cold
    // boot so a persisted HttpOnly refresh cookie is honored even if the companion
    // JS hint cookie was not yet mirrored into document.cookie.
    const outcome = isYunYiMobileAppShell()
      ? await resolveAuthentication()
      : await bootstrapAuthentication()
    if (outcome.kind !== 'authenticated') return null
    notifyAppShellAuthChanged()
    const res = await api.get('/api/user/self', { skipErrorHandler: true })
    if (res.data?.success && res.data?.data) {
      return res.data.data as UserInfo
    }
    return null
  } catch {
    return null
  }
}

export async function fetchSelf(): Promise<UserInfo | null> {
  try {
    const res = await api.get('/api/user/self', { skipErrorHandler: true })
    return res.data?.success ? (res.data.data as UserInfo) : null
  } catch {
    return null
  }
}

export async function updateSelf(payload: {
  display_name?: string
  password?: string
  original_password?: string
}) {
  const res = await api.put('/api/user/self', payload)
  return res.data
}

export async function updateUserSetting(payload: {
  notify_type: string
  quota_warning_threshold: number
  quota_warning_enabled?: boolean
  notification_email?: string
}) {
  const res = await api.put('/api/user/setting', payload, { skipErrorHandler: true })
  return res.data
}

export async function fetchLoginSessions(): Promise<SessionItem[]> {
  try {
    const res = await api.get('/api/user/sessions', { skipErrorHandler: true })
    const list = res.data?.data?.sessions ?? res.data?.data ?? []
    return Array.isArray(list) ? (list as SessionItem[]) : []
  } catch {
    return []
  }
}

export async function deleteLoginSession(sid: string) {
  const res = await api.delete(`/api/user/sessions/${encodeURIComponent(sid)}`)
  return res.data
}

export async function revokeOtherSessions() {
  const res = await api.post('/api/user/sessions/revoke-others')
  return res.data
}
