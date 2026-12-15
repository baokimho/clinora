import { useEffect, useState, type FormEvent, type Ref } from 'react'

type HeadingRef = Ref<HTMLHeadingElement>

export function ResetPassword({ token, headingRef, onSignIn }: {
  token: string | null
  headingRef: HeadingRef
  onSignIn: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const password = new FormData(form).get('password')
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }), signal: AbortSignal.timeout(8000),
        referrerPolicy: 'strict-origin',
      })
      if (!response.ok) {
        const data: { error?: string } = await response.json()
        setError(data.error ?? 'Could not reset your password. Try again.')
        return
      }
      form.reset()
      setComplete(true)
    } catch {
      setError('Could not reset your password. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="shell-page account-page">
      <h1 ref={headingRef} tabIndex={-1}>Reset password</h1>
      {complete ? <p role="status">Password updated. Sign in with your new password.</p> : token ? (
        <form className="progress-empty account-form" onSubmit={reset}>
          <label>New password
            <input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128}
              required aria-describedby="password-length" />
          </label>
          <p id="password-length">Use 12 to 128 characters.</p>
          {error && <p role="alert" className="account-error">{error}</p>}
          <button type="submit" className="primary" disabled={busy}>Reset password</button>
        </form>
      ) : <p>Open the link from your email or request a new one from Sign in.</p>}
      <button type="button" className={complete ? 'primary' : 'quiet'} onClick={onSignIn}>Sign in</button>
    </section>
  )
}

export function Privacy({ headingRef }: { headingRef: HeadingRef }) {
  return (
    <section className="shell-page account-page">
      <h1 ref={headingRef} tabIndex={-1}>Privacy</h1>
      <p>We store your account email, a password hash, and the completion date and revision of each lesson you finish while signed in.</p>
      <p>A session cookie keeps you signed in. Guest progress stays in browser storage. Signing in keeps account progress separate from guest progress.</p>
      <p>Password recovery uses a temporary link sent to your account email.</p>
      <p>When you choose Transcribe recording, Sano Vaan’s server sends that microphone recording to OpenAI to turn it into Finnish text. You can edit the transcript before sending it. Recordings played back locally stay in your browser.</p>
      <p>When you send a reply, OpenAI processes the text, earlier messages and the lesson scenario. Sano Vaan sends the character’s reply text to OpenAI to generate its voice. Sano Vaan keeps the chat and playback clips for the active lesson and saves lesson completion separately.</p>
      <p>When you start a Talk with AI call and allow microphone access, your browser sends live microphone audio directly to OpenAI once connected. Mute pauses microphone input. Ending the call or leaving the screen stops the stream. Sano Vaan does not save the call, audio, or a transcript.</p>
      <p>OpenAI’s retention rules apply to API data, including live calls. Avoid sharing personal information in calls, recordings, or messages. <a href="https://developers.openai.com/api/docs/guides/your-data">OpenAI API data controls</a>.</p>
      <p>For questions about your data, visit <a href="#/help">Help</a>.</p>
    </section>
  )
}

export function Help({ headingRef }: { headingRef: HeadingRef }) {
  const [support, setSupport] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/meta', { signal: controller.signal }).then(async response => {
      if (response.ok) {
        const data: { supportEmail: string | null } = await response.json()
        if (!controller.signal.aborted) setSupport(data.supportEmail)
      }
    }).catch(() => {})
    return () => controller.abort()
  }, [])

  return (
    <section className="shell-page account-page">
      <h1 ref={headingRef} tabIndex={-1}>Help</h1>
      <p>You can try all sample lessons as a guest. Sign in to save completions to your account.</p>
      <p>If you forgot your password, choose <strong>Forgot password?</strong> from Sign in.</p>
      {support ? <p>Email support at <a href={`mailto:${support}`}>{support}</a>.</p>
        : <p>A support email has yet to be configured for this beta.</p>}
      <a className="quiet room-exit" href="#/practice">Browse conversations</a>
    </section>
  )
}
