import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Account, useAuth } from './useAuth'

type Mode = 'login' | 'register' | 'forgot-password'

export function AuthControls({ visible, auth, locationKey, signInIntent }: {
  visible: boolean
  auth: ReturnType<typeof useAuth>
  locationKey: string
  signInIntent: number
}) {
  const { user, status, setAccount } = auth
  const [menuOpen, setMenuOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const email = useRef<HTMLInputElement>(null)
  const focusTarget = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  const handledIntent = useRef(0)

  useEffect(() => {
    dialog.current?.close()
    setMenuOpen(false)
  }, [locationKey])

  useEffect(() => {
    if (signInIntent === handledIntent.current) return
    handledIntent.current = signInIntent
    open('login')
  }, [signInIntent])

  useEffect(() => {
    if (restoreFocus.current) {
      restoreFocus.current = false
      focusTarget.current?.focus()
    }
  }, [user])

  function open(nextMode: Mode) {
    setMenuOpen(false)
    setMode(nextMode)
    setError('')
    setNotice('')
    form.current?.reset()
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
    email.current?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/auth/' + mode, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }),
        signal: AbortSignal.timeout(8000),
        referrerPolicy: 'strict-origin',
      })
      const data: { user?: Account; error?: string; message?: string } = await response.json()
      if (response.ok && mode === 'forgot-password' && data.message) {
        setNotice(data.message)
        return
      }
      if (!response.ok || !data.user) {
        setError(data.error ?? 'Authentication is temporarily unavailable.')
        return
      }
      form.current?.reset()
      dialog.current?.close()
      restoreFocus.current = true
      setAccount(data.user)
    } catch {
      setError('Authentication is temporarily unavailable.')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST', signal: AbortSignal.timeout(8000), referrerPolicy: 'strict-origin',
      })
      if (!response.ok) throw new Error('Sign out failed')
      setMenuOpen(false)
      restoreFocus.current = true
      setAccount(null)
    } catch {
      setError('Could not sign out. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const label = mode === 'register' ? 'Sign up' : mode === 'forgot-password' ? 'Forgot password' : 'Sign in'

  return (
    <div className="account" onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false)
        focusTarget.current?.focus()
      }
    }}>
      {visible && (
        <>
          <button type="button" className="account-trigger" ref={focusTarget}
            aria-label="Account options" aria-expanded={menuOpen}
            aria-controls="account-menu" onClick={() => setMenuOpen(value => !value)}>
            <span className="account-avatar" aria-hidden="true">
              {user ? user.email.slice(0, 1).toUpperCase() : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                  strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 21a7 7 0 0 1 14 0" />
                </svg>
              )}
            </span>
            <span className="account-trigger-copy">
              <strong>{user ? 'Your account' : 'Account'}</strong>
              <span>{status === 'checking' ? 'Checking…' : user?.email ?? 'Sign in or sign up'}</span>
            </span>
            <span className="account-chevron" aria-hidden="true">⌄</span>
          </button>
          {menuOpen && <div className="account-menu" id="account-menu" role="group" aria-label="Account actions">
            {status === 'checking' ? <p role="status" className="voice-label">Checking account…</p>
              : status === 'error' ? (
                <button type="button" className="quiet" onClick={auth.retry}>Account unavailable. Retry</button>
              ) : user ? (
                <>
                  <p className="account-email">{user.email}</p>
                  <button type="button" className="quiet" disabled={busy}
                    onClick={signOut}>Sign out</button>
                  {error && <p className="account-error" role="alert">{error}</p>}
                </>
              ) : (
                <>
                  <button type="button" className="quiet" onClick={() => open('login')}>Sign in</button>
                  <button type="button" className="secondary" onClick={() => open('register')}>Create account</button>
                </>
              )}
          </div>}
        </>
      )}
      <dialog className="auth-dialog" ref={dialog} aria-labelledby="auth-title"
        onCancel={event => { if (busy) event.preventDefault() }}>
        <form ref={form} onSubmit={submit}>
          <h2 id="auth-title">{label}</h2>
          <label>Email
            <input name="email" type="email" autoComplete="email" maxLength={254} required ref={email} />
          </label>
          {mode !== 'forgot-password' && <label>Password
            <input name="password" type="password" minLength={mode === 'register' ? 12 : undefined}
              maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required />
          </label>}
          {mode === 'register' && <p className="voice-label">Use 12 to 128 characters.</p>}
          {error && <p className="account-error" role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          <button type="submit" className="primary" disabled={busy}>{mode === 'forgot-password' ? 'Send reset link' : label}</button>
          {mode === 'login' && <button type="button" className="quiet" disabled={busy} onClick={() => open('forgot-password')}>Forgot password?</button>}
          {mode === 'forgot-password' && <button type="button" className="quiet" disabled={busy} onClick={() => open('login')}>Back to sign in</button>}
          <button type="button" className="quiet" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
        </form>
      </dialog>
    </div>
  )
}
