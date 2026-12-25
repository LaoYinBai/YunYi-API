import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchAdminGroups, fetchOptions, fetchUsers, updateOption, updateUser } from '../api'
import { AdminOptionsTab } from '../pages/admin/AdminOptionsTab'
import { AdminUsersTab } from '../pages/admin/AdminUsersTab'

vi.mock('../api', () => ({
  createUser: vi.fn(),
  deleteUser: vi.fn(),
  fetch2FAStatus: vi.fn().mockResolvedValue({ enabled: false }),
  fetchAdminGroups: vi.fn(),
  fetchOptions: vi.fn(),
  fetchUsers: vi.fn(),
  formatQuota: vi.fn((q: number) => `$${q}`),
  manageUser: vi.fn(),
  requestSecurityProof: vi.fn(),
  updateOption: vi.fn(),
  updateUser: vi.fn(),
}))

const mockedFetchUsers = vi.mocked(fetchUsers)
const mockedFetchAdminGroups = vi.mocked(fetchAdminGroups)
const mockedUpdateUser = vi.mocked(updateUser)
const mockedFetchOptions = vi.mocked(fetchOptions)
const mockedUpdateOption = vi.mocked(updateOption)

const adminUser = {
  id: 1,
  username: 'admin',
  role: 100,
  status: 1,
  quota: 0,
  used_quota: 0,
  request_count: 0,
}

const memberUser = {
  id: 2,
  username: 'invitee1',
  display_name: 'invitee1',
  role: 1,
  status: 1,
  quota: 0,
  used_quota: 0,
  request_count: 0,
  group: 'default',
  aff_code: 'ABCD',
  aff_ratio: 0.05,
}

function renderUsersTab() {
  return render(
    <AdminUsersTab
      currentUser={adminUser}
      quotaPerUnit={500000}
      lang='zh'
      onNavigate={vi.fn()}
      onNotify={vi.fn()}
    />
  )
}

async function openEditForMember() {
  renderUsersTab()
  await screen.findAllByText('invitee1')
  fireEvent.click(screen.getByTitle('编辑额度 / 分组 / 密码'))
  await screen.findByLabelText(/邀请码/)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockedFetchUsers.mockResolvedValue({
    success: true,
    data: { items: [memberUser], total: 1 },
  })
  mockedFetchAdminGroups.mockResolvedValue(['default'])
  mockedUpdateUser.mockResolvedValue({ success: true })
  mockedFetchOptions.mockResolvedValue({
    success: true,
    data: [{ key: 'AffiliateTopUpRatio', value: '0.05' }],
  })
  mockedUpdateOption.mockResolvedValue({ success: true })
})

describe('AdminUsersTab affiliate edit fields', () => {
  it('shows the user invite code and rebate ratio as percent', async () => {
    await openEditForMember()

    expect(screen.getByLabelText(/邀请码/)).toHaveValue('ABCD')
    expect(screen.getByLabelText(/返利比例/)).toHaveValue(5)
  })

  it('saves the invite code and percent-converted ratio', async () => {
    await openEditForMember()

    fireEvent.change(screen.getByLabelText(/邀请码/), {
      target: { value: 'WXYZ' },
    })
    fireEvent.change(screen.getByLabelText(/返利比例/), {
      target: { value: '10' },
    })
    fireEvent.click(screen.getByRole('button', { name: '保存用户修改' }))

    await vi.waitFor(() => {
      expect(mockedUpdateUser).toHaveBeenCalledWith(
        expect.objectContaining({ id: 2, aff_code: 'WXYZ', aff_ratio: 0.1 })
      )
    })
  })

  it('sends ratio 0 when the ratio field is left blank', async () => {
    await openEditForMember()

    fireEvent.change(screen.getByLabelText(/返利比例/), {
      target: { value: '' },
    })
    fireEvent.click(screen.getByRole('button', { name: '保存用户修改' }))

    await vi.waitFor(() => {
      expect(mockedUpdateUser).toHaveBeenCalledWith(
        expect.objectContaining({ id: 2, aff_ratio: 0 })
      )
    })
  })
})

describe('AdminOptionsTab rebate ratio', () => {
  it('shows the global ratio as percent and saves it back as a ratio', async () => {
    render(
      <AdminOptionsTab lang='zh' onNotify={vi.fn()} onRefreshStatus={vi.fn()} />
    )

    const input = await screen.findByDisplayValue('5')
    fireEvent.change(input, { target: { value: '10' } })
    fireEvent.blur(input)

    await vi.waitFor(() => {
      expect(mockedUpdateOption).toHaveBeenCalledWith('AffiliateTopUpRatio', '0.1')
    })
  })
})
