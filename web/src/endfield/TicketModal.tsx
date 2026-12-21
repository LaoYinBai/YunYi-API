import { CheckCircle2, Mail, Send, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { submitTicket, type TicketCategory, type UserInfo } from './api'
import brandLogo from './brand-logo.png'
import { pick, type Lang } from './i18n'

interface TicketModalProps {
  open: boolean
  lang: Lang
  user: UserInfo | null
  contactEmail?: string
  onClose: () => void
}

const CATEGORIES: Array<{ id: TicketCategory; zh: string; en: string }> = [
  { id: 'billing', zh: '充值 / 额度', en: 'Billing' },
  { id: 'model', zh: '模型异常 / 降智', en: 'Model Issue' },
  { id: 'appeal', zh: '账号申诉', en: 'Appeal' },
  { id: 'other', zh: '建议 / 其他', en: 'Other' },
]

export function TicketModal({ open, lang, user, contactEmail, onClose }: TicketModalProps) {
  const [category, setCategory] = useState<TicketCategory>('model')
  const [replyEmail, setReplyEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  useEffect(() => {
    if (open) {
      setError('')
      setSent(false)
      setReplyEmail((prev) => prev || user?.email || '')
    }
  }, [open, user?.email])

  if (!open || typeof document === 'undefined') return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const trimmedEmail = replyEmail.trim()
    const trimmedSubject = subject.trim()
    const trimmedMessage = message.trim()
    if (!trimmedEmail) {
      setError(pick(lang, '请填写用于接收回复的邮箱', 'Please enter a reply email address'))
      return
    }
    if (!trimmedSubject || !trimmedMessage) {
      setError(pick(lang, '请填写工单标题和问题描述', 'Please enter both subject and description'))
      return
    }
    setSubmitting(true)
    try {
      const res = await submitTicket({
        category,
        subject: trimmedSubject,
        message: trimmedMessage,
        contact_email: trimmedEmail,
      })
      if (!res.success) {
        setError(res.message || pick(lang, '工单发送失败，请稍后重试', 'Failed to send ticket'))
        return
      }
      setSent(true)
      setSubject('')
      setMessage('')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : pick(lang, '网络错误，请稍后重试', 'Network error, please try again')
      )
    } finally {
      setSubmitting(false)
    }
  }

  return createPortal(
    <div
      onClick={onClose}
      className='fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs'
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className='ef-cut-panel ef-panel ef-assemble max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[var(--ef-rule)] shadow-2xl'
      >
        <div className='h-1 w-full bg-[var(--ef-signal)]' />

        {/* Header */}
        <div className='flex items-center justify-between border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-6 py-3.5'>
          <div className='flex items-center gap-3'>
            <img src={brandLogo} alt='' className='size-8 shrink-0 object-contain' />
            <div>
              <div className='ef-eyebrow'>{'// SUPPORT_TICKET'}</div>
              <h2 className='mt-0.5 text-lg font-extrabold tracking-tight'>
                {pick(lang, '发送工单', 'Submit Ticket')}
              </h2>
            </div>
          </div>
          <button
            type='button'
            aria-label='Close'
            onClick={onClose}
            className='flex size-8 items-center justify-center border border-[var(--ef-rule)] bg-[var(--ef-panel)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
          >
            <X className='size-4' />
          </button>
        </div>

        {sent ? (
          <div className='flex flex-col items-center px-6 py-10 text-center'>
            <CheckCircle2 className='size-10 text-[var(--ef-green)]' />
            <h3 className='mt-3 text-base font-extrabold'>
              {pick(lang, '工单已发送', 'Ticket Submitted')}
            </h3>
            <p className='mt-2 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                `我们已收到您的反馈，将尽快通过邮件回复。${contactEmail ? `（收件邮箱：${contactEmail}）` : ''}`,
                `We received your ticket and will reply by email soon.${contactEmail ? ` (${contactEmail})` : ''}`
              )}
            </p>
            <button
              type='button'
              onClick={onClose}
              className='ef-btn-signal ef-cut-btn mt-6 px-6 py-2 text-xs uppercase'
            >
              {pick(lang, '完成', 'Done')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className='space-y-4 p-6'>
            <div>
              <div className='ef-mono mb-1.5 text-[11px] font-bold text-[var(--ef-ink-2)]'>
                {pick(lang, '问题类型', 'CATEGORY')}
              </div>
              <div className='grid grid-cols-2 gap-1.5 sm:grid-cols-4'>
                {CATEGORIES.map((item) => {
                  const active = category === item.id
                  return (
                    <button
                      key={item.id}
                      type='button'
                      onClick={() => setCategory(item.id)}
                      className={`ef-mono border px-2 py-2 text-[11px] font-bold transition-colors ${
                        active
                          ? 'border-[var(--ef-signal)] bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                          : 'border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                      }`}
                    >
                      {pick(lang, item.zh, item.en)}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className='ef-mono mb-1.5 block text-[11px] font-bold text-[var(--ef-ink-2)]'>
                {pick(lang, '回复邮箱', 'REPLY EMAIL')}
              </label>
              <input
                type='email'
                required
                value={replyEmail}
                onChange={(e) => setReplyEmail(e.target.value)}
                placeholder='you@example.com'
                className='ef-input ef-mono'
              />
            </div>

            <div>
              <label className='ef-mono mb-1.5 block text-[11px] font-bold text-[var(--ef-ink-2)]'>
                {pick(lang, '工单标题', 'SUBJECT')}
              </label>
              <input
                type='text'
                required
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={pick(lang, '一句话说明遇到的问题', 'Brief summary of the issue')}
                className='ef-input'
              />
            </div>

            <div>
              <label className='ef-mono mb-1.5 block text-[11px] font-bold text-[var(--ef-ink-2)]'>
                {pick(lang, '问题描述', 'DESCRIPTION')}
              </label>
              <textarea
                required
                maxLength={4000}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={pick(
                  lang,
                  '请描述具体现象，如涉及调用异常可附上模型名、时间或 Request ID',
                  'Describe the issue. Include model name, timestamp, or Request ID if relevant.'
                )}
                className='ef-input resize-y'
              />
            </div>

            {error && (
              <div className='border border-[var(--ef-red)]/50 bg-[var(--ef-red)]/10 px-3 py-2 text-xs font-semibold text-[var(--ef-red)]'>
                {error}
              </div>
            )}

            <div className='flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ef-rule)] pt-4'>
              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}`}
                  className='ef-mono inline-flex items-center gap-1.5 text-[11px] text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
                >
                  <Mail className='size-3.5 text-[var(--ef-signal)]' />
                  <span>{contactEmail}</span>
                </a>
              ) : (
                <span />
              )}
              <div className='flex items-center gap-2'>
                <button
                  type='button'
                  onClick={onClose}
                  className='ef-btn-outline px-4 py-2 text-xs'
                >
                  {pick(lang, '取消', 'Cancel')}
                </button>
                <button
                  type='submit'
                  disabled={submitting}
                  className='ef-btn-signal ef-cut-btn inline-flex items-center gap-1.5 px-5 py-2 text-xs uppercase'
                >
                  <Send className='size-3.5' />
                  <span>
                    {submitting ? pick(lang, '发送中...', 'Sending...') : pick(lang, '提交工单', 'Submit')}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  )
}
