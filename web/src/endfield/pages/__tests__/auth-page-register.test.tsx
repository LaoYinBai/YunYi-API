import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  loginUser,
  registerUser,
  sendEmailVerificationCode,
} from '../../api'
import { AuthPage } from '../AuthPage'

vi.mock('../../api', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  sendEmailVerificationCode: vi.fn(),
  submitSetup: vi.fn(),
}))

const mockedRegisterUser = vi.mocked(registerUser)
const mockedLoginUser = vi.mocked(loginUser)
const mockedSendCode = vi.mocked(sendEmailVerificationCode)

const baseStatus = {
  system_name: '云驿 · YUNYI API',
  email_verification: true,
}

function renderRegister(status = baseStatus) {
  return render(
    <AuthPage
      mode='register'
      status={status}
      lang='zh'
      onSuccess={vi.fn()}
      onNavigate={vi.fn()}
    />
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockedSendCode.mockResolvedValue({ success: true })
  mockedRegisterUser.mockResolvedValue({ success: true })
  mockedLoginUser.mockResolvedValue({ success: true })
})

describe('AuthPage register form', () => {
  it('shows email and verification code fields, but no username field', () => {
    renderRegister()

    expect(screen.queryByPlaceholderText('用户名')).toBeNull()
    expect(screen.getByPlaceholderText('name@example.com')).toBeTruthy()
    expect(screen.getByPlaceholderText('验证码')).toBeTruthy()
    expect(screen.getByRole('button', { name: '发送验证码' })).toBeTruthy()
    expect(screen.getByPlaceholderText('如有邀请码可填写')).toBeTruthy()
  })

  it('hides the verification code field when email verification is off', () => {
    renderRegister({ ...baseStatus, email_verification: false })

    expect(screen.queryByPlaceholderText('验证码')).toBeNull()
    expect(screen.queryByRole('button', { name: '发送验证码' })).toBeNull()
    expect(screen.getByPlaceholderText('name@example.com')).toBeTruthy()
  })

  it('keeps the username field on the login form', () => {
    render(
      <AuthPage
        mode='login'
        status={baseStatus}
        lang='zh'
        onSuccess={vi.fn()}
        onNavigate={vi.fn()}
      />
    )

    expect(screen.getByPlaceholderText('用户名')).toBeTruthy()
    expect(screen.queryByPlaceholderText('验证码')).toBeNull()
  })

  it('rejects submit with an empty email', async () => {
    renderRegister()

    fireEvent.click(screen.getByRole('button', { name: '注册' }))

    expect(await screen.findByText('请先输入邮箱')).toBeTruthy()
    expect(mockedRegisterUser).not.toHaveBeenCalled()
  })

  it('rejects submit with an email but no verification code', async () => {
    renderRegister()

    fireEvent.change(screen.getByPlaceholderText('name@example.com'), {
      target: { value: 'a@qq.com' },
    })
    fireEvent.change(screen.getByPlaceholderText('密码'), {
      target: { value: 'password123' },
    })
    fireEvent.click(screen.getByRole('button', { name: '注册' }))

    expect(await screen.findByText('请输入邮箱验证码')).toBeTruthy()
    expect(mockedRegisterUser).not.toHaveBeenCalled()
  })

  it('sends the verification code to the entered email', async () => {
    renderRegister()

    fireEvent.change(screen.getByPlaceholderText('name@example.com'), {
      target: { value: 'a@qq.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: '发送验证码' }))

    expect(mockedSendCode).toHaveBeenCalledWith('a@qq.com', '')
    expect(await screen.findByText('验证码已发送，请查收邮箱')).toBeTruthy()
  })

  it('registers without a username and signs in with the email', async () => {
    renderRegister()

    fireEvent.change(screen.getByPlaceholderText('name@example.com'), {
      target: { value: 'a@qq.com' },
    })
    fireEvent.change(screen.getByPlaceholderText('验证码'), {
      target: { value: '123456' },
    })
    fireEvent.change(screen.getByPlaceholderText('密码'), {
      target: { value: 'password123' },
    })
    fireEvent.change(screen.getByPlaceholderText('确认密码'), {
      target: { value: 'password123' },
    })
    fireEvent.click(screen.getByRole('button', { name: '注册' }))

    expect(mockedRegisterUser).toHaveBeenCalledWith(
      '',
      'password123',
      'a@qq.com',
      '',
      '',
      '123456'
    )
    expect(await screen.findByText('注册成功，正在自动登录...')).toBeTruthy()
    expect(mockedLoginUser).toHaveBeenCalledWith('a@qq.com', 'password123', '')
  })
})
