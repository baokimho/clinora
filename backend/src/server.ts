import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import { PrismaPg } from '@prisma/adapter-pg'
import argon2 from 'argon2'
import pgSession from 'connect-pg-simple'
import express, { type ErrorRequestHandler, type Request, type Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import session from 'express-session'
import helmet from 'helmet'
import pg from 'pg'
import { Prisma, PrismaClient } from './generated/prisma/client.js'
import revisions from './lesson-revisions.json' with { type: 'json' }
import { hashPassword, normalizeEmail, validPassword } from './password.js'
import { recoveryRoutes } from './recovery.js'
import { conversationRoutes } from './conversation.js'
import { voiceRoutes } from './voice.js'

declare module 'express-session' {
  interface SessionData {
    userId: string
    authVersion: number
    expiresAt: number
  }
}

function required(name: string) {
  const value = process.env[name]
  if (!value) throw new Error('Missing ' + name)
  return value
}

const production = process.env.NODE_ENV === 'production'
const secret = required('SESSION_SECRET')
if (Buffer.byteLength(secret) < 32) throw new Error('SESSION_SECRET must be at least 32 bytes')

const origins = new Set(required('AUTH_ORIGINS').split(',').map(value => {
  const origin = new URL(value.trim())
  if (origin.origin !== value.trim() || !['http:', 'https:'].includes(origin.protocol)
    || (production && origin.protocol !== 'https:')) {
    throw new Error('AUTH_ORIGINS must contain exact web origins (HTTPS in production)')
  }
  return origin.origin
}))

const pool = new pg.Pool({ connectionString: required('DATABASE_URL') })
pool.on('error', () => console.error('PostgreSQL connection error'))
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })
const store = new (pgSession(session))({ pool, disableTouch: true, errorLog: () => console.error('Session store error') })
const sessionMs = 7 * 24 * 60 * 60 * 1000
const cookieName = production ? '__Host-clinora.sid' : 'clinora.sid'
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: production, path: '/' } as const
const dummyHash = await hashPassword(randomBytes(32))
const publicUser = { id: true, email: true, createdAt: true } as const
const loginError = { error: 'Invalid email or password.' }

function credentials(body: unknown) {
  if (!body || typeof body !== 'object' || !('email' in body) || !('password' in body)
    || typeof body.email !== 'string' || typeof body.password !== 'string') return
  const email = normalizeEmail(body.email)
  if (!email || !validPassword(body.password)) return
  return { email, password: body.password }
}

function sessionOperation(operation: (done: (error?: unknown) => void) => void) {
  return new Promise<void>((resolve, reject) => {
    operation(error => error ? reject(error) : resolve())
  })
}

async function authenticate(req: Request, userId: string, authVersion: number) {
  await sessionOperation(done => req.session.regenerate(done))
  req.session.userId = userId
  req.session.authVersion = authVersion
  req.session.expiresAt = Date.now() + sessionMs
  await sessionOperation(done => req.session.save(done))
}

const app = express()
app.disable('x-powered-by')
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      upgradeInsecureRequests: production ? [] : null,
      mediaSrc: ["'self'", 'blob:'],
    },
  },
  strictTransportSecurity: production,
  referrerPolicy: { policy: 'no-referrer' },
}))

const api = express.Router()
const auth = express.Router()
app.use('/api', api)
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (['POST', 'PUT'].includes(req.method) && !origins.has(req.get('Origin') ?? '')) {
    res.status(403).json({ error: 'Origin not allowed.' })
    return
  }
  if (production && !req.secure) {
    res.status(403).json({ error: 'HTTPS required.' })
    return
  }
  next()
})
api.get('/meta', (_req, res) => res.json({ supportEmail: normalizeEmail(process.env.SUPPORT_EMAIL) ?? null }))
api.use('/voice', voiceRoutes())
api.use(express.json({ limit: '4kb' }))
api.use('/conversation', conversationRoutes())
api.use(session({
  name: cookieName,
  secret,
  store,
  resave: false,
  saveUninitialized: false,
  cookie: { ...cookieOptions, maxAge: sessionMs },
}))
api.use('/auth', auth)
auth.use(recoveryRoutes(prisma, origins, production))

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again later.' },
})

