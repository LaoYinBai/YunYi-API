import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'

import { submitLegalConsent } from './api'
import { EndfieldModal } from './EndfieldModal'
import { pick, type Lang } from './i18n'

interface LegalConsentModalProps {
  open: boolean
  lang: Lang
  version: string
  onAccepted: () => Promise<void>
  onLogout: () => Promise<void>
  onOpenTicket: () => void
}

export function LegalConsentModal(props: LegalConsentModalProps) {
  const [agreedTerms, setAgreedTerms] = useState(false)
  const [agreedCrossBorder, setAgreedCrossBorder] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleConfirm = async () => {
    if (!agreedTerms) {
      setError(
        pick(
          props.lang,
          '请先勾选确认年满 18 周岁，并同意《用户服务协议》《隐私政策》及《服务免责声明》',
          'Please confirm you are 18+ and agree to the Terms, Privacy Policy, and Disclaimer'
        )
      )
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const r1 = await submitLegalConsent({
        doc_key: 'terms',
        agreed: true,
        scene: 'upgrade',
      })
      const r2 = await submitLegalConsent({
        doc_key: 'privacy',
        agreed: true,
        scene: 'upgrade',
      })
      if (!r1?.success || !r2?.success) {
        setError(pick(props.lang, '保存确认记录失败，请重试', 'Failed to record consent, please retry'))
        return
      }
      if (agreedCrossBorder) {
        await submitLegalConsent({
          doc_key: 'cross_border',
          agreed: true,
          scene: 'separate_consent',
        })
      }
      await props.onAccepted()
    } catch {
      setError(pick(props.lang, '网络错误，请重试', 'Network error, please retry'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <EndfieldModal
      open={props.open}
      size='md'
      layer='alert'
      closeOnBackdrop={false}
      closeOnEsc={false}
      eyebrow={
        <span className='inline-flex items-center gap-1.5 text-[var(--ef-signal)]'>
          <ShieldAlert className='size-3.5' />
          {`// LEGAL_CONSENT_REQUIRED · ${props.version}`}
        </span>
      }
      title={pick(props.lang, '请阅读并确认最新服务协议与隐私政策', 'Review & Confirm Legal Policies')}
      bodyClassName='space-y-4 p-5'
    >
      <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
        {pick(
          props.lang,
          `云驿已发布并生效 ${props.version} 版法律协议。在您主动阅读并确认前，控制台密钥管理及 API 调用将被服务端锁定，无法继续使用。`,
          `YunYi has published version ${props.version} of its legal policies. API relay and key management remain locked on the server until you explicitly confirm.`
        )}
      </p>

      <div className='space-y-2.5 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-3.5 text-xs leading-relaxed text-[var(--ef-ink-2)]'>
        <label className='flex cursor-pointer items-start gap-2'>
          <input
            type='checkbox'
            checked={agreedTerms}
            onChange={(e) => {
              setAgreedTerms(e.target.checked)
              if (error) setError('')
            }}
            className='mt-0.5 size-3.5 shrink-0 accent-[var(--ef-signal)]'
          />
          <span>
            {pick(props.lang, '我已年满 18 周岁，并已阅读且同意 ', 'I confirm I am 18+ and agree to the ')}
            <a
              href='/terms'
              target='_blank'
              rel='noopener noreferrer'
              className='font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
            >
              {pick(props.lang, '《用户服务协议》', 'Terms')}
            </a>
            {'、'}
            <a
              href='/privacy'
              target='_blank'
              rel='noopener noreferrer'
              className='font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
            >
              {pick(props.lang, '《隐私政策》', 'Privacy Policy')}
            </a>
            {pick(props.lang, ' 与 ', ' and ')}
            <a
              href='/disclaimer'
              target='_blank'
              rel='noopener noreferrer'
              className='font-bold text-[var(--ef-ink)] underline underline-offset-4 hover:text-[var(--ef-signal)]'
            >
              {pick(props.lang, '《服务免责声明》', 'Disclaimer')}
            </a>
            {pick(props.lang, '（含免责、限责、计费与退款规则）。', '.')}
          </span>
        </label>

        <label className='flex cursor-pointer items-start gap-2 border-t border-[var(--ef-rule)] pt-2.5'>
          <input
            type='checkbox'
            checked={agreedCrossBorder}
            onChange={(e) => setAgreedCrossBorder(e.target.checked)}
            className='mt-0.5 size-3.5 shrink-0 accent-[var(--ef-signal)]'
          />
          <span>
            <span className='ef-mono mr-1 border border-[var(--ef-orange)]/50 bg-[var(--ef-orange)]/10 px-1 py-0.5 text-[10px] font-bold text-[var(--ef-orange)]'>
              {pick(props.lang, '单独同意', 'SEPARATE')}
            </span>
            {pick(
              props.lang,
              '（可选，独立授权）同意为完成模型推理将请求内容跨境传输至中国香港及境外上游服务商。',
              '(Optional separate consent) Allow cross-border transfer of request payloads to Hong Kong and overseas providers.'
            )}
          </span>
        </label>
      </div>

      {error && (
        <div className='border border-[var(--ef-red)]/50 bg-[var(--ef-red)]/10 px-3 py-2 text-xs text-[var(--ef-red)]'>
          {error}
        </div>
      )}

      <div className='flex flex-wrap items-center justify-between gap-2 pt-1'>
        <div className='flex flex-wrap items-center gap-2'>
          <button
            type='button'
            onClick={() => void props.onLogout()}
            className='ef-btn-outline px-3 py-2 text-xs'
          >
            {pick(props.lang, '退出登录', 'Sign Out')}
          </button>
          <button
            type='button'
            onClick={props.onOpenTicket}
            className='ef-btn-outline px-3 py-2 text-xs'
          >
            {pick(props.lang, '不同意 / 申请退款或注销', 'Contact / Refund')}
          </button>
        </div>
        <button
          type='button'
          disabled={submitting || !agreedTerms}
          onClick={() => void handleConfirm()}
          className='ef-btn-signal ef-cut-sm px-5 py-2 text-xs font-bold disabled:opacity-45'
        >
          {submitting
            ? pick(props.lang, '保存中…', 'Saving...')
            : pick(props.lang, '同意并继续使用', 'Agree & Continue')}
        </button>
      </div>
    </EndfieldModal>
  )
}
