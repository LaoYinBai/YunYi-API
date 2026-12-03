import { useState } from 'react'

import type { SystemStatus, UserInfo } from '../api'
import { pick, tr, type Lang } from '../i18n'
import { AdminChannelsTab } from './admin/AdminChannelsTab'
import { AdminOptionsTab } from './admin/AdminOptionsTab'
import { AdminPricingTab } from './admin/AdminPricingTab'
import { AdminRedemptionsTab } from './admin/AdminRedemptionsTab'
import { AdminUsersTab } from './admin/AdminUsersTab'

interface AdminPageProps {
  user: UserInfo
  status: SystemStatus
  lang: Lang
  onNavigate: (path: string) => void
  onRefreshStatus?: () => Promise<void>
}

type AdminSubTab = 'channels' | 'users' | 'pricing' | 'redemptions' | 'options'

export function AdminPage({
  user,
  status,
  lang,
  onNavigate,
  onRefreshStatus,
}: AdminPageProps) {
  const isRoot = user.role >= 100
  const [subTab, setSubTab] = useState<AdminSubTab>('channels')
  const [notice, setNotice] = useState('')
  const quotaPerUnit = status.quota_per_unit || 500000

  const tabs: Array<[AdminSubTab, string]> = [
    ['channels', tr(lang, 'tabChannels')],
    ['users', tr(lang, 'tabUsers')],
    ...(isRoot
      ? ([['pricing', pick(lang, '模型倍率', 'Pricing')]] as Array<
          [AdminSubTab, string]
        >)
      : []),
    ['redemptions', tr(lang, 'tabRedemptions')],
    ...(isRoot ? ([['options', tr(lang, 'tabOptions')]] as Array<[AdminSubTab, string]>) : []),
  ]

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ef-rule)] pb-5'>
        <div>
          <div className='ef-eyebrow'>{'// 07 · ADMIN_DISPATCH'}</div>
          <h1 className='mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl'>
            {tr(lang, 'adminTitle')}
          </h1>
        </div>

        <div className='flex flex-wrap border border-[var(--ef-rule)] bg-[var(--ef-panel)]'>
          {tabs.map(([key, label], idx) => (
            <button
              key={key}
              type='button'
              onClick={() => {
                setNotice('')
                setSubTab(key)
              }}
              className={`ef-mono px-4 py-2 text-xs font-bold uppercase ${
                idx > 0 ? 'border-l border-[var(--ef-rule)]' : ''
              } ${
                subTab === key
                  ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                  : 'text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className='ef-mono flex items-center justify-between gap-3 border border-[var(--ef-ink)] bg-[var(--ef-signal)]/20 px-4 py-2.5 text-xs font-bold'>
          <span>{notice}</span>
          <button
            type='button'
            onClick={() => setNotice('')}
            className='text-[var(--ef-ink-2)] hover:text-[var(--ef-ink)]'
          >
            ✕
          </button>
        </div>
      )}

      {subTab === 'channels' && (
        <AdminChannelsTab lang={lang} onNotify={setNotice} />
      )}

      {subTab === 'users' && (
        <AdminUsersTab
          currentUser={user}
          quotaPerUnit={quotaPerUnit}
          lang={lang}
          onNavigate={onNavigate}
          onNotify={setNotice}
        />
      )}

      {subTab === 'pricing' && isRoot && (
        <AdminPricingTab
          lang={lang}
          onNotify={setNotice}
          onRefreshStatus={onRefreshStatus}
        />
      )}

      {subTab === 'redemptions' && (
        <AdminRedemptionsTab
          quotaPerUnit={quotaPerUnit}
          lang={lang}
          onNotify={setNotice}
        />
      )}

      {subTab === 'options' && isRoot && (
        <AdminOptionsTab
          lang={lang}
          onNotify={setNotice}
          onRefreshStatus={onRefreshStatus}
        />
      )}
    </div>
  )
}
