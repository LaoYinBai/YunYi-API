import DOMPurify from 'dompurify'
import { Check, Copy } from 'lucide-react'
import { marked } from 'marked'
import { useMemo, useState } from 'react'

interface ChatMarkdownProps {
  content: string
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function sanitizeHref(href?: string | null): string {
  if (!href) return ''
  const trimmed = href.trim()
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('mailto:')) {
    return escapeHtml(trimmed)
  }
  return ''
}

function sanitizeImageSrc(href?: string | null): string {
  if (!href) return ''
  const trimmed = href.trim()
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return escapeHtml(trimmed)
  }
  return ''
}

interface ContentSegment {
  type: 'html' | 'code'
  content: string
  lang?: string
}

const markdownRenderer = new marked.Renderer()
markdownRenderer.html = ({ text }) => escapeHtml(text)
markdownRenderer.link = ({ href, tokens }) => {
  const safe = sanitizeHref(href)
  const label = markdownRenderer.parser.parseInline(tokens)
  if (!safe) return label
  return `<a href="${safe}" target="_blank" rel="noreferrer noopener" class="text-[var(--ef-blue)] underline underline-offset-2 hover:opacity-80">${label}</a>`
}
markdownRenderer.image = ({ href, title, text }) => {
  const safe = sanitizeImageSrc(href)
  const alt = escapeHtml(text || '')
  if (!safe) return alt
  const titleAttr = title ? ` title="${escapeHtml(title)}"` : ''
  return `<img src="${safe}" alt="${alt}"${titleAttr} loading="lazy" referrerpolicy="no-referrer" class="my-2 max-w-full border border-[var(--ef-rule)]" />`
}

function renderSafeMarkdown(md: string): string {
  const rawHtml = marked.parse(md, {
    gfm: true,
    breaks: true,
    renderer: markdownRenderer,
  }) as string
  return DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: ['target', 'rel', 'loading', 'referrerpolicy'],
  })
}

function splitCodeSegments(raw: string): ContentSegment[] {
  const segments: ContentSegment[] = []
  const fence = /```([^\n`]*)\n([\s\S]*?)```/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = fence.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const md = raw.slice(lastIndex, match.index)
      segments.push({ type: 'html', content: renderSafeMarkdown(md) })
    }
    segments.push({
      type: 'code',
      lang: (match[1] || '').trim() || 'code',
      content: match[2].replace(/\n$/, ''),
    })
    lastIndex = fence.lastIndex
  }

  if (lastIndex < raw.length) {
    const tail = raw.slice(lastIndex)
    segments.push({ type: 'html', content: renderSafeMarkdown(tail) })
  }
  return segments
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className='my-3 overflow-hidden border border-[var(--ef-rule)] bg-black/40'>
      <div className='flex items-center justify-between border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/70 px-3 py-1.5 text-[11px] text-[var(--ef-ink-2)]'>
        <span className='ef-mono uppercase'>{lang}</span>
        <button
          type='button'
          onClick={handleCopy}
          className='ef-mono inline-flex items-center gap-1 hover:text-[var(--ef-ink)]'
        >
          {copied ? <Check className='size-3 text-[var(--ef-green)]' /> : <Copy className='size-3' />}
          <span>{copied ? '已复制' : '复制'}</span>
        </button>
      </div>
      <pre className='ef-mono overflow-x-auto p-3 text-xs leading-relaxed text-[var(--ef-ink)]'>
        <code>{code}</code>
      </pre>
    </div>
  )
}

export function ChatMarkdown({ content }: ChatMarkdownProps) {
  const segments = useMemo(() => splitCodeSegments(content), [content])

  return (
    <div className='space-y-1 text-sm leading-7 text-[var(--ef-ink)]'>
      {segments.map((seg, i) =>
        seg.type === 'code' ? (
          <CodeBlock key={i} lang={seg.lang || 'code'} code={seg.content} />
        ) : (
          <div
            key={i}
            className='[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--ef-signal)] [&_blockquote]:pl-3 [&_blockquote]:text-[var(--ef-ink-2)] [&_code]:bg-black/30 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.88em] [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-lg [&_h1]:font-extrabold [&_h2]:mt-3.5 [&_h2]:mb-1.5 [&_h2]:text-base [&_h2]:font-bold [&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-bold [&_li]:my-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs [&_td]:border [&_td]:border-[var(--ef-rule)] [&_td]:px-2.5 [&_td]:py-1.5 [&_th]:border [&_th]:border-[var(--ef-rule)] [&_th]:bg-[var(--ef-panel-muted)] [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-bold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5'
            // HTML is escaped in markdownRenderer.html and hrefs are restricted to http/https/mailto
            dangerouslySetInnerHTML={{ __html: seg.content }}
          />
        )
      )}
    </div>
  )
}