auth.post('/register', async (req, res) => {
  const input = credentials(req.body)
  if (!input) {
    res.status(400).json({ error: 'Enter a valid email and a password of 12 to 128 characters.' })
    return
  }
  const passwordHash = await hashPassword(input.password)
  try {
    const user = await prisma.user.create({ data: { email: input.email, passwordHash }, select: publicUser })
    await authenticate(req, user.id, 0)
    res.status(201).json({ user })
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error
    res.status(409).json({ error: 'Unable to register with that email.' })
  }
})

auth.post('/login', loginLimit, async (req, res) => {
  const input = credentials(req.body)
  if (!input) {
    res.status(401).json(loginError)
    return
  }
  const record = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...publicUser, passwordHash: true, authVersion: true },
  })
  const matches = await argon2.verify(record?.passwordHash ?? dummyHash, input.password)
  if (!record || !matches) {
    res.status(401).json(loginError)
    return
  }
  const user = { id: record.id, email: record.email, createdAt: record.createdAt }
  await authenticate(req, user.id, record.authVersion)
  res.json({ user })
})

async function currentUser(req: Request, res: Response) {
  const { userId, authVersion, expiresAt } = req.session
  if (typeof userId === 'string' && Number.isInteger(authVersion)
    && typeof expiresAt === 'number' && expiresAt > Date.now()) {
    const user = await prisma.user.findUnique({ where: { id: userId, authVersion }, select: publicUser })
    if (user) return user
  }
  if (userId !== undefined) {
    await sessionOperation(done => req.session.destroy(done))
  }
  const expired = userId !== undefined || Boolean(req.get('Cookie')?.split(';')
    .some(value => value.trim().startsWith(cookieName + '=')))
  if (expired) res.clearCookie(cookieName, cookieOptions)
  res.status(401).json({ error: 'Sign-in required.', expired })
}

auth.get('/me', async (req, res) => {
  const user = await currentUser(req, res)
  if (user) res.json({ user })
})

auth.post('/logout', async (req, res) => {
  await sessionOperation(done => req.session.destroy(done))
  res.clearCookie(cookieName, cookieOptions).status(204).end()
})

const completionFields = { lessonId: true, revision: true, completedAt: true } as const

async function progressUser(req: Request, res: Response) {
  const user = await currentUser(req, res)
  if (!user) return
  const expectedAccount = req.get('X-Progress-Account')
  if (expectedAccount && expectedAccount !== user.id) {
    res.status(409).json({ error: 'The signed-in account changed.' })
    return
  }
  return user
}

api.get('/progress', async (req, res) => {
  const user = await progressUser(req, res)
  if (!user) return
  const completions = await prisma.lessonCompletion.findMany({
    where: { userId: user.id }, select: completionFields, orderBy: { completedAt: 'asc' },
  })
  res.json({ completions })
})

api.put('/progress/:lessonId', async (req, res) => {
  const user = await progressUser(req, res)
  if (!user) return
  const { lessonId } = req.params
  if (!Object.hasOwn(revisions, lessonId)) {
    res.status(404).json({ error: 'Lesson not found.' })
    return
  }
  const revision = revisions[lessonId as keyof typeof revisions]
  const key = { userId: user.id, lessonId }
  await prisma.lessonCompletion.createMany({ data: { ...key, revision }, skipDuplicates: true })
  const completion = await prisma.lessonCompletion.findUniqueOrThrow({
    where: { userId_lessonId: key }, select: completionFields,
  })
  res.json({ completion })
})

const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }
  if (error?.status === 400 || error?.status === 413 || error?.status === 415) {
    res.status(error.status).json({ error: 'Invalid request body.' })
    return
  }
  console.error('API request failed:', error instanceof Error ? error.name : 'unknown error')
  res.status(500).json({ error: 'The service is temporarily unavailable. Try again.' })
}
api.use((_req, res) => res.status(404).json({ error: 'Endpoint not found.' }))
api.use(handleError)

if (process.env.STATIC_DIR) app.use(express.static(resolve(process.env.STATIC_DIR)))

const port = Number(process.env.API_PORT ?? 3001)
const host = process.env.API_HOST ?? '127.0.0.1'
app.listen(port, host, () => console.log('Clinora API listening on ' + host + ':' + port))
