const APP_SHELL_SESSION_KEY = 'yunyi-app-shell'

/**
 * Detects whether the current page is running inside the dedicated YunYi mobile
 * WebView shell (regardless of viewport size, e.g. phone, tablet, foldable).
 *
 * WebView shell integration contract (any one of the following):
 *  1. Append `YunYiApp/<version>` (or `YunYiMobileShell`) to the WebView User-Agent
 *  2. Inject `window.__YUNYI_APP_SHELL__ = true` or a JS bridge `window.YunYiApp` / `window.YunYiBridge`
 *  3. Boot initial URL with `?yunyi_app=1` (persisted in sessionStorage for the session)
 */
export function isYunYiMobileAppShell(): boolean {
  if (typeof window === 'undefined') return false

  const ua = navigator.userAgent || ''
  if (/YunYiApp\/|YunYiMobileShell/i.test(ua)) return true

  const win = window as unknown as Record<string, unknown>
  if (win.__YUNYI_APP_SHELL__ === true || Boolean(win.YunYiApp) || Boolean(win.YunYiBridge)) {
    return true
  }

  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('yunyi_app') === '1') {
      window.sessionStorage.setItem(APP_SHELL_SESSION_KEY, '1')
      return true
    }
    if (window.sessionStorage.getItem(APP_SHELL_SESSION_KEY) === '1') {
      return true
    }
  } catch {
    // Ignore storage access errors in restricted WebViews
  }

  return false
}

/**
 * Ask the host WebView shell (if it registered a JS bridge) to flush its native
 * CookieManager to disk immediately after login/2FA/logout so the 30-day HttpOnly
 * refresh cookie survives instant app termination on Android/iOS.
 */
export function notifyAppShellAuthChanged(): void {
  if (typeof window === 'undefined') return
  const win = window as unknown as {
    YunYiBridge?: { flushCookies?: () => void }
    YunYiApp?: { flushCookies?: () => void }
  }
  try {
    win.YunYiBridge?.flushCookies?.()
    win.YunYiApp?.flushCookies?.()
  } catch {
    // Ignore native bridge errors
  }
}
