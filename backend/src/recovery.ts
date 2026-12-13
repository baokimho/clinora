import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import nodemailer from 'nodemailer'
import type { PrismaClient } from './generated/prisma/client.js'
import { hashPassword, normalizeEmail, validPassword } from './password.js'

const digestToken = (token: string) => createHash('sha256').update(token).digest('hex')
const publicMessage = 'If an account matches that email, you’ll receive a password reset link.'
const staleReset = Symbol('stale reset')

export function recoveryRoutes(prisma: PrismaClient, origins: Set<string>, production: boolean) {
  const publicOrigin = process.env.PUBLIC_ORIGIN
  const sink = process.env.MAIL_SINK_DIR
  const from = process.env.MAIL_FROM
  const smtp = process.env.SMTP_URL
  if (publicOrigin && !origins.has(publicOrigin)) throw new Error('PUBLIC_ORIGIN must be in AUTH_ORIGINS')
  if (sink && (production || smtp)) throw new Error('MAIL_SINK_DIR is only for local tests without SMTP')
  if ((smtp || sink) && !publicOrigin) throw new Error('Set PUBLIC_ORIGIN for recovery email')
  if (smtp && !from) throw new Error('Set MAIL_FROM for SMTP')
  const transport = smtp ? nodemailer.createTransport(smtp) : null
  const routes = Router()

  async function deliver(to: string, token: string) {
    const link = publicOrigin + '/#/reset-password?token=' + token
    const subject = 'Reset your Sano Vaan password'
    const text = 'Open this link within 30 minutes to reset your password:\n\n' + link
    if (sink) {
      await mkdir(sink, { recursive: true, mode: 0o700 })
      await writeFile(join(sink, randomUUID() + '.json'), JSON.stringify({ to, subject, text, link }), { mode: 0o600 })
    } else if (transport) {
      await transport.sendMail({ from, to, subject, text })
    }
  }

  const limiter = (limit: number) => rateLimit({
    windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many recovery attempts. Try again later.' },
  })

  routes.post('/forgot-password', limiter(5), async (req, res) => {
    const email = normalizeEmail(req.body?.email) ?? ''
    const token = randomBytes(32).toString('base64url')
    const digest = digestToken(token)
    const [result] = await Promise.all([
      prisma.$executeRaw`INSERT INTO "PasswordReset" ("digest", "userId", "authVersion", "expiresAt")
        SELECT ${digest}, "id", "authVersion", (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + interval '30 minutes'
        FROM "User" WHERE "email" = ${email}`,
      setTimeout(160),
    ])
    res.status(202).json({ message: publicMessage })
    if (result && (transport || sink)) {
      void deliver(email, token).catch(() => console.error('Password recovery delivery failed'))
    }
  })

  routes.post('/reset-password', limiter(10), async (req, res) => {
    const { token, password } = req.body ?? {}
    const invalid = { error: 'This link is invalid or expired. Request a new reset link.' }
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      res.status(400).json(invalid)
      return
    }
    if (!validPassword(password)) {
      res.status(400).json({ error: 'Use a password of 12 to 128 characters.' })
      return
    }
    const digest = digestToken(token)
    const reset = await prisma.passwordReset.findUnique({ where: { digest } })
    if (!reset || reset.consumedAt || reset.expiresAt <= new Date()) {
      res.status(400).json(invalid)
      return
    }
    const passwordHash = await hashPassword(password)
    const changed = await prisma.$transaction(async tx => {
      const now = new Date()
      const claimed = await tx.passwordReset.updateMany({
        where: { digest, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      })
      if (!claimed.count) return false
      const updated = await tx.user.updateMany({
        where: { id: reset.userId, authVersion: reset.authVersion },
        data: { passwordHash, authVersion: { increment: 1 } },
      })
      if (!updated.count) throw staleReset
      return true
    }).catch(error => {
      if (error === staleReset) return false
      throw error
    })
    if (!changed) {
      res.status(400).json(invalid)
      return
    }
    res.status(204).end()
  })
  return routes
}
