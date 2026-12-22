import { pick, type Lang } from './i18n'

interface LegalFooterProps {
  lang: Lang
  onNavigate: (path: string) => void
  onOpenWechat?: () => void
  legalVersion?: string
  pendingReview?: boolean
}

export function LegalFooter(props: LegalFooterProps) {
  const version = props.legalVersion || 'V1.0'
  return (
    <footer className='relative z-10 border-t border-[var(--ef-rule)] bg-[var(--ef-panel)]/70'>
      <div className='mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[var(--ef-ink-2)] sm:px-6'>
        <div className='flex flex-wrap items-center gap-x-4 gap-y-1.5'>
          <span className='ef-mono font-bold text-[var(--ef-ink)]'>
            {'云驿 · YunYi API'}
          </span>
          <button
            type='button'
            onClick={() => props.onNavigate('/terms')}
            className='hover:text-[var(--ef-ink)] hover:underline underline-offset-4'
          >
            {pick(props.lang, '用户服务协议', 'Terms of Service')}
          </button>
          <button
            type='button'
            onClick={() => props.onNavigate('/privacy')}
            className='hover:text-[var(--ef-ink)] hover:underline underline-offset-4'
          >
            {pick(props.lang, '隐私政策', 'Privacy Policy')}
          </button>
          <button
            type='button'
            onClick={() => props.onNavigate('/disclaimer')}
            className='hover:text-[var(--ef-ink)] hover:underline underline-offset-4'
          >
            {pick(props.lang, '服务免责声明', 'Disclaimer')}
          </button>
          {props.onOpenWechat && (
            <button
              type='button'
              onClick={props.onOpenWechat}
              className='font-medium text-[var(--ef-ink)] hover:text-[var(--ef-signal)] hover:underline underline-offset-4'
            >
              {pick(
                props.lang,
                '添加站长微信进 YUNYI API 售后服务群',
                'Add Admin on WeChat · YUNYI API Support Group'
              )}
            </button>
          )}
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <span className='ef-mono text-[11px] opacity-80'>{version}</span>
          {props.pendingReview && (
            <span className='ef-mono border border-[var(--ef-orange)]/50 bg-[var(--ef-orange)]/10 px-1.5 py-0.5 text-[10px] font-bold text-[var(--ef-orange)]'>
              {pick(props.lang, '草稿·待法律审核', 'DRAFT · PENDING REVIEW')}
            </span>
          )}
        </div>
      </div>
      <div className='border-t border-[var(--ef-rule)]/50 px-4 py-2 text-center text-[11px] text-[var(--ef-ink-2)]/80'>
        {pick(
          props.lang,
          '继续使用本站服务即视为已阅读并同意最新《用户服务协议》《隐私政策》及《服务免责声明》（依法需单独同意的事项除外）。',
          'Continued use of this service constitutes agreement to the latest Terms of Service, Privacy Policy, and Disclaimer (except matters requiring separate consent).'
        )}
      </div>
    </footer>
  )
}
