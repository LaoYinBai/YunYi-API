import { Check, Copy, Download, Search, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import {
  createRedemption,
  deleteInvalidRedemptions,
  deleteRedemption,
  fetchRedemptions,
  formatQuota,
} from '../../api'
import { ConfirmModal } from '../../ConfirmModal'
import { pick, tr, type Lang } from '../../i18n'

interface RedemptionItem {
  id: number
  name: string
  key: string
  quota: number
  status: number
}

interface AdminRedemptionsTabProps {
  quotaPerUnit: number
  lang: Lang
  onNotify: (msg: string) => void
}

export function AdminRedemptionsTab({
  quotaPerUnit,
  lang,
  onNotify,
}: AdminRedemptionsTabProps) {
  const [items, setItems] = useState<RedemptionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const pageSize = 20

  const [redName, setRedName] = useState('常规充值码')
  const [redUsd, setRedUsd] = useState('10')
  const [redCount, setRedCount] = useState('1')
  const [creating, setCreating] = useState(false)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [pendingDelete, setPendingDelete] = useState<RedemptionItem | null>(null)
  const [confirmClean, setConfirmClean] = useState(false)

  const load = async (targetPage = page, kw = keyword) => {
    setLoading(true)
    try {
      const res = await fetchRedemptions(targetPage, pageSize, kw)
      const list = res?.data?.items ?? res?.data ?? []
      setItems(Array.isArray(list) ? list : [])
      setTotal(res?.data?.total ?? (Array.isArray(list) ? list.length : 0))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load(1, '')
  }, [])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      const res = await createRedemption({
        name: redName.trim() || '兑换码',
        quota: Math.round(Number(redUsd || 1) * quotaPerUnit),
        count: Math.max(1, Number(redCount || 1)),
      })
      if (res?.success) {
        onNotify(pick(lang, '兑换码已生成', 'Redemption codes generated'))
        setPage(1)
        await load(1, keyword)
      } else {
        onNotify(res?.message || pick(lang, '生成失败', 'Generation failed'))
      }
    } finally {
      setCreating(false)
    }
  }

  const handleCopy = (r: RedemptionItem) => {
    void navigator.clipboard?.writeText(r.key)
    setCopiedId(r.id)
    window.setTimeout(() => setCopiedId(null), 1500)
  }

  const unusedCodes = items.filter((r) => r.status === 1).map((r) => r.key)

  const handleCopyUnusedBatch = () => {
    if (unusedCodes.length === 0) {
      onNotify(pick(lang, '当前页没有未使用的兑换码', 'No unused codes on this page'))
      return
    }
    void navigator.clipboard?.writeText(unusedCodes.join('\n'))
    onNotify(
      pick(
        lang,
        `已复制本页 ${unusedCodes.length} 个未使用兑换码（每行一个）`,
        `Copied ${unusedCodes.length} unused code(s) (one per line)`
      )
    )
  }

  const handleExportUnusedTxt = () => {
    if (unusedCodes.length === 0) {
      onNotify(pick(lang, '当前页没有未使用的兑换码', 'No unused codes on this page'))
      return
    }
    const blob = new Blob([`${unusedCodes.join('\n')}\n`], {
      type: 'text/plain;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `yunyi-redemptions-p${page}.txt`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    onNotify(
      pick(
        lang,
        `已导出本页 ${unusedCodes.length} 个未使用兑换码`,
        `Exported ${unusedCodes.length} unused code(s)`
      )
    )
  }

  const confirmDeleteOne = async () => {
    if (!pendingDelete) return
    const target = pendingDelete
    setPendingDelete(null)
    const res = await deleteRedemption(target.id)
    if (res?.success) {
      onNotify(pick(lang, `兑换码 #${target.id} 已删除`, `Code #${target.id} deleted`))
      await load(page, keyword)
    }
  }

  const handleCleanInvalid = async () => {
    setConfirmClean(false)
    const res = await deleteInvalidRedemptions()
    if (res?.success) {
      onNotify(pick(lang, '已清理所有已使用或失效兑换码', 'Cleaned used & invalid codes'))
      setPage(1)
      await load(1, keyword)
    } else {
      onNotify(res?.message || pick(lang, '清理失败', 'Cleanup failed'))
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className='space-y-4'>
      <form
        onSubmit={handleCreate}
        className='ef-panel flex flex-wrap items-end gap-3 p-4'
      >
        <div>
          <label className='ef-eyebrow mb-1 block'>{tr(lang, 'colName')}</label>
          <input
            className='ef-input'
            value={redName}
            onChange={(e) => setRedName(e.target.value)}
          />
        </div>
        <div>
          <label className='ef-eyebrow mb-1 block'>
            {pick(lang, '面额 (USD)', 'Amount (USD)')}
          </label>
          <input
            className='ef-input ef-mono w-28'
            type='number'
            step='0.01'
            min='0.01'
            value={redUsd}
            onChange={(e) => setRedUsd(e.target.value)}
          />
        </div>
        <div>
          <label className='ef-eyebrow mb-1 block'>{pick(lang, '数量', 'Count')}</label>
          <input
            className='ef-input ef-mono w-24'
            type='number'
            min='1'
            max='100'
            value={redCount}
            onChange={(e) => setRedCount(e.target.value)}
          />
        </div>
        <button
          type='submit'
          disabled={creating}
          className='ef-btn-signal ef-cut-btn h-10 px-5 text-xs uppercase'
        >
          {creating
            ? 'GENERATING...'
            : pick(lang, '批量生成兑换码', 'Generate Codes')}
        </button>
      </form>

      <div className='flex flex-wrap items-center justify-between gap-2'>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            void load(1, keyword)
          }}
          className='flex flex-1 items-center gap-2 sm:max-w-sm'
        >
          <div className='relative flex-1'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--ef-ink-2)]' />
            <input
              className='ef-input pl-9'
              placeholder={pick(lang, '搜索兑换码名称或代码...', 'Search code or name...')}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
          <button type='submit' className='ef-btn-outline h-10 px-4 text-xs uppercase'>
            {pick(lang, '搜索', 'Search')}
          </button>
        </form>

        <div className='flex flex-wrap items-center gap-2'>
          <button
            type='button'
            onClick={handleCopyUnusedBatch}
            disabled={unusedCodes.length === 0}
            className='ef-btn-outline inline-flex h-10 items-center gap-1.5 px-4 text-xs disabled:opacity-40'
          >
            <Copy className='size-3.5' />
            <span>
              {pick(
                lang,
                `复制未使用 (${unusedCodes.length})`,
                `Copy Unused (${unusedCodes.length})`
              )}
            </span>
          </button>
          <button
            type='button'
            onClick={handleExportUnusedTxt}
            disabled={unusedCodes.length === 0}
            className='ef-btn-outline inline-flex h-10 items-center gap-1.5 px-4 text-xs disabled:opacity-40'
          >
            <Download className='size-3.5' />
            <span>{pick(lang, '导出 TXT', 'Export TXT')}</span>
          </button>
          <button
            type='button'
            onClick={() => setConfirmClean(true)}
            className='ef-btn-outline h-10 px-4 text-xs text-[var(--ef-red)]'
          >
            {pick(lang, '清理已失效兑换码', 'Clean Used / Invalid')}
          </button>
        </div>
      </div>

      {/* Mobile Redemption Cards */}
      <div className='space-y-3 md:hidden'>
        {loading ? (
          <div className='ef-panel ef-mono px-4 py-8 text-center text-xs'>LOADING...</div>
        ) : items.length === 0 ? (
          <div className='ef-panel ef-mono px-4 py-10 text-center text-xs text-[var(--ef-ink-2)]'>
            {pick(lang, '暂无兑换码记录', 'No redemption codes')}
          </div>
        ) : (
          items.map((r) => (
            <div key={r.id} className='ef-panel space-y-2 p-3.5 text-xs'>
              <div className='flex items-start justify-between gap-2'>
                <div className='min-w-0'>
                  <div className='truncate font-bold'>
                    <span className='ef-mono mr-1.5 text-[var(--ef-ink-2)]'>#{r.id}</span>
                    {r.name}
                  </div>
                  <div className='ef-mono mt-0.5 text-[var(--ef-signal)] font-bold'>
                    {formatQuota(r.quota, quotaPerUnit)}
                  </div>
                </div>
                <span
                  className={`ef-mono shrink-0 px-2 py-0.5 text-[10px] font-bold ${
                    r.status === 1
                      ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                      : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                  }`}
                >
                  {r.status === 1 ? 'UNUSED' : 'USED'}
                </span>
              </div>
              <div className='ef-mono break-all border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 px-2.5 py-2 text-[11px] select-all'>
                {r.key}
              </div>
            </div>
          ))
        )}
      </div>

      <div className='ef-panel hidden overflow-x-auto md:block'>
        <table className='w-full min-w-[640px] text-left text-xs'>
          <thead>
            <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
              <th className='ef-eyebrow px-4 py-3'>ID</th>
              <th className='ef-eyebrow px-4 py-3'>{tr(lang, 'colName')}</th>
              <th className='ef-eyebrow px-4 py-3'>{pick(lang, '兑换码', 'Code')}</th>
              <th className='ef-eyebrow px-4 py-3'>{pick(lang, '面额', 'Amount')}</th>
              <th className='ef-eyebrow px-4 py-3'>{tr(lang, 'colStatus')}</th>
              <th className='ef-eyebrow px-4 py-3 text-right'>{tr(lang, 'colActions')}</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-[var(--ef-rule)]'>
            {loading ? (
              <tr>
                <td colSpan={6} className='ef-mono px-4 py-8 text-center'>
                  LOADING...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className='ef-mono px-4 py-10 text-center text-[var(--ef-ink-2)]'>
                  {pick(lang, '暂无兑换码记录', 'No redemption codes')}
                </td>
              </tr>
            ) : (
              items.map((r) => (
                <tr key={r.id} className='hover:bg-[var(--ef-panel-muted)]/60'>
                  <td className='ef-mono px-4 py-3'>#{r.id}</td>
                  <td className='px-4 py-3 font-semibold'>{r.name}</td>
                  <td className='ef-mono px-4 py-3 select-all'>{r.key}</td>
                  <td className='ef-mono px-4 py-3'>{formatQuota(r.quota, quotaPerUnit)}</td>
                  <td className='ef-mono px-4 py-3'>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold ${
                        r.status === 1
                          ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                          : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                      }`}
                    >
                      {r.status === 1 ? 'UNUSED' : 'USED'}
                    </span>
                  </td>
                  <td className='px-4 py-3 text-right'>
                    <div className='inline-flex items-center gap-1'>
                      <button
                        type='button'
                        title={pick(lang, '复制兑换码', 'Copy Code')}
                        onClick={() => handleCopy(r)}
                        className='ef-btn-outline p-1.5'
                      >
                        {copiedId === r.id ? (
                          <Check className='size-3.5 text-[var(--ef-green)]' />
                        ) : (
                          <Copy className='size-3.5' />
                        )}
                      </button>
                      <button
                        type='button'
                        title={pick(lang, '删除', 'Delete')}
                        onClick={() => setPendingDelete(r)}
                        className='ef-btn-outline p-1.5 text-[var(--ef-red)]'
                      >
                        <Trash2 className='size-3.5' />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className='flex items-center justify-between text-xs'>
          <span className='ef-mono text-[var(--ef-ink-2)]'>
            PAGE {page} / {totalPages}
          </span>
          <div className='flex gap-2'>
            <button
              type='button'
              disabled={page <= 1}
              onClick={() => {
                const next = page - 1
                setPage(next)
                void load(next, keyword)
              }}
              className='ef-btn-outline px-3 py-1.5 disabled:opacity-40'
            >
              {tr(lang, 'prevPage')}
            </button>
            <button
              type='button'
              disabled={page >= totalPages}
              onClick={() => {
                const next = page + 1
                setPage(next)
                void load(next, keyword)
              }}
              className='ef-btn-outline px-3 py-1.5 disabled:opacity-40'
            >
              {tr(lang, 'nextPage')}
            </button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        lang={lang}
        title={pick(lang, '确认删除兑换码', 'Delete Code')}
        message={pick(
          lang,
          `即将删除兑换码「${pendingDelete?.name || ''}」(${pendingDelete?.key || ''})。`,
          `Delete redemption code "${pendingDelete?.name || ''}"?`
        )}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDeleteOne()}
      />

      <ConfirmModal
        open={confirmClean}
        lang={lang}
        title={pick(lang, '清理已失效兑换码', 'Clean Invalid Codes')}
        message={pick(
          lang,
          '将批量删除所有已使用或已禁用的兑换码记录，未使用兑换码不受影响。',
          'Remove all used and disabled redemption codes? Unused codes are preserved.'
        )}
        onCancel={() => setConfirmClean(false)}
        onConfirm={() => void handleCleanInvalid()}
      />
    </div>
  )
}
