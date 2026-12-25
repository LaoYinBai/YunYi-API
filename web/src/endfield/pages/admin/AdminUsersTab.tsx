import {
  ArrowDown,
  ArrowUp,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import {
  createUser,
  deleteUser,
  fetch2FAStatus,
  fetchAdminGroups,
  fetchUsers,
  formatQuota,
  manageUser,
  requestSecurityProof,
  updateUser,
  type UserInfo,
} from '../../api'
import { ConfirmModal } from '../../ConfirmModal'
import { pick, tr, type Lang } from '../../i18n'

interface AdminUsersTabProps {
  currentUser: UserInfo
  quotaPerUnit: number
  lang: Lang
  onNavigate: (path: string) => void
  onNotify: (msg: string) => void
}

interface EditUserState {
  id: number
  username: string
  displayName: string
  quotaUsd: string
  group: string
  remark: string
  password: string
  affCode: string
  affRatioPct: string
}

export function AdminUsersTab({
  currentUser,
  quotaPerUnit,
  lang,
  onNavigate,
  onNotify,
}: AdminUsersTabProps) {
  const isRoot = currentUser.role >= 100
  const [users, setUsers] = useState<UserInfo[]>([])
  const [groups, setGroups] = useState<string[]>(['default'])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const pageSize = 20
  const reqSeqRef = useRef(0)
  const didMountRef = useRef(false)

  // Create form
  const [showCreate, setShowCreate] = useState(false)
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newDisplay, setNewDisplay] = useState('')

  // Edit form
  const [editing, setEditing] = useState<EditUserState | null>(null)
  const [saving, setSaving] = useState(false)

  // Delete confirm
  const [pendingDelete, setPendingDelete] = useState<UserInfo | null>(null)
  const [adminHas2FA, setAdminHas2FA] = useState(false)
  const [deleteSecret, setDeleteSecret] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const load = async (targetPage = page, kw = keyword) => {
    const seq = ++reqSeqRef.current
    setLoading(true)
    try {
      const res = await fetchUsers(targetPage, pageSize, kw.trim())
      if (seq !== reqSeqRef.current) return
      const list = res?.data?.items ?? res?.data ?? []
      setUsers(Array.isArray(list) ? list : [])
      setTotal(res?.data?.total ?? (Array.isArray(list) ? list.length : 0))
    } finally {
      if (seq === reqSeqRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load(1, '')
    void fetchAdminGroups().then((g) => setGroups(g.length ? g : ['default']))
    void fetch2FAStatus().then((st) => setAdminHas2FA(Boolean(st?.enabled)))
  }, [])

  // Real-time debounced search by partial username, display name, email, or remark
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true
      return
    }
    const timer = window.setTimeout(() => {
      setPage(1)
      void load(1, keyword)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [keyword])

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    setPage(1)
    void load(1, keyword)
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!newUsername.trim() || !newPassword.trim()) return
    setSaving(true)
    try {
      const res = await createUser({
        username: newUsername.trim(),
        password: newPassword.trim(),
        display_name: newDisplay.trim() || newUsername.trim(),
      })
      if (res?.success) {
        setNewUsername('')
        setNewPassword('')
        setNewDisplay('')
        setShowCreate(false)
        onNotify(pick(lang, '用户已创建', 'User created'))
        await load(1, keyword)
      } else {
        onNotify(res?.message || pick(lang, '创建失败', 'Creation failed'))
      }
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (u: UserInfo) => {
    setShowCreate(false)
    setEditing({
      id: u.id,
      username: u.username,
      displayName: u.display_name || u.username,
      quotaUsd: ((u.quota || 0) / quotaPerUnit).toFixed(2),
      group: u.group || 'default',
      remark: u.remark || '',
      password: '',
      affCode: u.aff_code || '',
      affRatioPct:
        u.aff_ratio && u.aff_ratio > 0
          ? String(Number((u.aff_ratio * 100).toFixed(2)))
          : '',
    })
  }

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setSaving(true)
    try {
      const quotaInt = Math.max(0, Math.round(Number(editing.quotaUsd || 0) * quotaPerUnit))
      // Empty ratio means follow the global AffiliateTopUpRatio (stored as 0).
      const affRatio =
        editing.affRatioPct.trim() === ''
          ? 0
          : Math.min(100, Math.max(0, Number(editing.affRatioPct) || 0)) / 100
      const res = await updateUser({
        id: editing.id,
        username: editing.username,
        display_name: editing.displayName.trim() || editing.username,
        quota: quotaInt,
        group: editing.group.trim() || 'default',
        remark: editing.remark.trim(),
        aff_code: editing.affCode.trim(),
        aff_ratio: affRatio,
        ...(editing.password.trim() ? { password: editing.password.trim() } : {}),
      })
      if (res?.success) {
        onNotify(
          pick(lang, `用户 ${editing.username} 已更新`, `User ${editing.username} updated`)
        )
        setEditing(null)
        await load(page, keyword)
      } else {
        onNotify(res?.message || pick(lang, '更新失败', 'Update failed'))
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        pick(lang, '保存失败，请检查权限或重试', 'Save failed, please retry')
      onNotify(msg)
    } finally {
      setSaving(false)
    }
  }

  const adjustQuota = (deltaUsd: number) => {
    setEditing((prev) => {
      if (!prev) return null
      const next = Math.max(0, Number(prev.quotaUsd || 0) + deltaUsd)
      return { ...prev, quotaUsd: next.toFixed(2) }
    })
  }

  const handleManage = async (
    u: UserInfo,
    action: 'enable' | 'disable' | 'promote' | 'demote'
  ) => {
    const res = await manageUser(u.id, action)
    if (res?.success) {
      onNotify(pick(lang, `已对用户 ${u.username} 执行 ${action}`, `Applied ${action} to ${u.username}`))
      await load(page, keyword)
    } else {
      onNotify(res?.message || pick(lang, '操作失败', 'Operation failed'))
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    if (!deleteSecret.trim()) {
      setDeleteError(
        adminHas2FA
          ? pick(lang, '请输入 6 位 2FA 验证码', 'Enter your 6-digit 2FA code')
          : pick(lang, '请输入当前管理员密码以验证身份', 'Enter your admin password to verify')
      )
      return
    }
    const target = pendingDelete
    setDeleting(true)
    setDeleteError('')
    try {
      const proofRes = await requestSecurityProof(
        adminHas2FA
          ? {
              scope: 'admin.user.delete',
              method: '2fa',
              code: deleteSecret.trim(),
              context: { user_id: target.id },
            }
          : {
              scope: 'admin.user.delete',
              method: 'password',
              password: deleteSecret,
              context: { user_id: target.id },
            }
      )
      const proofToken: string | undefined = proofRes?.data?.proof_token
      if (!proofRes?.success || !proofToken) {
        setDeleteError(
          proofRes?.message ||
            (adminHas2FA
              ? pick(lang, '2FA 验证码错误或已过期', 'Invalid or expired 2FA code')
              : pick(lang, '身份验证失败，请检查密码', 'Verification failed'))
        )
        return
      }
      const res = await deleteUser(target.id, proofToken)
      if (res?.success) {
        setPendingDelete(null)
        setDeleteSecret('')
        setDeleteError('')
        onNotify(pick(lang, `用户 ${target.username} 已删除`, `User ${target.username} deleted`))
        await load(page, keyword)
      } else {
        setDeleteError(res?.message || pick(lang, '删除失败', 'Delete failed'))
      }
    } catch (err: unknown) {
      const respMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      const msg = respMsg || (err instanceof Error ? err.message : pick(lang, '删除失败', 'Delete failed'))
      setDeleteError(msg)
    } finally {
      setDeleting(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <form onSubmit={handleSearch} className='flex flex-1 items-center gap-2 sm:max-w-md'>
          <div className='relative flex-1'>
            <Search className='pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--ef-ink-2)]' />
            <input
              className='ef-input pl-9'
              placeholder={pick(
                lang,
                '搜索用户名 / 昵称 / 邮箱 / 备注...',
                'Search username / nickname / email / remark...'
              )}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
          <button type='submit' className='ef-btn-outline h-10 px-4 text-xs uppercase'>
            {pick(lang, '搜索', 'Search')}
          </button>
        </form>

        <button
          type='button'
          onClick={() => {
            setEditing(null)
            setShowCreate((v) => !v)
          }}
          className='ef-btn-signal ef-cut-btn inline-flex h-10 items-center gap-1.5 px-4 text-xs uppercase'
        >
          {showCreate ? <X className='size-3.5' /> : <Plus className='size-3.5' />}
          <span>
            {showCreate ? pick(lang, '收起', 'Close') : pick(lang, '创建用户', 'New User')}
          </span>
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className='ef-panel ef-corner-box space-y-3 p-5'>
          <div className='ef-eyebrow text-[var(--ef-ink)]'>{'// CREATE_USER'}</div>
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
            <input
              className='ef-input'
              placeholder={pick(lang, '用户名', 'Username')}
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
            />
            <input
              className='ef-input'
              type='password'
              placeholder={pick(lang, '初始密码（至少 8 位）', 'Initial Password (min 8 chars)')}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <input
              className='ef-input'
              placeholder={pick(lang, '显示名称（可选）', 'Display Name (optional)')}
              value={newDisplay}
              onChange={(e) => setNewDisplay(e.target.value)}
            />
          </div>
          <div className='flex justify-end gap-2'>
            <button
              type='button'
              onClick={() => setShowCreate(false)}
              className='ef-btn-outline px-4 py-2 text-xs'
            >
              {pick(lang, '取消', 'Cancel')}
            </button>
            <button
              type='submit'
              disabled={saving}
              className='ef-btn-signal ef-cut-sm px-5 py-2 text-xs uppercase'
            >
              {saving ? 'CREATING...' : pick(lang, '确认创建', 'Create')}
            </button>
          </div>
        </form>
      )}

      {editing && (
        <form onSubmit={handleSaveEdit} autoComplete='off' className='ef-panel ef-corner-box space-y-4 p-5'>
          <div className='flex items-center justify-between'>
            <div className='ef-eyebrow text-[var(--ef-ink)]'>
              {`// EDIT_USER · #${editing.id} (${editing.username})`}
            </div>
            <button
              type='button'
              onClick={() => setEditing(null)}
              className='ef-btn-outline p-1'
            >
              <X className='size-3.5' />
            </button>
          </div>

          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
            <div>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '显示名称', 'DISPLAY NAME')}</label>
              <input
                className='ef-input'
                value={editing.displayName}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, displayName: e.target.value } : null))
                }
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, '剩余额度 (USD)', 'REMAINING QUOTA (USD)')}
              </label>
              <div className='flex gap-1.5'>
                <input
                  type='number'
                  step='0.01'
                  min='0'
                  className='ef-input ef-mono flex-1'
                  value={editing.quotaUsd}
                  onChange={(e) =>
                    setEditing((prev) => (prev ? { ...prev, quotaUsd: e.target.value } : null))
                  }
                />
                {[10, 50, 100].map((d) => (
                  <button
                    key={d}
                    type='button'
                    onClick={() => adjustQuota(d)}
                    className='ef-btn-outline ef-mono px-2 text-[11px]'
                  >
                    +${d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '所属分组', 'GROUP')}</label>
              <input
                className='ef-input ef-mono'
                list='ef-user-groups'
                value={editing.group}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, group: e.target.value } : null))
                }
              />
              <datalist id='ef-user-groups'>
                {groups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block' htmlFor='ef-edit-aff-code'>
                {pick(lang, '邀请码', 'INVITE CODE')}
              </label>
              <input
                id='ef-edit-aff-code'
                className='ef-input ef-mono'
                placeholder={pick(lang, '留空保存时自动生成新码', 'Empty = new code on save')}
                value={editing.affCode}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, affCode: e.target.value } : null))
                }
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block' htmlFor='ef-edit-aff-ratio'>
                {pick(lang, '返利比例 %（留空跟随全局）', 'REBATE RATIO % (BLANK = GLOBAL)')}
              </label>
              <input
                id='ef-edit-aff-ratio'
                type='number'
                step='0.1'
                min='0'
                max='100'
                className='ef-input ef-mono'
                placeholder='5'
                value={editing.affRatioPct}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, affRatioPct: e.target.value } : null))
                }
              />
            </div>

            <div>
              <label className='ef-eyebrow mb-1 block'>
                {pick(lang, '重置密码（留空则不修改）', 'RESET PASSWORD (OPTIONAL)')}
              </label>
              <input
                type='password'
                name='admin-reset-user-password'
                autoComplete='new-password'
                className='ef-input'
                placeholder='••••••••'
                value={editing.password}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, password: e.target.value } : null))
                }
              />
            </div>

            <div className='sm:col-span-2'>
              <label className='ef-eyebrow mb-1 block'>{pick(lang, '管理员备注', 'REMARK')}</label>
              <input
                className='ef-input'
                placeholder={pick(lang, '客户备注 / 渠道来源 / 封禁原因...', 'Internal admin note...')}
                value={editing.remark}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, remark: e.target.value } : null))
                }
              />
            </div>
          </div>

          <div className='flex justify-end gap-2'>
            <button
              type='button'
              onClick={() => setEditing(null)}
              className='ef-btn-outline px-4 py-2 text-xs'
            >
              {pick(lang, '取消', 'Cancel')}
            </button>
            <button
              type='submit'
              disabled={saving}
              className='ef-btn-signal ef-cut-sm px-5 py-2 text-xs uppercase'
            >
              {saving ? 'SAVING...' : pick(lang, '保存用户修改', 'Save User')}
            </button>
          </div>
        </form>
      )}

      {/* Mobile User Cards */}
      <div className='space-y-3 md:hidden'>
        {loading ? (
          <div className='ef-panel ef-mono px-4 py-8 text-center text-xs'>LOADING...</div>
        ) : users.length === 0 ? (
          <div className='ef-panel ef-mono px-4 py-10 text-center text-xs text-[var(--ef-ink-2)]'>
            {pick(lang, '未找到匹配用户', 'No users found')}
          </div>
        ) : (
          users.map((u) => (
            <div key={u.id} className='ef-panel space-y-2.5 p-3.5 text-xs'>
              <div className='flex items-start justify-between gap-2'>
                <div className='min-w-0'>
                  <div className='truncate font-bold'>
                    <span className='ef-mono mr-1.5 text-[var(--ef-ink-2)]'>#{u.id}</span>
                    {u.username}
                  </div>
                  <div className='ef-mono mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ef-ink-2)]'>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold ${
                        u.role >= 100
                          ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                          : u.role >= 10
                            ? 'bg-[var(--ef-blue)]/20 text-[var(--ef-blue)]'
                            : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                      }`}
                    >
                      {u.role >= 100 ? 'ROOT' : u.role >= 10 ? 'ADMIN' : 'USER'}
                    </span>
                    <span>{u.group || 'default'}</span>
                  </div>
                </div>
                <span
                  className={`ef-mono shrink-0 px-2 py-0.5 text-[11px] font-bold ${
                    u.status === 1
                      ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                      : 'bg-[var(--ef-red)]/15 text-[var(--ef-red)]'
                  }`}
                >
                  {u.status === 1 ? 'ACTIVE' : 'BANNED'}
                </span>
              </div>
              <div className='ef-mono grid grid-cols-3 gap-2 border-y border-[var(--ef-rule)] py-2 text-[11px]'>
                <div>
                  <div className='text-[var(--ef-ink-3)]'>{pick(lang, '余额', 'Bal')}</div>
                  <div className='font-bold'>{formatQuota(u.quota, quotaPerUnit)}</div>
                </div>
                <div>
                  <div className='text-[var(--ef-ink-3)]'>{pick(lang, '已用', 'Used')}</div>
                  <div className='font-bold text-[var(--ef-blue)]'>{formatQuota(u.used_quota, quotaPerUnit)}</div>
                </div>
                <div>
                  <div className='text-[var(--ef-ink-3)]'>{pick(lang, '调用', 'Req')}</div>
                  <div className='font-bold'>{u.request_count || 0}</div>
                </div>
              </div>
              <div className='flex flex-wrap items-center gap-1.5'>
                <button type='button' onClick={() => openEdit(u)} className='ef-btn-outline inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 px-2 text-xs'>
                  <Pencil className='size-3.5' />
                  <span>{pick(lang, '编辑', 'Edit')}</span>
                </button>
                <button
                  type='button'
                  onClick={() => onNavigate(`/logs?username=${encodeURIComponent(u.username)}`)}
                  className='ef-btn-outline inline-flex min-h-[36px] items-center justify-center px-3 text-xs'
                >
                  {pick(lang, '日志', 'Logs')}
                </button>
                {u.role < 100 && (
                  <button
                    type='button'
                    onClick={() => void handleManage(u, u.status === 1 ? 'disable' : 'enable')}
                    className='ef-btn-outline inline-flex min-h-[36px] items-center justify-center px-3 text-xs'
                  >
                    {u.status === 1 ? pick(lang, '封禁', 'Ban') : pick(lang, '解封', 'Unban')}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className='ef-panel hidden overflow-x-auto md:block'>
        <table className='w-full min-w-[720px] text-left text-xs'>
          <thead>
            <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
              <th className='ef-eyebrow px-3 py-3'>ID</th>
              <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'username')}</th>
              <th className='ef-eyebrow px-3 py-3'>{pick(lang, '角色 / 分组', 'ROLE / GROUP')}</th>
              <th className='ef-eyebrow px-3 py-3'>{pick(lang, '剩余额度', 'BALANCE')}</th>
              <th className='ef-eyebrow px-3 py-3'>{pick(lang, '已用额度', 'USED')}</th>
              <th className='ef-eyebrow px-3 py-3'>{pick(lang, '调用次数', 'REQ')}</th>
              <th className='ef-eyebrow px-3 py-3'>{tr(lang, 'colStatus')}</th>
              <th className='ef-eyebrow px-3 py-3 text-right'>{tr(lang, 'colActions')}</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-[var(--ef-rule)]'>
            {loading ? (
              <tr>
                <td colSpan={8} className='ef-mono px-4 py-8 text-center'>
                  LOADING...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={8} className='ef-mono px-4 py-10 text-center text-[var(--ef-ink-2)]'>
                  {pick(lang, '未找到匹配用户', 'No users found')}
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className='hover:bg-[var(--ef-panel-muted)]/60'>
                  <td className='ef-mono px-3 py-3'>#{u.id}</td>
                  <td className='px-3 py-3'>
                    <div className='font-semibold'>{u.username}</div>
                    {(u.display_name && u.display_name !== u.username) || u.remark ? (
                      <div className='text-[10px] text-[var(--ef-ink-2)]'>
                        {[u.display_name !== u.username ? u.display_name : '', u.remark]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    ) : null}
                  </td>
                  <td className='ef-mono px-3 py-3'>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold ${
                        u.role >= 100
                          ? 'bg-[var(--ef-signal)] text-[var(--ef-on-signal)]'
                          : u.role >= 10
                            ? 'bg-[var(--ef-blue)]/20 text-[var(--ef-blue)]'
                            : 'bg-[var(--ef-chip)] text-[var(--ef-ink-2)]'
                      }`}
                    >
                      {u.role >= 100 ? 'ROOT' : u.role >= 10 ? 'ADMIN' : 'USER'}
                    </span>
                    <span className='ml-1.5 text-[10px] text-[var(--ef-ink-2)]'>
                      {u.group || 'default'}
                    </span>
                  </td>
                  <td className='ef-mono px-3 py-3 font-semibold'>
                    {formatQuota(u.quota, quotaPerUnit)}
                  </td>
                  <td className='ef-mono px-3 py-3 text-[var(--ef-blue)]'>
                    {formatQuota(u.used_quota, quotaPerUnit)}
                  </td>
                  <td className='ef-mono px-3 py-3'>{u.request_count}</td>
                  <td className='ef-mono px-3 py-3'>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold ${
                        u.status === 1
                          ? 'bg-[var(--ef-green)]/15 text-[var(--ef-green)]'
                          : 'bg-[var(--ef-red)]/15 text-[var(--ef-red)]'
                      }`}
                    >
                      {u.status === 1 ? 'ACTIVE' : 'DISABLED'}
                    </span>
                  </td>
                  <td className='px-3 py-3 text-right'>
                    <div className='inline-flex flex-wrap items-center justify-end gap-1'>
                      <button
                        type='button'
                        title={pick(lang, '编辑额度 / 分组 / 密码', 'Edit User')}
                        onClick={() => openEdit(u)}
                        className='ef-btn-outline p-1.5'
                      >
                        <Pencil className='size-3.5' />
                      </button>
                      <button
                        type='button'
                        onClick={() =>
                          onNavigate(`/logs?username=${encodeURIComponent(u.username)}`)
                        }
                        className='ef-btn-outline px-2 py-1 text-[11px]'
                      >
                        {pick(lang, '日志', 'Logs')}
                      </button>
                      {u.role < 100 && (
                        <>
                          {isRoot && u.role < 10 && (
                            <button
                              type='button'
                              title={pick(lang, '提升为管理员', 'Promote to Admin')}
                              onClick={() => void handleManage(u, 'promote')}
                              className='ef-btn-outline p-1.5'
                            >
                              <ArrowUp className='size-3.5' />
                            </button>
                          )}
                          {isRoot && u.role >= 10 && u.role < 100 && (
                            <button
                              type='button'
                              title={pick(lang, '降级为普通用户', 'Demote to User')}
                              onClick={() => void handleManage(u, 'demote')}
                              className='ef-btn-outline p-1.5'
                            >
                              <ArrowDown className='size-3.5' />
                            </button>
                          )}
                          <button
                            type='button'
                            onClick={() =>
                              void handleManage(u, u.status === 1 ? 'disable' : 'enable')
                            }
                            className='ef-btn-outline px-2 py-1 text-[11px]'
                          >
                            {u.status === 1
                              ? pick(lang, '封禁', 'Ban')
                              : pick(lang, '解封', 'Unban')}
                          </button>
                          <button
                            type='button'
                            title={pick(lang, '删除用户', 'Delete User')}
                            onClick={() => setPendingDelete(u)}
                            className='ef-btn-outline p-1.5 text-[var(--ef-red)]'
                          >
                            <Trash2 className='size-3.5' />
                          </button>
                        </>
                      )}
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
            {pick(lang, `共 ${total} 名用户`, `${total} users`)} · PAGE {page} / {totalPages}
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
        busy={deleting}
        confirmDisabled={!deleteSecret.trim()}
        title={pick(lang, '确认删除用户', 'Delete User')}
        message={pick(
          lang,
          `即将永久删除用户「${pendingDelete?.username || ''}」(#${pendingDelete?.id ?? ''}) 及其关联数据，该操作不可恢复。`,
          `Permanently delete user "${pendingDelete?.username || ''}" (#${pendingDelete?.id ?? ''})? This cannot be undone.`
        )}
        onCancel={() => {
          setPendingDelete(null)
          setDeleteSecret('')
          setDeleteError('')
        }}
        onConfirm={() => void confirmDelete()}
      >
        <div className='mt-4 space-y-2'>
          <label className='ef-eyebrow block' htmlFor='ef-delete-user-secret'>
            {adminHas2FA
              ? pick(lang, '2FA 动态验证码验证', '2FA Code Verification')
              : pick(lang, '管理员密码验证', 'Admin Password Verification')}
          </label>
          <input
            id='ef-delete-user-secret'
            type={adminHas2FA ? 'text' : 'password'}
            inputMode={adminHas2FA ? 'numeric' : undefined}
            autoComplete={adminHas2FA ? 'one-time-code' : 'new-password'}
            className='ef-input ef-mono w-full'
            placeholder={
              adminHas2FA
                ? pick(lang, '请输入 6 位 2FA 验证码', 'Enter 6-digit 2FA code')
                : pick(lang, '请输入你的管理员登录密码', 'Enter your admin password')
            }
            value={deleteSecret}
            onChange={(e) => {
              setDeleteSecret(e.target.value)
              if (deleteError) setDeleteError('')
            }}
          />
          {deleteError && (
            <p className='text-xs font-bold text-[var(--ef-red)]'>{deleteError}</p>
          )}
        </div>
      </ConfirmModal>
    </div>
  )
}
