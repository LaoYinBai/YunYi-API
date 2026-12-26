import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ChatMarkdown } from '../pages/ChatMarkdown'

describe('ChatMarkdown XSS hardening', () => {
  it('strips script tags, event handlers, and unsafe image/link schemes', () => {
    const payload = [
      'Normal text',
      '<script>window.__xss=1</script>',
      '<img src="x" onerror="alert(1)" />',
      '![bad](javascript:alert(1))',
      '![ok](https://example.com/a.png)',
      '[click](javascript:alert(2))',
      '[safe](https://example.com)',
    ].join('\n\n')

    const { container } = render(<ChatMarkdown content={payload} />)
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('[onerror]')).toBeNull()
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull()
    expect(container.querySelector('img[src^="javascript:"]')).toBeNull()
    const safeImg = container.querySelector('img[src="https://example.com/a.png"]')
    expect(safeImg).not.toBeNull()
    expect(safeImg?.getAttribute('referrerpolicy')).toBe('no-referrer')
    const safeLink = container.querySelector('a[href="https://example.com"]')
    expect(safeLink).not.toBeNull()
    expect(safeLink?.getAttribute('rel')).toContain('noopener')
  })
})
