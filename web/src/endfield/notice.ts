/**
 * Notice dismissal is keyed to the notice content: dismissing remembers the
 * fingerprint of the text that was shown, so publishing a new announcement
 * pops the modal again instead of staying silenced forever.
 */

/** localStorage key under which the dismissed notice fingerprint is kept. */
export const NOTICE_DISMISSED_KEY = 'yunyi-notice-dismissed'

/** Short stable fingerprint of a notice text (cyrb53, two 32-bit halves). */
export function hashNoticeText(text: string): string {
  let h1 = 0xdeadbeef ^ text.length
  let h2 = 0x41c6ce57 ^ text.length
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16)
}

/** Whether this exact notice text was already dismissed by the user. */
export function isNoticeDismissed(noticeText: string): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.localStorage.getItem(NOTICE_DISMISSED_KEY) ===
    hashNoticeText(noticeText.trim())
  )
}

/** Remember this notice text as dismissed, so it stops popping. */
export function dismissNotice(noticeText: string): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(NOTICE_DISMISSED_KEY, hashNoticeText(noticeText.trim()))
}
