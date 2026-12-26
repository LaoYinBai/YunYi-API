import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { EndfieldPagination } from '../EndfieldPagination'

describe('EndfieldPagination', () => {
  it('renders numbered pages with ellipsis and handles clicks', () => {
    const onPageChange = vi.fn()
    render(
      <EndfieldPagination
        page={6}
        totalPages={20}
        totalItems={400}
        lang='zh'
        onPageChange={onPageChange}
      />
    )

    expect(screen.getByText('共 400 条')).toBeTruthy()
    expect(screen.getByRole('button', { name: '1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '20' })).toBeTruthy()

    const current = screen.getByRole('button', { name: '6' })
    expect(current.getAttribute('aria-current')).toBe('page')

    fireEvent.click(screen.getByRole('button', { name: '7' }))
    expect(onPageChange).toHaveBeenCalledWith(7)

    fireEvent.click(screen.getByTitle('向前 5 页'))
    expect(onPageChange).toHaveBeenCalledWith(1)

    fireEvent.click(screen.getByTitle('向后 5 页'))
    expect(onPageChange).toHaveBeenCalledWith(11)

    fireEvent.click(screen.getByRole('button', { name: '上一页' }))
    expect(onPageChange).toHaveBeenCalledWith(5)

    fireEvent.click(screen.getByRole('button', { name: '下一页' }))
    expect(onPageChange).toHaveBeenCalledWith(7)
  })

  it('opens page picker popover, supports quick-pick grid and clamped jump input', () => {
    const onPageChange = vi.fn()
    render(
      <EndfieldPagination
        page={2}
        totalPages={20}
        lang='zh'
        onPageChange={onPageChange}
      />
    )

    const trigger = screen.getByRole('button', { name: '2 / 20' })
    fireEvent.click(trigger)
    expect(screen.getByRole('dialog', { name: '跳转至指定页' })).toBeTruthy()

    // Quick-pick grid button inside popover
    fireEvent.click(screen.getByRole('button', { name: '14' }))
    expect(onPageChange).toHaveBeenCalledWith(14)

    // Reopen and test upper clamp 999 -> 20
    fireEvent.click(trigger)
    const input = screen.getByRole('spinbutton', { name: '目标页码' })
    fireEvent.change(input, { target: { value: '999' } })
    fireEvent.click(screen.getByRole('button', { name: '跳转' }))
    expect(onPageChange).toHaveBeenCalledWith(20)

    // Reopen and test lower clamp 0 -> 1
    fireEvent.click(trigger)
    const input2 = screen.getByRole('spinbutton', { name: '目标页码' })
    fireEvent.change(input2, { target: { value: '0' } })
    const form = input2.closest('form')
    expect(form).not.toBeNull()
    if (form) fireEvent.submit(form)
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('closes popover on Escape key', () => {
    render(
      <EndfieldPagination
        page={1}
        totalPages={10}
        lang='zh'
        onPageChange={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '1 / 10' }))
    expect(screen.getByRole('dialog', { name: '跳转至指定页' })).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: '跳转至指定页' })).toBeNull()
  })

  it('hides when hideOnSinglePage is true and totalPages <= 1', () => {
    const { container } = render(
      <EndfieldPagination
        page={1}
        totalPages={1}
        hideOnSinglePage
        lang='zh'
        onPageChange={vi.fn()}
      />
    )
    expect(container.firstChild).toBeNull()
  })
})
