/**
 * Seen-state for the notifications list, keyed to a fingerprint of the list
 * content: opening the list remembers what was shown, so a newly published
 * announcement pops the modal again instead of staying silenced.
 */

/** localStorage key under which the seen announcements fingerprint is kept. */
export const ANNOUNCEMENTS_SEEN_KEY = 'yunyi-announcements-seen'

/** Short stable fingerprint of a text (cyrb53, two 32-bit halves). */
export function hashContent(text: string): string {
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

/** Whether this exact content was already seen by the user. */
export function isContentSeen(storageKey: string, content: string): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.localStorage.getItem(storageKey) === hashContent(content.trim())
  )
}

/** Remember this content as seen, so it stops popping. */
export function markContentSeen(storageKey: string, content: string): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(storageKey, hashContent(content.trim()))
}
