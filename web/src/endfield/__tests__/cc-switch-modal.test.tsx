import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchUserModelsByGroup, type TokenItem } from '../api'
import { CCSwitchModal } from '../CCSwitchModal'

vi.mock('../api', () => ({
  fetchUserModelsByGroup: vi.fn(),
  revealTokenKey: vi.fn(),
  updateToken: vi.fn(),
}))

const mockedFetchByGroup = vi.mocked(fetchUserModelsByGroup)

const baseStatus = {
  system_name: '云驿 · YUNYI API',
  server_address: 'https://yunyi.silvite.cn',
  quota_per_unit: 500000,
}

const allModels = [
  'deepseek-v4-pro',
  'deepseek-v4.1-flash',
  'codex-auto-review',
  'gpt-6.3-astra',
]

function makeToken(group?: string): TokenItem {
  return {
    id: 35,
    name: 'GPT Pro',
    key: 'sk-test',
    status: 1,
    remain_quota: 0,
    used_quota: 0,
    unlimited_quota: true,
    expired_time: -1,
    created_time: 0,
    group,
    allow_user_quota_query: true,
  }
}

function renderModal(token: TokenItem) {
  return render(
    <CCSwitchModal
      open
      token={token}
      status={baseStatus}
      availableModels={allModels}
      lang='zh'
      onClose={vi.fn()}
      onTokenUpdated={vi.fn()}
    />
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('CCSwitchModal model dropdown', () => {
  it('lists only the token group models in a site select element', async () => {
    mockedFetchByGroup.mockResolvedValue(['codex-auto-review', 'gpt-6.3-astra'])
    renderModal(makeToken('GPT Pro'))

    const select = await screen.findByLabelText(/默认模型/)
    expect(select.tagName).toBe('SELECT')

    await vi.waitFor(() => {
      expect(mockedFetchByGroup).toHaveBeenCalledWith('GPT Pro')
      expect(
        within(select as HTMLElement).queryByRole('option', {
          name: 'deepseek-v4-pro',
        })
      ).toBeNull()
      expect(
        within(select as HTMLElement).queryByRole('option', {
          name: 'deepseek-v4.1-flash',
        })
      ).toBeNull()
    })
    expect(
      within(select as HTMLElement).getByRole('option', {
        name: 'gpt-6.3-astra',
      })
    ).toBeTruthy()
    expect(
      within(select as HTMLElement).getByRole('option', {
        name: 'codex-auto-review',
      })
    ).toBeTruthy()
  })

  it('falls back to all user models when the token has no explicit group', async () => {
    renderModal(makeToken(''))

    const select = await screen.findByLabelText(/默认模型/)
    expect(
      within(select as HTMLElement).getByRole('option', {
        name: 'deepseek-v4-pro',
      })
    ).toBeTruthy()
    expect(
      within(select as HTMLElement).getByRole('option', {
        name: 'gpt-6.3-astra',
      })
    ).toBeTruthy()
    expect(mockedFetchByGroup).not.toHaveBeenCalled()
  })

  it('shows only the blank option when the token group has no models', async () => {
    mockedFetchByGroup.mockResolvedValue([])
    renderModal(makeToken('GPT Pro'))

    const select = await screen.findByLabelText(/默认模型/)
    expect(select.tagName).toBe('SELECT')
    await vi.waitFor(() => {
      expect(mockedFetchByGroup).toHaveBeenCalledWith('GPT Pro')
      expect(
        within(select as HTMLElement).queryByRole('option', {
          name: 'gpt-6.3-astra',
        })
      ).toBeNull()
      expect(
        within(select as HTMLElement).queryByRole('option', {
          name: 'deepseek-v4-pro',
        })
      ).toBeNull()
    })
  })
})
