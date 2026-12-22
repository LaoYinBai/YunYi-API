import { AlertTriangle, Check, Copy, Printer, ShieldCheck } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import {
  fetchLegalDocument,
  fetchUserLegalConsents,
  submitLegalConsent,
  type LegalConsentKey,
  type LegalDocKey,
  type LegalDocumentDTO,
  type UserLegalConsentsState,
  type UserInfo,
} from '../api'
import { pick, type Lang } from '../i18n'

interface LegalPageProps {
  docKey: LegalDocKey
  lang: Lang
  user: UserInfo | null
  onNavigate: (path: string) => void
  onConsentChanged?: () => void
}

const LEGAL_TABS: Array<{ key: LegalDocKey; path: string; zh: string; en: string }> = [
  { key: 'terms', path: '/terms', zh: '用户服务协议', en: 'Terms of Service' },
  { key: 'privacy', path: '/privacy', zh: '隐私政策', en: 'Privacy Policy' },
  { key: 'disclaimer', path: '/disclaimer', zh: '服务免责声明', en: 'Disclaimer' },
]

// Renders inline **bold**, `code`, and highlights 【pending placeholders】 safely without raw HTML.
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|【[^】]+】)/g)
  return parts.filter(Boolean).map((part, i) => {
    const k = `${keyPrefix}-${i}`
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={k} className='font-bold text-[var(--ef-ink)]'>
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={k}
          className='ef-mono bg-[var(--ef-chip)] px-1 py-0.5 text-[11px] text-[var(--ef-ink)]'
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith('【') && part.endsWith('】')) {
      return (
        <span
          key={k}
          className='ef-mono inline-block border border-[var(--ef-orange)]/60 bg-[var(--ef-orange)]/10 px-1 py-0.5 text-[11px] font-bold text-[var(--ef-orange)]'
        >
          {part}
        </span>
      )
    }
    return <span key={k}>{part}</span>
  })
}

function renderMarkdownBlocks(markdown: string): ReactNode[] {
  const lines = markdown.split(/\r?\n/)
  const nodes: ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i].trimEnd()
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }

    if (trimmed.startsWith('### ')) {
      nodes.push(
        <h3 key={`h3-${i}`} className='mt-5 mb-2 text-sm font-extrabold text-[var(--ef-ink)]'>
          {renderInline(trimmed.slice(4), `h3-${i}`)}
        </h3>
      )
      i++
      continue
    }
    if (trimmed.startsWith('## ')) {
      nodes.push(
        <h2
          key={`h2-${i}`}
          className='mt-7 mb-3 border-b border-[var(--ef-rule)] pb-1.5 text-base font-extrabold text-[var(--ef-ink)]'
        >
          {renderInline(trimmed.slice(3), `h2-${i}`)}
        </h2>
      )
      i++
      continue
    }
    if (trimmed.startsWith('# ')) {
      i++
      continue
    }

    // Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|/.test(lines[i + 1].trim())) {
      const headers = trimmed
        .slice(1, trimmed.endsWith('|') ? -1 : undefined)
        .split('|')
        .map((s) => s.trim())
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const raw = lines[i].trim()
        rows.push(
          raw
            .slice(1, raw.endsWith('|') ? -1 : undefined)
            .split('|')
            .map((s) => s.trim())
        )
        i++
      }
      nodes.push(
        <div key={`tbl-${i}`} className='my-3 overflow-x-auto border border-[var(--ef-rule)]'>
          <table className='w-full text-left text-xs'>
            <thead className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className='ef-eyebrow px-3 py-2 text-[11px]'>
                    {renderInline(h, `th-${i}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className='divide-y divide-[var(--ef-rule)]'>
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci} className='px-3 py-2 align-top text-[var(--ef-ink-2)]'>
                      {renderInline(cell, `td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    // Bullet list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''))
        i++
      }
      nodes.push(
        <ul key={`ul-${i}`} className='my-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ul-${i}-${idx}`)}</li>
          ))}
        </ul>
      )
      continue
    }

    // Numbered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
        i++
      }
      nodes.push(
        <ol key={`ol-${i}`} className='my-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>
      )
      continue
    }

    nodes.push(
      <p key={`p-${i}`} className='my-2 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
        {renderInline(trimmed, `p-${i}`)}
      </p>
    )
    i++
  }

  return nodes
}

