import { describe, expect, it } from 'vitest'

import { registerFormSchema } from '../constants'

const valid = {
  email: 'user@qq.com',
  password: 'password123',
  confirmPassword: 'password123',
  affCode: 'inv123',
}

describe('registerFormSchema', () => {
  it('accepts the five registration fields without a username', () => {
    expect(registerFormSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects a missing invitation code', () => {
    const { affCode: _affCode, ...rest } = valid
    expect(registerFormSchema.safeParse(rest).success).toBe(false)
  })

  it('rejects a missing or malformed email', () => {
    const { email: _email, ...noEmail } = valid
    expect(registerFormSchema.safeParse(noEmail).success).toBe(false)
    expect(
      registerFormSchema.safeParse({ ...valid, email: 'not-an-email' })
        .success
    ).toBe(false)
  })

  it('rejects mismatched passwords', () => {
    expect(
      registerFormSchema.safeParse({
        ...valid,
        confirmPassword: 'different123',
      }).success
    ).toBe(false)
  })

  it('rejects a password shorter than 8 characters', () => {
    expect(
      registerFormSchema.safeParse({
        ...valid,
        password: 'short',
        confirmPassword: 'short',
      }).success
    ).toBe(false)
  })
})
