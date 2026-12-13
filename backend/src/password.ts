import argon2 from 'argon2'

export function normalizeEmail(value: unknown) {
  if (typeof value !== 'string') return undefined
  const email = value.trim().toLowerCase()
  if (email.length <= 254 && /^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/u.test(email)) return email
}

export function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 12 && value.length <= 128
}

export function hashPassword(password: string | Buffer) {
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19 * 1024, timeCost: 2, parallelism: 1 })
}