export function LegalPage(props: LegalPageProps) {
  const [doc, setDoc] = useState<LegalDocumentDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [copiedHash, setCopiedHash] = useState(false)
  const [consentState, setConsentState] = useState<UserLegalConsentsState | null>(null)
  const [submittingKey, setSubmittingKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setFeedback('')
    void fetchLegalDocument(props.docKey).then((data) => {
      if (!alive) return
      setDoc(data)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [props.docKey])

  useEffect(() => {
    if (!props.user) {
      setConsentState(null)
      return
    }
    let alive = true
    void fetchUserLegalConsents().then((state) => {
      if (!alive) return
      setConsentState(state)
    })
    return () => {
      alive = false
    }
  }, [props.user, props.docKey])

  const handleCopyMarkdown = () => {
    if (!doc?.content) return
    void navigator.clipboard?.writeText(doc.content)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const handleCopyHash = () => {
    if (!doc?.content_hash) return
    void navigator.clipboard?.writeText(doc.content_hash)
    setCopiedHash(true)
    window.setTimeout(() => setCopiedHash(false), 1600)
  }

  const handleConsentToggle = async (key: LegalConsentKey, agreed: boolean) => {
    setSubmittingKey(key)
    setFeedback('')
    try {
      const res = await submitLegalConsent({
        doc_key: key,
        agreed,
        scene: key === 'cross_border' ? 'separate_consent' : 'upgrade',
      })
      if (res?.success) {
        const refreshed = await fetchUserLegalConsents()
        setConsentState(refreshed)
        setFeedback(
          agreed
            ? pick(props.lang, '已记录你的确认。', 'Consent recorded.')
            : pick(props.lang, '已记录你的撤回。', 'Withdrawal recorded.')
        )
        props.onConsentChanged?.()
      } else {
        setFeedback(res?.message || pick(props.lang, '操作失败，请稍后重试。', 'Failed to save.'))
      }
    } catch {
      setFeedback(pick(props.lang, '请求失败，请检查网络。', 'Network error.'))
    } finally {
      setSubmittingKey(null)
    }
  }

  const consentItems: Array<{ key: LegalConsentKey; labelZh: string; labelEn: string; separate?: boolean }> = [
    { key: 'terms', labelZh: '《用户服务协议》', labelEn: 'Terms of Service' },
    { key: 'privacy', labelZh: '《隐私政策》', labelEn: 'Privacy Policy' },
    {
      key: 'cross_border',
      labelZh: '跨境数据处理单独同意（请求传输至中国香港及境外上游）',
      labelEn: 'Separate Consent: Cross-border Data Processing',
      separate: true,
    },
  ]

  return (
    <div className='mx-auto max-w-4xl space-y-6'>
      {/* Header */}
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// LEGAL · COMPLIANCE_CENTER'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {doc ? pick(props.lang, doc.title, doc.title_en) : pick(props.lang, '法律与隐私中心', 'Legal & Privacy Center')}
          </h1>
          {doc && (
            <div className='ef-mono mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[var(--ef-ink-2)]'>
              <span>{`${pick(props.lang, '版本', 'Version')}: ${doc.version}`}</span>
              <span>{`${pick(props.lang, '更新', 'Updated')}: ${doc.updated_at}`}</span>
              <span>{`${pick(props.lang, '生效', 'Effective')}: ${doc.effective_date}`}</span>
              <button
                type='button'
                onClick={handleCopyHash}
                className='inline-flex items-center gap-1 underline underline-offset-4 hover:text-[var(--ef-signal)]'
                title={doc.content_hash}
              >
                <span>{`SHA-256: ${doc.content_hash.slice(0, 12)}…`}</span>
                {copiedHash ? <Check className='size-3 text-[var(--ef-green)]' /> : <Copy className='size-3' />}
              </button>
            </div>
          )}
        </div>
        <div className='flex flex-wrap items-center gap-2 print:hidden'>
          <button
            type='button'
            onClick={handleCopyMarkdown}
            disabled={!doc?.content}
            className='ef-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-50'
          >
            {copied ? <Check className='size-3.5 text-[var(--ef-green)]' /> : <Copy className='size-3.5' />}
            <span>{copied ? pick(props.lang, '已复制', 'Copied') : pick(props.lang, '复制文本', 'Copy')}</span>
          </button>
          <button
            type='button'
            onClick={() => window.print()}
            className='ef-btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs'
          >
            <Printer className='size-3.5' />
            <span>{pick(props.lang, '打印 / 保存 PDF', 'Print / PDF')}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className='flex flex-wrap gap-2 print:hidden'>
        {LEGAL_TABS.map((tab) => {
          const active = tab.key === props.docKey
          return (
            <button
              key={tab.key}
              type='button'
              onClick={() => props.onNavigate(tab.path)}
              className={`ef-mono px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              }`}
            >
              {pick(props.lang, tab.zh, tab.en)}
            </button>
          )
        })}
      </div>

      {/* Pending Review Warning */}
      {doc?.pending_review && (
        <div className='flex items-start gap-2.5 border border-[var(--ef-orange)]/60 bg-[var(--ef-orange)]/10 p-4 text-xs leading-relaxed text-[var(--ef-orange)]'>
          <AlertTriangle className='mt-0.5 size-4 shrink-0' />
          <div>
            <div className='font-bold'>
              {pick(
                props.lang,
                '待审核拟定稿提示（尚未正式生效）',
                'Draft Pending Legal Review (Not Yet Effective)'
              )}
            </div>
            <p className='mt-1 opacity-90'>
              {pick(
                props.lang,
                '当前文本已基于代码与部署审计填入真实技术事实，橙色标记的【……】为尚待运营者确认及法律审核的字段，请勿视为最终生效版本。',
                'This draft reflects verified technical facts from code and server audits. Highlighted bracketed fields await operator confirmation and legal review.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* Key Highlights Callout */}
      {doc?.highlights && doc.highlights.length > 0 && (
        <section className='ef-panel border-l-4 border-l-[var(--ef-signal)] p-5'>
          <div className='ef-eyebrow mb-2 text-[var(--ef-ink)]'>
            {pick(props.lang, '// KEY_CLAUSES · 重要条款显著提示', '// KEY_CLAUSES · IMPORTANT NOTICE')}
          </div>
          <ul className='list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ef-ink)]'>
            {doc.highlights.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Full Markdown Body */}
      <article className='ef-panel p-6 sm:p-8'>
        {loading ? (
          <div className='ef-mono py-12 text-center text-xs text-[var(--ef-ink-2)]'>
            {pick(props.lang, '正在加载协议文本…', 'LOADING_DOCUMENT...')}
          </div>
        ) : doc?.content ? (
          <div>{renderMarkdownBlocks(doc.content)}</div>
        ) : (
          <div className='py-12 text-center text-xs text-[var(--ef-red)]'>
            {pick(props.lang, '未能加载协议文本，请稍后重试。', 'Failed to load document.')}
          </div>
        )}
      </article>

      {/* Logged-in Consent & Separate Authorization Panel */}
      {props.user && (
        <section className='ef-panel space-y-4 p-6 print:hidden'>
          <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] pb-3'>
            <div>
              <div className='ef-eyebrow'>{'// CONSENT_MANAGEMENT'}</div>
              <h2 className='mt-0.5 flex items-center gap-2 text-base font-extrabold'>
                <ShieldCheck className='size-4 text-[var(--ef-green)]' />
                <span>{pick(props.lang, '我的协议确认与单独授权记录', 'My Consent & Separate Authorizations')}</span>
              </h2>
            </div>
            {consentState && (
              <span className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                {`${pick(props.lang, '当前版本', 'Current')}: ${consentState.current_version}`}
              </span>
            )}
          </div>

          <div className='space-y-3'>
            {consentItems.map((item) => {
              const rec = consentState?.consents?.[item.key]
              const isAgreedCurrent = Boolean(
                rec && rec.agreed && rec.doc_version === consentState?.current_version
              )
              return (
                <div
                  key={item.key}
                  className='flex flex-wrap items-center justify-between gap-3 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-4 py-3 text-xs'
                >
                  <div className='min-w-0 flex-1 space-y-1'>
                    <div className='flex flex-wrap items-center gap-2 font-bold'>
                      <span>{pick(props.lang, item.labelZh, item.labelEn)}</span>
                      {item.separate && (
                        <span className='ef-mono border border-[var(--ef-orange)]/50 bg-[var(--ef-orange)]/10 px-1.5 py-0.5 text-[10px] text-[var(--ef-orange)]'>
                          {pick(props.lang, '单独同意', 'SEPARATE')}
                        </span>
                      )}
                    </div>
                    <div className='ef-mono text-[11px] text-[var(--ef-ink-2)]'>
                      {rec
                        ? rec.agreed
                          ? pick(
                              props.lang,
                              `已同意（版本 ${rec.doc_version} · 摘要 ${rec.content_hash.slice(0, 10)}…）`,
                              `Agreed (v${rec.doc_version} · ${rec.content_hash.slice(0, 10)}…)`
                            )
                          : pick(
                              props.lang,
                              `已撤回（版本 ${rec.doc_version}）`,
                              `Withdrawn (v${rec.doc_version})`
                            )
                        : pick(props.lang, '尚未确认', 'Not confirmed yet')}
                    </div>
                  </div>
                  <div className='flex shrink-0 items-center gap-2'>
                    <button
                      type='button'
                      disabled={submittingKey === item.key || isAgreedCurrent}
                      onClick={() => void handleConsentToggle(item.key, true)}
                      className='ef-btn-signal ef-cut-sm px-3 py-1.5 text-[11px] font-bold disabled:opacity-45'
                    >
                      {isAgreedCurrent
                        ? pick(props.lang, '已确认', 'Confirmed')
                        : pick(props.lang, '同意', 'Agree')}
                    </button>
                    {rec?.agreed && (
                      <button
                        type='button'
                        disabled={submittingKey === item.key}
                        onClick={() => void handleConsentToggle(item.key, false)}
                        className='ef-btn-outline px-3 py-1.5 text-[11px]'
                      >
                        {pick(props.lang, '撤回', 'Withdraw')}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {feedback && (
            <div className='ef-mono text-xs text-[var(--ef-green)]'>{feedback}</div>
          )}
        </section>
      )}
    </div>
  )
}
