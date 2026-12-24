import { describe, expect, it } from 'vitest'

import {
  CATALOG_CATEGORIES,
  formatDiscountBadge,
  getGroupCategory,
} from '../catalog'

describe('catalog category mapping', () => {
  it('maps all 12 live groups to the expected five categories', () => {
    expect(CATALOG_CATEGORIES.map((c) => c.id)).toEqual([
      'anthropic',
      'openai',
      'gemini',
      'domestic',
      'image',
    ])
    expect(getGroupCategory('旗舰Claude')).toBe('anthropic')
    expect(getGroupCategory('ccmax')).toBe('anthropic')
    expect(getGroupCategory('GPT Plus')).toBe('openai')
    expect(getGroupCategory('GPT Pro')).toBe('openai')
    expect(getGroupCategory('GPT企业分组')).toBe('openai')
    expect(getGroupCategory('Gemini Ultra 0.8x')).toBe('gemini')
    expect(getGroupCategory('Gemini Ultra按次调用')).toBe('gemini')
    expect(getGroupCategory('DeepSeek')).toBe('domestic')
    expect(getGroupCategory('国模分组（含官key DeepSeek）')).toBe('domestic')
    expect(getGroupCategory('福利分组（不保稳定，酌情使用）')).toBe('domestic')
    expect(getGroupCategory('豆包号池（站内吉祥物：豆沙包）')).toBe('domestic')
    expect(getGroupCategory('Image')).toBe('image')
  })

  it('formats discount badges clearly for every billing mode', () => {
    expect(formatDiscountBadge(0.2, false, false, 'zh')).toEqual({
      text: '×0.2 · 省 80%',
      tone: 'green',
    })
    expect(formatDiscountBadge(1, false, false, 'zh').tone).toBe('muted')
    expect(formatDiscountBadge(1.5, false, false, 'zh')).toEqual({
      text: '高稳直连 ×1.5',
      tone: 'muted',
    })
    expect(formatDiscountBadge(1, true, false, 'zh').text).toBe('按次封顶')
    expect(formatDiscountBadge(1, true, true, 'zh').text).toBe('按张计费')
  })
})
