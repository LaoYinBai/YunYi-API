import { Layers } from 'lucide-react'
import { getLobeIcon } from '@/lib/lobe-icon'
import { resolveModelProvider } from '@/lib/model-provider'

import doubaoIcon from './doubao-icon.png'

const DOMESTIC_GROUP_PATTERN = /国模/
const DOUBAO_APP_PATTERN = /豆包|\bdoubao\b/i

const FRIENDLY_VENDOR_PATTERNS: ReadonlyArray<{
  pattern: RegExp
  icon: string
}> = [
  { pattern: /\bdeepseek\b|deepseek/i, icon: 'DeepSeek.Color' },
  { pattern: /\bopenai\b|\bgpt\b|gpt|codex|\bo[134]\b|sora/i, icon: 'OpenAI.Color' },
  { pattern: /\bclaude\b|\banthropic\b|\bccmax\b|claude|ccmax/i, icon: 'Claude.Color' },
  { pattern: /\bgemini\b|gemini|google/i, icon: 'Gemini.Color' },
  { pattern: /\bqwen\b|qwen|通义|千问|dashscope/i, icon: 'Qwen.Color' },
  { pattern: /\bglm\b|zhipu|智谱/i, icon: 'ZCode' },
  { pattern: /\bkimi\b|moonshot|月之暗面/i, icon: 'Moonshot.Color' },
  { pattern: /\bgrok\b|\bxai\b/i, icon: 'XAI' },
  { pattern: /\bminimax\b|minimax|海螺/i, icon: 'Minimax.Color' },
  { pattern: /\bmimo\b|xiaomi|小米/i, icon: 'Xiaomi' },
  { pattern: /\bdoubao\b|豆包|volc|火山/i, icon: 'Doubao.Color' },
  { pattern: /\bmidjourney\b|\bmj\b/i, icon: 'Midjourney' },
  { pattern: /\bkling\b|可灵/i, icon: 'Kling.Color' },
  { pattern: /\bsuno\b/i, icon: 'Suno' },
]

export function resolveEndfieldVendorIcon(
  ...hints: Array<string | undefined | null>
): string | null {
  for (const raw of hints) {
    if (!raw) continue
    const text = raw.trim()
    if (!text) continue
    const resolved = resolveModelProvider(text)
    if (resolved?.icon) return resolved.icon
    const friendly = FRIENDLY_VENDOR_PATTERNS.find((r) => r.pattern.test(text))
    if (friendly) return friendly.icon
  }
  return null
}

interface ProviderIconProps {
  hints: Array<string | undefined | null>
  size?: number
  className?: string
}

export function ProviderIcon({
  hints,
  size = 16,
  className = '',
}: ProviderIconProps) {
  if (hints.some((h) => h && DOMESTIC_GROUP_PATTERN.test(h))) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center align-middle ${className}`}
        style={{ width: size, height: size }}
      >
        <Layers size={size} className='text-[var(--ef-green)]' />
      </span>
    )
  }
  if (hints.some((h) => h && DOUBAO_APP_PATTERN.test(h))) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center align-middle ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={doubaoIcon}
          alt='Doubao'
          width={size}
          height={size}
          className='size-full rounded-[22%] object-cover'
        />
      </span>
    )
  }
  const icon = resolveEndfieldVendorIcon(...hints)
  if (!icon) return null
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center align-middle ${className}`}
      style={{ width: size, height: size }}
    >
      {getLobeIcon(icon, size)}
    </span>
  )
}
