import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  loginUser,
  registerUser,
  resetPasswordWithToken,
  sendEmailVerificationCode,
} from '../../api'
import { AuthPage } from '../AuthPage'

vi.mock('../../api', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  resetPasswordWithToken: vi.fn(),
  sendEmailVerificationCode: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  submitSetup: vi.fn(),
}))

const mockedRegisterUser = vi.mocked(registerUser)
const mockedLoginUser = vi.mocked(loginUser)
const mockedResetPassword = vi.mocked(resetPasswordWithToken)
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
  mockedResetPassword.mockResolvedValue({ success: true })
  window.history.replaceState({}, '', '/sign-in')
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
    expect(await screen.findByText(/请先勾选确认年满 18 周岁/)).toBeTruthy()
    expect(mockedRegisterUser).not.toHaveBeenCalled()

    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes).toHaveLength(2)
    expect((checkboxes[0] as HTMLInputElement).checked).toBe(false)
    expect((checkboxes[1] as HTMLInputElement).checked).toBe(false)
    fireEvent.click(checkboxes[0])
    fireEvent.click(screen.getByRole('button', { name: '注册' }))

    expect(mockedRegisterUser).toHaveBeenCalledWith(
      '',
      'password123',
      'a@qq.com',
      '',
      '',
      '123456',
      {
        terms_agreed: true,
        privacy_agreed: true,
        age_confirmed: true,
        cross_border_agreed: false,
      }
    )
    expect(await screen.findByText('注册成功，正在自动登录...')).toBeTruthy()
    expect(mockedLoginUser).toHaveBeenCalledWith('a@qq.com', 'password123', '')
  })
})

describe('AuthPage password reset form', () => {
  it('prefills email when clicking forgot password from login', () => {
    const onNavigate = vi.fn()
    render(
      <AuthPage
        mode='login'
        status={baseStatus}
        lang='zh'
        onSuccess={vi.fn()}
        onNavigate={onNavigate}
      />
    )

    fireEvent.change(screen.getByPlaceholderText('用户名'), {
      target: { value: 'user@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: '忘记密码？' }))

    expect(onNavigate).toHaveBeenCalledWith('/user/reset?email=user%40example.com')
  })

  it('validates and submits new password with reset token', async () => {
    window.history.replaceState({}, '', '/user/reset?email=user%40example.com&token=tok123')
    render(
      <AuthPage
        mode='reset'
        status={baseStatus}
        lang='zh'
        onSuccess={vi.fn()}
        onNavigate={vi.fn()}
      />
    )

    fireEvent.change(screen.getByPlaceholderText('请输入新密码（至少 8 位）'), {
      target: { value: 'NewStrongPass!9' },
    })
    fireEvent.change(screen.getByPlaceholderText('请再次输入新密码'), {
      target: { value: 'MismatchPass!9' },
    })
    fireEvent.click(screen.getByRole('button', { name: '确认重置密码' }))
    expect(await screen.findByText('两次输入的新密码不一致')).toBeTruthy()
    expect(mockedResetPassword).not.toHaveBeenCalled()

    fireEvent.change(screen.getByPlaceholderText('请再次输入新密码'), {
      target: { value: 'NewStrongPass!9' },
    })
    fireEvent.click(screen.getByRole('button', { name: '确认重置密码' }))
    expect(mockedResetPassword).toHaveBeenCalledWith(
      'user@example.com',
      'tok123',
      'NewStrongPass!9',
      'NewStrongPass!9'
    )
    expect(await screen.findByText('密码已重置成功！请返回登录并使用新密码登录。')).toBeTruthy()
    expect(screen.getByRole('button', { name: '密码已重置' }).hasAttribute('disabled')).toBe(true)
  })
})
