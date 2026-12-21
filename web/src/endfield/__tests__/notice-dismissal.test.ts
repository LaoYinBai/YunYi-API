import { beforeEach, describe, expect, it } from 'vitest'

import {
  dismissNotice,
  hashNoticeText,
  isNoticeDismissed,
  NOTICE_DISMISSED_KEY,
} from '../notice'

describe('notice dismissal fingerprint', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('produces the same fingerprint for the same text', () => {
    expect(hashNoticeText('hello')).toBe(hashNoticeText('hello'))
  })

  it('produces different fingerprints for different texts', () => {
    expect(hashNoticeText('notice A')).not.toBe(hashNoticeText('notice B'))
  })

  it('does not treat a dismissed notice as dismissed after the text changes', () => {
    dismissNotice('old announcement')
    expect(isNoticeDismissed('old announcement')).toBe(true)
    expect(isNoticeDismissed('new announcement')).toBe(false)
  })

  it('treats surrounding whitespace as the same notice', () => {
    dismissNotice('  announcement\n')
    expect(isNoticeDismissed('announcement')).toBe(true)
  })

  it('does not treat the legacy boolean dismissal as dismissing the current notice', () => {
    window.localStorage.setItem(NOTICE_DISMISSED_KEY, '1')
    expect(isNoticeDismissed('current announcement')).toBe(false)
  })

  it('shows the notice when nothing was dismissed', () => {
    expect(isNoticeDismissed('current announcement')).toBe(false)
  })
})
