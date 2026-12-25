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
      <div className='ef-safe-bottom mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 pb-6 text-xs text-[var(--ef-ink-2)] sm:px-6'>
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
    </footer>
  )
}
