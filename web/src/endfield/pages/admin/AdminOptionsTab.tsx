import { Save } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchOptions, updateOption } from '../../api'
import {
  DEFAULT_TEXT_DICT,
  parseSiteTextOverrides,
  pick,
  type Lang,
  type SiteTextOverrides,
} from '../../i18n'

interface AdminOptionsTabProps {
  lang: Lang
  onNotify: (msg: string) => void
  onRefreshStatus?: () => Promise<void>
}

export function AdminOptionsTab({
  lang,
  onNotify,
  onRefreshStatus,
}: AdminOptionsTabProps) {
  const [options, setOptions] = useState<Array<{ key: string; value: string }>>([])
  const [loading, setLoading] = useState(true)
  const [showRawOptions, setShowRawOptions] = useState(false)
  const [optionQuery, setOptionQuery] = useState('')
  const [noticeDraft, setNoticeDraft] = useState('')
  const [savingNotice, setSavingNotice] = useState(false)
  const [showSiteTexts, setShowSiteTexts] = useState(false)
  const [siteTextQuery, setSiteTextQuery] = useState('')
  const [siteTextsDraft, setSiteTextsDraft] = useState<SiteTextOverrides>({})
  const [siteTextRawStrings, setSiteTextRawStrings] = useState<Record<string, string>>({})
  const [customTextKey, setCustomTextKey] = useState('')
  const [savingSiteTexts, setSavingSiteTexts] = useState(false)

  useEffect(() => {
    setLoading(true)
    void fetchOptions()
      .then((res) => {
        const list = Array.isArray(res?.data)
          ? (res.data as Array<{ key: string; value: string }>)
          : []
        setOptions(list)
        const noticeOpt = list.find((o) => o.key === 'Notice')
        setNoticeDraft(noticeOpt?.value || '')
        const textsOpt = list.find((o) => o.key === 'SiteTexts')
        const parsedAll = parseSiteTextOverrides(textsOpt?.value) as Record<string, unknown>
        const nextOverrides: SiteTextOverrides = {}
        const nextStrings: Record<string, string> = {}
        for (const [k, v] of Object.entries(parsedAll)) {
          if (typeof v === 'string') {
            nextStrings[k] = v
          } else if (v && typeof v === 'object' && !Array.isArray(v)) {
            nextOverrides[k] = v as { zh?: string; en?: string }
          }
        }
        setSiteTextRawStrings(nextStrings)
        setSiteTextsDraft(nextOverrides)
      })
      .finally(() => setLoading(false))
  }, [])

  const optMap = new Map(options.map((o) => [o.key, o.value]))

  const saveOpt = async (key: string, value: string, label: string) => {
    const res = await updateOption(key, value)
    if (res?.success) {
      setOptions((prev) =>
        prev.some((o) => o.key === key)
          ? prev.map((o) => (o.key === key ? { ...o, value } : o))
          : [...prev, { key, value }]
      )
      onNotify(pick(lang, `已保存「${label}」`, `Saved "${label}"`))
      await onRefreshStatus?.()
    } else {
      onNotify(res?.message || pick(lang, '保存失败', 'Save failed'))
    }
  }

  const handleSaveNotice = async () => {
    setSavingNotice(true)
    try {
      await saveOpt('Notice', noticeDraft, pick(lang, '全站公告与进站须知', 'Site Notice'))
    } finally {
      setSavingNotice(false)
    }
  }

  const updateSiteTextField = (key: string, field: 'zh' | 'en', value: string) => {
    setSiteTextsDraft((prev) => {
      const next = { ...prev }
      const entry = { ...(next[key] || {}) }
      if (value.trim()) {
        entry[field] = value
        next[key] = entry
      } else {
        delete entry[field]
        if (Object.keys(entry).length === 0) {
          delete next[key]
        } else {
          next[key] = entry
        }
      }
      return next
    })
  }

  const handleSaveSiteTexts = async () => {
    setSavingSiteTexts(true)
    try {
      await saveOpt(
        'SiteTexts',
        JSON.stringify({ ...siteTextRawStrings, ...siteTextsDraft }),
        pick(lang, '全站文案库', 'Site Texts')
      )
    } finally {
      setSavingSiteTexts(false)
    }
  }

  if (loading) {
    return (
      <div className='ef-panel ef-mono p-8 text-center text-xs text-[var(--ef-ink-2)]'>
        LOADING_OPTIONS...
      </div>
    )
  }

  const textGroups: Array<{
    title: string
    items: Array<{ key: string; label: string; hint: string; percent?: boolean }>
  }> = [
    {
      title: pick(lang, '// SITE_CONFIG · 站点基础信息', '// SITE_CONFIG'),
      items: [
        {
          key: 'SystemName',
          label: pick(lang, '站点名称', 'Site Name'),
          hint: pick(lang, '显示在顶栏、登录页和浏览器标题', 'Shown in navbar & title'),
        },
        {
          key: 'ServerAddress',
          label: pick(lang, '站点公网地址', 'Server Address'),
          hint: pick(lang, '如 https://api.example.com', 'e.g. https://api.example.com'),
        },
        {
          key: 'DocsLink',
          label: pick(lang, '文档链接', 'Docs Link'),
          hint: pick(lang, '门户文档按钮跳转地址（可选）', 'Optional docs URL'),
        },
        {
          key: 'TopUpLink',
          label: pick(lang, '外部充值链接', 'Top-up Link'),
          hint: pick(lang, '发卡网或自助充值页地址（可选）', 'Optional external checkout URL'),
        },
      ],
    },
    {
      title: pick(lang, '// QUOTA_AND_RATES · 额度与汇率', '// QUOTA_AND_RATES'),
      items: [
        {
          key: 'QuotaForNewUser',
          label: pick(lang, '新用户初始额度', 'New User Quota'),
          hint: pick(lang, '500000 约等于 $1', '500000 = $1'),
        },
        {
          key: 'QuotaForInviter',
          label: pick(lang, '邀请人奖励额度', 'Inviter Bonus'),
          hint: pick(lang, '每邀请 1 人奖励额度', 'Quota per referral'),
        },
        {
          key: 'QuotaForInvitee',
          label: pick(lang, '受邀人奖励额度', 'Invitee Bonus'),
          hint: pick(lang, '通过邀请链接注册额外获得', 'Extra quota on invite signup'),
        },
        {
          key: 'AffiliateTopUpRatio',
          label: pick(lang, '充值返利比例', 'Top-up Rebate Ratio'),
          hint: pick(
            lang,
            '被邀请人充值时返给邀请人的比例，填 5 即 5%，0 为关闭',
            'Share of an invitee top-up credited to the inviter; 5 = 5%, 0 = off'
          ),
          percent: true,
        },
        {
          key: 'UsdExchangeRate',
          label: pick(lang, '美元参考汇率', 'USD Exchange Rate'),
          hint: pick(lang, '例如 7.3', 'e.g. 7.3'),
        },
        {
          key: 'QuotaPerUnit',
          label: pick(lang, '单位换算基数', 'Quota Per Unit'),
          hint: pick(lang, '默认 500000 = $1', 'Default 500000 = $1'),
        },
      ],
    },
  ]

  const toggleItems: Array<{ key: string; label: string; hint: string }> = [
    {
      key: 'RegisterEnabled',
      label: pick(lang, '允许新用户注册', 'Allow Registration'),
      hint: pick(lang, '关闭后仅管理员可创建账号', 'Admin-only creation when off'),
    },
    {
      key: 'PasswordLoginEnabled',
      label: pick(lang, '允许密码登录', 'Password Login'),
      hint: pick(lang, '常规用户名/密码登录入口', 'Standard username/password login'),
    },
    {
      key: 'PasswordRegisterEnabled',
      label: pick(lang, '允许密码注册', 'Password Registration'),
      hint: pick(lang, '注册页是否允许直接设密码', 'Allow password on sign-up'),
    },
    {
      key: 'EmailVerificationEnabled',
      label: pick(lang, '注册需要邮箱验证', 'Email Verification'),
      hint: pick(lang, '需先配置邮件服务', 'Requires SMTP config'),
    },
    {
      key: 'TurnstileCheckEnabled',
      label: pick(lang, '启用 Turnstile 人机校验', 'Turnstile Check'),
      hint: pick(lang, '防刷注册/登录保护', 'Bot protection on auth'),
    },
  ]

  const filteredRaw = options.filter(
    (o) =>
      !optionQuery.trim() ||
      o.key.toLowerCase().includes(optionQuery.trim().toLowerCase())
  )

  return (
    <div className='space-y-6'>
      {/* Site Notice Editor */}
      <div className='ef-panel'>
        <div className='flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-5 py-3'>
          <div>
            <span className='ef-eyebrow text-[var(--ef-ink)]'>
              {pick(lang, '// SITE_NOTICE · 全站公告与进站须知补充内容', '// SITE_NOTICE')}
            </span>
            <p className='mt-0.5 text-[11px] text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '此处保存的内容将实时展示在「进站须知」弹窗中（支持纯文本或分段说明，留空则显示默认须知）。',
                'Saved text appears live inside the Site Notice modal (leave empty for default notice).'
              )}
            </p>
          </div>
          <button
            type='button'
            disabled={savingNotice}
            onClick={() => void handleSaveNotice()}
            className='ef-btn-signal ef-cut-sm inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase'
          >
            <Save className='size-3.5' />
            <span>{savingNotice ? 'SAVING...' : pick(lang, '保存公告', 'Save Notice')}</span>
          </button>
        </div>
        <div className='p-5'>
          <textarea
            rows={4}
            className='ef-input ef-mono w-full resize-y py-2.5 text-xs leading-relaxed'
            placeholder={pick(
              lang,
              '例如：维护通知、模型分组使用说明、客服联系方式等...',
              'e.g. Maintenance schedule, group usage rules, support contact...'
            )}
            value={noticeDraft}
            onChange={(e) => setNoticeDraft(e.target.value)}
          />
        </div>
      </div>

      {/* Site Config & Quota Groups */}
      <div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
        {textGroups.map((grp) => (
          <div key={grp.title} className='ef-panel'>
            <div className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-5 py-3'>
              <span className='ef-eyebrow text-[var(--ef-ink)]'>{grp.title}</span>
            </div>
            <div className='divide-y divide-[var(--ef-rule)]'>
              {grp.items.map((item) => {
                const val = optMap.get(item.key) ?? ''
                // Percent items store a 0-1 ratio but display 0-100.
                const pctNum = item.percent ? Number(val) * 100 : undefined
                const displayVal =
                  pctNum !== undefined && !Number.isNaN(pctNum)
                    ? String(Number(pctNum.toFixed(2)))
                    : val
                return (
                  <div
                    key={item.key}
                    className='flex flex-col gap-1.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between'
                  >
                    <div>
                      <div className='text-sm font-semibold'>{item.label}</div>
                      <div className='text-xs text-[var(--ef-ink-2)]'>
                        {item.hint}{' '}
                        <span className='ef-mono opacity-60'>({item.key})</span>
                      </div>
                    </div>
                    <input
                      key={`${item.key}-${displayVal}`}
                      className='ef-input ef-mono sm:w-56'
                      defaultValue={displayVal}
                      onBlur={(e) => {
                        let next = e.target.value
                        if (item.percent) {
                          const raw = e.target.value.trim()
                          if (raw === '') {
                            next = '0'
                          } else {
                            const parsed = Number(raw)
                            if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
                              onNotify(
                                pick(
                                  lang,
                                  `「${item.label}」请输入 0–100 之间的有效数字`,
                                  `"${item.label}" must be a number between 0 and 100`
                                )
                              )
                              return
                            }
                            next = String(parsed / 100)
                          }
                        }
                        if (next !== val) {
                          void saveOpt(item.key, next, item.label)
                        }
                      }}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Auth Controls */}
      <div className='ef-panel'>
        <div className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] px-5 py-3'>
          <span className='ef-eyebrow text-[var(--ef-ink)]'>
            {pick(lang, '// AUTH_CONTROLS · 注册与登录开关', '// AUTH_CONTROLS')}
          </span>
        </div>
        <div className='grid grid-cols-1 divide-y divide-[var(--ef-rule)] md:grid-cols-2 md:divide-x md:divide-y-0'>
          {toggleItems.map((item) => {
            const enabled = optMap.get(item.key) === 'true'
            return (
              <div
                key={item.key}
                className='flex items-center justify-between gap-3 border-b border-[var(--ef-rule)] px-4 py-3.5 sm:gap-4 sm:px-5'
              >
                <div className='min-w-0'>
                  <div className='text-sm font-semibold'>{item.label}</div>
                  <div className='text-xs text-[var(--ef-ink-2)]'>
                    {item.hint}{' '}
                    <span className='ef-mono opacity-60'>({item.key})</span>
                  </div>
                </div>
                <button
                  type='button'
                  onClick={() =>
                    void saveOpt(item.key, enabled ? 'false' : 'true', item.label)
                  }
                  className={`ef-mono ef-cut-sm shrink-0 px-3.5 py-1.5 text-xs font-bold ${
                    enabled
                      ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                      : 'border border-[var(--ef-rule)] bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                  }`}
                >
                  {enabled ? pick(lang, '已开启', 'ON') : pick(lang, '已关闭', 'OFF')}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Site Texts Live Library */}
      <div className='ef-panel'>
        <button
          type='button'
          onClick={() => setShowSiteTexts((v) => !v)}
          className='flex w-full items-center justify-between px-5 py-3 text-left hover:bg-[var(--ef-panel-muted)]'
        >
          <span className='ef-eyebrow text-[var(--ef-ink)]'>
            {pick(
              lang,
              `// SITE_TEXTS · 站内文案库（实时生效，已覆盖 ${Object.keys(siteTextsDraft).length} 项）`,
              `// SITE_TEXTS (${Object.keys(siteTextsDraft).length} overridden)`
            )}
          </span>
          <span className='ef-mono text-xs text-[var(--ef-ink-2)]'>
            {showSiteTexts
              ? pick(lang, '收起 ▲', 'Collapse ▲')
              : pick(lang, '展开 ▼', 'Expand ▼')}
          </span>
        </button>
        {showSiteTexts && (
          <div className='border-t border-[var(--ef-rule)]'>
            <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)] p-3'>
              <input
                className='ef-input ef-mono w-full min-w-0 sm:min-w-[220px] sm:flex-1'
                placeholder={pick(
                  lang,
                  '搜索词条 key 或默认中英文文案...',
                  'Search text key or default copy...'
                )}
                value={siteTextQuery}
                onChange={(e) => setSiteTextQuery(e.target.value)}
              />
              <button
                type='button'
                disabled={savingSiteTexts}
                onClick={() => void handleSaveSiteTexts()}
                className='ef-btn-signal ef-cut-sm inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase'
              >
                <Save className='size-3.5' />
                <span>{savingSiteTexts ? 'SAVING...' : pick(lang, '保存文案库', 'Save Copy')}</span>
              </button>
            </div>
            <div className='flex flex-wrap items-center gap-2 border-b border-[var(--ef-rule)] p-3 text-xs'>
              <input
                className='ef-input ef-mono w-full min-w-0 sm:min-w-[200px] sm:flex-1'
                placeholder={pick(
                  lang,
                  '自定义覆盖：输入原中文文案（如：控制台总览）',
                  'Custom override: original zh text'
                )}
                value={customTextKey}
                onChange={(e) => setCustomTextKey(e.target.value)}
              />
              <button
                type='button'
                onClick={() => {
                  const k = customTextKey.trim()
                  if (!k) return
                  setSiteTextsDraft((prev) => ({ ...prev, [k]: prev[k] || { zh: k } }))
                  setCustomTextKey('')
                }}
                className='ef-btn-outline px-3 py-2 text-xs'
              >
                {pick(lang, '+ 新增覆盖项', '+ Add Override')}
              </button>
            </div>
            <div className='max-h-[420px] divide-y divide-[var(--ef-rule)] overflow-y-auto'>
              {Array.from(
                new Set([
                  ...Object.keys(siteTextsDraft).filter((k) => !(k in DEFAULT_TEXT_DICT)),
                  ...Object.keys(DEFAULT_TEXT_DICT),
                ])
              )
                .filter((k) => {
                  const q = siteTextQuery.trim().toLowerCase()
                  if (!q) return true
                  const def = (DEFAULT_TEXT_DICT as Record<string, { zh: string; en: string }>)[k]
                  return (
                    k.toLowerCase().includes(q) ||
                    def?.zh.toLowerCase().includes(q) ||
                    def?.en.toLowerCase().includes(q) ||
                    siteTextsDraft[k]?.zh?.toLowerCase().includes(q) ||
                    siteTextsDraft[k]?.en?.toLowerCase().includes(q)
                  )
                })
                .map((key) => {
                  const def = (DEFAULT_TEXT_DICT as Record<string, { zh: string; en: string }>)[key]
                  const ov = siteTextsDraft[key]
                  return (
                    <div
                      key={key}
                      className='grid grid-cols-1 gap-2 px-4 py-2.5 text-xs lg:grid-cols-[200px_1fr_1fr]'
                    >
                      <div className='min-w-0'>
                        <div className='ef-mono truncate font-bold text-[var(--ef-ink)]'>{key}</div>
                        <div className='truncate text-[10px] text-[var(--ef-ink-3)]'>
                          {def ? `${def.zh} / ${def.en}` : pick(lang, '自定义覆盖', 'Custom')}
                        </div>
                      </div>
                      <input
                        className='ef-input py-1 text-xs'
                        placeholder={def?.zh || key}
                        value={ov?.zh ?? ''}
                        onChange={(e) => updateSiteTextField(key, 'zh', e.target.value)}
                      />
                      <input
                        className='ef-input py-1 text-xs'
                        placeholder={def?.en || key}
                        value={ov?.en ?? ''}
                        onChange={(e) => updateSiteTextField(key, 'en', e.target.value)}
                      />
                    </div>
                  )
                })}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Raw Options */}
      <div className='ef-panel'>
        <button
          type='button'
          onClick={() => setShowRawOptions((v) => !v)}
          className='flex w-full items-center justify-between px-5 py-3 text-left hover:bg-[var(--ef-panel-muted)]'
        >
          <span className='ef-eyebrow text-[var(--ef-ink)]'>
            {pick(
              lang,
              `// RAW_OPTIONS · 高级原始参数（共 ${options.length} 项）`,
              `// RAW_OPTIONS (${options.length})`
            )}
          </span>
          <span className='ef-mono text-xs text-[var(--ef-ink-2)]'>
            {showRawOptions
              ? pick(lang, '收起 ▲', 'Collapse ▲')
              : pick(lang, '展开 ▼', 'Expand ▼')}
          </span>
        </button>
        {showRawOptions && (
          <div className='border-t border-[var(--ef-rule)]'>
            <div className='border-b border-[var(--ef-rule)] p-3'>
              <input
                className='ef-input ef-mono'
                placeholder={pick(
                  lang,
                  '搜索原始参数名（如 SMTP / Turnstile / OAuth）...',
                  'Search option key...'
                )}
                value={optionQuery}
                onChange={(e) => setOptionQuery(e.target.value)}
              />
            </div>
            <div className='max-h-96 divide-y divide-[var(--ef-rule)] overflow-y-auto'>
              {filteredRaw.map((opt) => (
                <div
                  key={opt.key}
                  className='flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs'
                >
                  <span className='ef-mono font-bold'>{opt.key}</span>
                  <input
                    className='ef-input ef-mono w-72 py-1'
                    defaultValue={opt.value}
                    onBlur={(e) => {
                      if (e.target.value !== opt.value) {
                        void saveOpt(opt.key, e.target.value, opt.key)
                      }
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
