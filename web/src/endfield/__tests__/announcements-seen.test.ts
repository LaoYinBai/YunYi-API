import { beforeEach, describe, expect, it } from 'vitest'

import {
  ANNOUNCEMENTS_SEEN_KEY,
  hashContent,
  isContentSeen,
  markContentSeen,
} from '../announcements'

describe('announcements seen fingerprint', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('produces the same fingerprint for the same content', () => {
    expect(hashContent('hello')).toBe(hashContent('hello'))
  })

  it('produces different fingerprints for different contents', () => {
    expect(hashContent('list A')).not.toBe(hashContent('list B'))
  })

  it('does not treat a seen list as seen after a new item is added', () => {
    const before = JSON.stringify([{ id: 1, content: 'first' }])
    const after = JSON.stringify([
      { id: 2, content: 'second' },
      { id: 1, content: 'first' },
    ])
    markContentSeen(ANNOUNCEMENTS_SEEN_KEY, before)
    expect(isContentSeen(ANNOUNCEMENTS_SEEN_KEY, before)).toBe(true)
    expect(isContentSeen(ANNOUNCEMENTS_SEEN_KEY, after)).toBe(false)
  })

  it('treats surrounding whitespace as the same content', () => {
    markContentSeen(ANNOUNCEMENTS_SEEN_KEY, '  notice\n')
    expect(isContentSeen(ANNOUNCEMENTS_SEEN_KEY, 'notice')).toBe(true)
  })

  it('shows the modal when nothing was seen', () => {
    expect(isContentSeen(ANNOUNCEMENTS_SEEN_KEY, 'notice')).toBe(false)
  })
})
